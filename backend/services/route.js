/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 行程规划算法：Haversine 距离矩阵 → 候选剪枝 → 单位时间收益贪心 → 2-opt 路径优化
 * → 跨天均衡 → 门票预算裁剪。保证：单日总时长 ≤ 630 分钟、每个点位于开放时间窗内、
 * 同一天与跨天均无重复点。
 */
const XIA_ROUTE_CONFIG = require('./route.config');

const XIA_TIME_REG = /^(\d{1,2}):(\d{2})/;
const XIA_EARTH_RADIUS_KM = 6371;

const XIA_DAY_START_MIN = xiaTimeToMinutes(XIA_ROUTE_CONFIG.dayStart);
const XIA_DAY_END_MIN = xiaTimeToMinutes(XIA_ROUTE_CONFIG.dayEnd);
const XIA_LUNCH_START = xiaTimeToMinutes(XIA_ROUTE_CONFIG.lunchStart);
const XIA_LUNCH_END = xiaTimeToMinutes(XIA_ROUTE_CONFIG.lunchEnd);

/**
 * 时间字符串转分钟数，支持 HH:mm 与 HH:mm:ss
 * @param {string} xiaValue 时间字符串
 * @returns {number} 当天 0 点起的分钟数
 */
function xiaTimeToMinutes(xiaValue) {
  if (typeof xiaValue === 'number' && Number.isFinite(xiaValue)) {
    return Math.round(xiaValue);
  }
  const xiaMatched = XIA_TIME_REG.exec(String(xiaValue || '').trim());
  if (!xiaMatched) {
    return 0;
  }
  return Number(xiaMatched[1]) * 60 + Number(xiaMatched[2]);
}

/**
 * 分钟数转 HH:mm
 * @param {number} xiaMinutes 分钟数
 * @returns {string} HH:mm
 */
function xiaMinutesToTime(xiaMinutes) {
  const xiaTotal = Math.max(0, Math.round(xiaMinutes));
  const xiaHour = Math.floor(xiaTotal / 60) % 24;
  const xiaMinute = xiaTotal % 60;
  return String(xiaHour).padStart(2, '0') + ':' + String(xiaMinute).padStart(2, '0');
}

/** 安全读取坐标数值 */
function xiaReadCoord(xiaValue) {
  const xiaNum = Number(xiaValue);
  return Number.isFinite(xiaNum) ? xiaNum : null;
}

/**
 * Haversine 球面距离（公里）
 * @param {number} xiaLat1 起点纬度
 * @param {number} xiaLng1 起点经度
 * @param {number} xiaLat2 终点纬度
 * @param {number} xiaLng2 终点经度
 * @returns {number} 距离（公里，保留 3 位小数）
 */
function xiaHaversine(xiaLat1, xiaLng1, xiaLat2, xiaLng2) {
  const xiaToRad = function (xiaDeg) {
    return (Number(xiaDeg) * Math.PI) / 180;
  };
  const xiaLatA = xiaToRad(xiaLat1);
  const xiaLatB = xiaToRad(xiaLat2);
  const xiaDeltaLat = xiaToRad(xiaLat2 - xiaLat1);
  const xiaDeltaLng = xiaToRad(xiaLng2 - xiaLng1);
  const xiaA =
    Math.sin(xiaDeltaLat / 2) * Math.sin(xiaDeltaLat / 2) +
    Math.cos(xiaLatA) * Math.cos(xiaLatB) * Math.sin(xiaDeltaLng / 2) * Math.sin(xiaDeltaLng / 2);
  const xiaC = 2 * Math.atan2(Math.sqrt(xiaA), Math.sqrt(1 - xiaA));
  const xiaKm = XIA_EARTH_RADIUS_KM * xiaC;
  return Number(xiaKm.toFixed(3));
}

/**
 * 构建游玩点两两距离矩阵（公里）
 * @param {Array<object>} xiaSpots 游玩点数组（需含 latitude / longitude）
 * @returns {Array<Array<number>>} 二维距离矩阵
 */
function xiaBuildDistanceMatrix(xiaSpots) {
  const xiaList = Array.isArray(xiaSpots) ? xiaSpots : [];
  const xiaMatrix = [];
  for (let xiaI = 0; xiaI < xiaList.length; xiaI += 1) {
    xiaMatrix[xiaI] = [];
    for (let xiaJ = 0; xiaJ < xiaList.length; xiaJ += 1) {
      if (xiaI === xiaJ) {
        xiaMatrix[xiaI][xiaJ] = 0;
      } else {
        xiaMatrix[xiaI][xiaJ] = xiaHaversine(
          xiaList[xiaI].latitude,
          xiaList[xiaI].longitude,
          xiaList[xiaJ].latitude,
          xiaList[xiaJ].longitude
        );
      }
    }
  }
  return xiaMatrix;
}

/**
 * 移动时间：距离 / 25km/h * 60 + 15 分钟缓冲
 * @param {number} xiaKm 距离（公里）
 * @returns {number} 分钟
 */
function xiaTravelMinutes(xiaKm) {
  if (!Number.isFinite(xiaKm) || xiaKm <= 0.001) {
    return 0;
  }
  return Math.round((xiaKm / XIA_ROUTE_CONFIG.speedKmh) * 60 + XIA_ROUTE_CONFIG.travelBufferMinutes);
}

/** 标准化标签数组，只保留允许的标签 */
function xiaNormalizeTagList(xiaList) {
  if (!Array.isArray(xiaList)) {
    return [];
  }
  const xiaOut = [];
  xiaList.forEach(function (xiaTag) {
    const xiaText = String(xiaTag || '').trim();
    if (XIA_ROUTE_CONFIG.allowedTags.indexOf(xiaText) !== -1 && xiaOut.indexOf(xiaText) === -1) {
      xiaOut.push(xiaText);
    }
  });
  return xiaOut;
}

/** 求两个标签数组的交集 */
function xiaIntersect(xiaA, xiaB) {
  const xiaBList = Array.isArray(xiaB) ? xiaB : [];
  return (Array.isArray(xiaA) ? xiaA : []).filter(function (xiaTag) {
    return xiaBList.indexOf(xiaTag) !== -1;
  });
}

/**
 * 推导游玩点兴趣标签：分类映射 + 名称/简介关键词
 * @param {object} xiaSpot 游玩点
 * @returns {Array<string>} 标签数组
 */
function xiaDeriveSpotTags(xiaSpot) {
  const xiaTags = [];
  const xiaAdd = function (xiaTag) {
    if (XIA_ROUTE_CONFIG.allowedTags.indexOf(xiaTag) !== -1 && xiaTags.indexOf(xiaTag) === -1) {
      xiaTags.push(xiaTag);
    }
  };

  (XIA_ROUTE_CONFIG.categoryTags[xiaSpot.category] || []).forEach(xiaAdd);

  const xiaText = String(xiaSpot.name || '') + ' ' + String(xiaSpot.description || '');
  XIA_ROUTE_CONFIG.tagKeywords.forEach(function (xiaRule) {
    const xiaHit = xiaRule.words.some(function (xiaWord) {
      return xiaText.indexOf(xiaWord) !== -1;
    });
    if (xiaHit) {
      xiaAdd(xiaRule.tag);
    }
  });

  return xiaTags;
}

/**
 * 归一化游玩点并剪枝：停用、坐标缺失、时间窗无法容纳、与 avoid 冲突的点直接剔除
 * @param {Array<object>} xiaSpots 原始游玩点
 * @param {Array<string>} xiaAvoid 避让标签
 * @returns {Array<object>} 候选点
 */
function xiaFilterCandidates(xiaSpots, xiaAvoid) {
  const xiaList = [];
  (Array.isArray(xiaSpots) ? xiaSpots : []).forEach(function (xiaRow) {
    if (!xiaRow || (xiaRow.status && xiaRow.status !== 'online')) {
      return;
    }
    const xiaLat = xiaReadCoord(xiaRow.latitude);
    const xiaLng = xiaReadCoord(xiaRow.longitude);
    if (xiaLat === null || xiaLng === null || (xiaLat === 0 && xiaLng === 0)) {
      return;
    }

    const xiaSpotId = Number(xiaRow.id || xiaRow.spotId) || 0;
    if (!xiaSpotId) {
      return;
    }

    const xiaOpenMin = xiaTimeToMinutes(xiaRow.openTime || xiaRow.open_time);
    const xiaCloseMin = xiaTimeToMinutes(xiaRow.closeTime || xiaRow.close_time);
    const xiaStay = Math.max(30, Number(xiaRow.durationMin || xiaRow.duration_min) || 60);
    if (xiaCloseMin - xiaOpenMin < xiaStay) {
      return;
    }

    const xiaTags = Array.isArray(xiaRow.tags) && xiaRow.tags.length > 0 ? xiaRow.tags : xiaDeriveSpotTags(xiaRow);
    if (xiaIntersect(xiaTags, xiaAvoid).length > 0) {
      return;
    }

    xiaList.push({
      spotId: xiaSpotId,
      name: String(xiaRow.name || '未命名游玩点'),
      category: String(xiaRow.category || 'viewpoint'),
      cover: String(xiaRow.cover || ''),
      openMin: xiaOpenMin,
      closeMin: xiaCloseMin,
      stayMinutes: xiaStay,
      ticketPrice: Number(xiaRow.ticketPrice || xiaRow.ticket_price) || 0,
      latitude: xiaLat,
      longitude: xiaLng,
      description: String(xiaRow.description || ''),
      tags: xiaTags
    });
  });
  return xiaList;
}

/**
 * 门票预算裁剪：总门票超过上限时，优先剔除「高价低权重」的点
 * @param {Array<object>} xiaPool 候选点
 * @param {number} xiaCap 门票预算上限
 * @param {Array<string>} xiaWantTags 用户偏好标签
 * @returns {Array<object>} 裁剪后的候选点
 */
function xiaTrimPoolByBudget(xiaPool, xiaCap, xiaWantTags) {
  const xiaPoolList = xiaPool.slice();
  let xiaSum = xiaPoolList.reduce(function (xiaAcc, xiaSpot) {
    return xiaAcc + xiaSpot.ticketPrice;
  }, 0);

  while (xiaSum > xiaCap && xiaPoolList.length > 0) {
    let xiaWorst = null;
    let xiaWorstScore = Infinity;
    xiaPoolList.forEach(function (xiaSpot) {
      if (xiaSpot.ticketPrice <= 0) {
        return;
      }
      const xiaMatched = xiaIntersect(xiaSpot.tags, xiaWantTags);
      const xiaWeight = XIA_ROUTE_CONFIG.weights.base + xiaMatched.length * XIA_ROUTE_CONFIG.weights.tagMatch;
      const xiaScore = xiaWeight / (xiaSpot.ticketPrice + 1);
      if (xiaScore < xiaWorstScore) {
        xiaWorstScore = xiaScore;
        xiaWorst = xiaSpot;
      }
    });
    if (!xiaWorst) {
      break;
    }
    xiaPoolList.splice(xiaPoolList.indexOf(xiaWorst), 1);
    xiaSum -= xiaWorst.ticketPrice;
  }

  return xiaPoolList;
}

/**
 * 计算一个点最早可开始的时段，自动避开午餐窗口
 * @returns {{start:number,end:number}|null} 不可行返回 null
 */
function xiaComputeSlot(xiaArrival, xiaSpot, xiaCtx) {
  let xiaStart = xiaArrival;

  if (xiaStart >= XIA_LUNCH_START && xiaStart < XIA_LUNCH_END) {
    xiaStart = XIA_LUNCH_END;
  } else if (xiaStart < XIA_LUNCH_START && xiaStart + xiaSpot.stayMinutes > XIA_LUNCH_START) {
    xiaStart = XIA_LUNCH_END;
  }

  xiaStart = Math.max(xiaStart, xiaSpot.openMin);
  if (xiaStart >= XIA_LUNCH_START && xiaStart < XIA_LUNCH_END) {
    xiaStart = XIA_LUNCH_END;
  }

  const xiaEnd = xiaStart + xiaSpot.stayMinutes;
  if (xiaEnd > xiaSpot.closeMin) {
    return null;
  }
  if (xiaEnd > xiaCtx.dayEnd) {
    return null;
  }
  if (xiaEnd - xiaCtx.dayStart > xiaCtx.maxDayMinutes) {
    return null;
  }
  return { start: xiaStart, end: xiaEnd };
}

/**
 * 按给定顺序模拟一天行程，返回时间轴与距离；不可行返回 null
 * @param {Array<number>} xiaOrder 游玩点 id 顺序
 * @param {object} xiaSpotMap id -> 点
 * @param {object} xiaCtx 上下文（含距离矩阵与索引）
 * @returns {object|null}
 */
function xiaBuildDay(xiaOrder, xiaSpotMap, xiaCtx) {
  let xiaCur = xiaCtx.dayStart;
  let xiaPrevId = 0;
  let xiaKm = 0;
  const xiaItems = [];

  for (let xiaI = 0; xiaI < xiaOrder.length; xiaI += 1) {
    const xiaSpot = xiaSpotMap[xiaOrder[xiaI]];
    if (!xiaSpot) {
      return null;
    }

    let xiaLegKm;
    if (xiaPrevId) {
      xiaLegKm = xiaCtx.matrix[xiaCtx.indexById[xiaPrevId]][xiaCtx.indexById[xiaSpot.spotId]];
    } else {
      xiaLegKm = xiaHaversine(xiaCtx.startLat, xiaCtx.startLng, xiaSpot.latitude, xiaSpot.longitude);
    }
    const xiaTravel = xiaTravelMinutes(xiaLegKm);
    const xiaSlot = xiaComputeSlot(xiaCur + xiaTravel, xiaSpot, xiaCtx);
    if (!xiaSlot) {
      return null;
    }

    xiaItems.push({
      spot: xiaSpot,
      start: xiaSlot.start,
      end: xiaSlot.end,
      travelMinutes: xiaTravel
    });

    xiaCur = xiaSlot.end;
    xiaPrevId = xiaSpot.spotId;
    xiaKm += xiaLegKm;
  }

  let xiaBackKm = 0;
  if (xiaPrevId) {
    const xiaLast = xiaSpotMap[xiaPrevId];
    xiaBackKm = xiaHaversine(xiaLast.latitude, xiaLast.longitude, xiaCtx.startLat, xiaCtx.startLng);
  }
  const xiaBackTravel = xiaTravelMinutes(xiaBackKm);
  const xiaTotalDuration = xiaCur - xiaCtx.dayStart + xiaBackTravel;

  if (xiaTotalDuration > xiaCtx.maxDayMinutes) {
    return null;
  }
  if (xiaCur + xiaBackTravel > xiaCtx.dayEnd) {
    return null;
  }

  return {
    items: xiaItems,
    distanceKm: Number((xiaKm + xiaBackKm).toFixed(2)),
    endTime: xiaCur,
    totalDuration: xiaTotalDuration,
    backTravel: xiaBackTravel
  };
}

/**
 * 贪心选择下一个点：得分 = 标签权重 / (游玩时长 + 移动时间)
 */
function xiaPickNext(xiaPool, xiaUsed, xiaCur, xiaPosId, xiaCtx, xiaWantTags) {
  let xiaBest = null;

  xiaPool.forEach(function (xiaSpot) {
    if (xiaUsed.has(xiaSpot.spotId)) {
      return;
    }

    let xiaLegKm;
    if (xiaPosId) {
      xiaLegKm = xiaCtx.matrix[xiaCtx.indexById[xiaPosId]][xiaCtx.indexById[xiaSpot.spotId]];
    } else {
      xiaLegKm = xiaHaversine(xiaCtx.startLat, xiaCtx.startLng, xiaSpot.latitude, xiaSpot.longitude);
    }
    const xiaTravel = xiaTravelMinutes(xiaLegKm);
    const xiaSlot = xiaComputeSlot(xiaCur + xiaTravel, xiaSpot, xiaCtx);
    if (!xiaSlot) {
      return;
    }

    const xiaBackKm = xiaHaversine(xiaSpot.latitude, xiaSpot.longitude, xiaCtx.startLat, xiaCtx.startLng);
    const xiaBackTravel = xiaTravelMinutes(xiaBackKm);
    if (xiaSlot.end + xiaBackTravel > xiaCtx.dayEnd) {
      return;
    }
    if (xiaSlot.end - xiaCtx.dayStart + xiaBackTravel > xiaCtx.maxDayMinutes) {
      return;
    }

    const xiaMatched = xiaIntersect(xiaSpot.tags, xiaWantTags);
    const xiaWeight = XIA_ROUTE_CONFIG.weights.base + xiaMatched.length * XIA_ROUTE_CONFIG.weights.tagMatch;
    const xiaScore = xiaWeight / (xiaSpot.stayMinutes + xiaTravel);

    if (
      !xiaBest ||
      xiaScore > xiaBest.score + 1e-9 ||
      (Math.abs(xiaScore - xiaBest.score) < 1e-9 && xiaSlot.end < xiaBest.end)
    ) {
      xiaBest = {
        spot: xiaSpot,
        start: xiaSlot.start,
        end: xiaSlot.end,
        travelMinutes: xiaTravel,
        matched: xiaMatched,
        score: xiaScore
      };
    }
  });

  return xiaBest;
}

/**
 * 2-opt：反转每日路线片段，缩短总移动距离且保持时间窗可行
 */
function xiaTwoOpt(xiaOrder, xiaSpotMap, xiaCtx) {
  let xiaBestOrder = xiaOrder.slice();
  let xiaBest = xiaBuildDay(xiaBestOrder, xiaSpotMap, xiaCtx);
  if (!xiaBest || xiaBestOrder.length < 3) {
    return { order: xiaBestOrder, result: xiaBest };
  }

  let xiaImproved = true;
  let xiaGuard = 0;
  while (xiaImproved && xiaGuard < 8) {
    xiaImproved = false;
    xiaGuard += 1;
    for (let xiaI = 0; xiaI < xiaBestOrder.length - 1; xiaI += 1) {
      for (let xiaJ = xiaI + 1; xiaJ < xiaBestOrder.length; xiaJ += 1) {
        const xiaCandidateOrder = xiaBestOrder.slice();
        const xiaSegment = xiaCandidateOrder.slice(xiaI, xiaJ + 1).reverse();
        xiaCandidateOrder.splice(xiaI, xiaSegment.length, ...xiaSegment);
        const xiaCandidate = xiaBuildDay(xiaCandidateOrder, xiaSpotMap, xiaCtx);
        if (xiaCandidate && xiaCandidate.distanceKm < xiaBest.distanceKm - 0.01) {
          xiaBestOrder = xiaCandidateOrder;
          xiaBest = xiaCandidate;
          xiaImproved = true;
        }
      }
    }
  }

  return { order: xiaBestOrder, result: xiaBest };
}

/**
 * 跨天交换：若某天明显超载而另一天过空，把点移动到最空的一天以均衡每日时长
 */
function xiaBalanceDays(xiaOrders, xiaSpotMap, xiaCtx) {
  for (let xiaPass = 0; xiaPass < 3; xiaPass += 1) {
    const xiaStats = xiaOrders.map(function (xiaOrder) {
      const xiaResult = xiaBuildDay(xiaOrder, xiaSpotMap, xiaCtx);
      return { order: xiaOrder, duration: xiaResult ? xiaResult.totalDuration : 0, count: xiaOrder.length };
    });

    let xiaMaxIdx = 0;
    let xiaMinIdx = 0;
    xiaStats.forEach(function (xiaStat, xiaIndex) {
      if (xiaStat.duration > xiaStats[xiaMaxIdx].duration) {
        xiaMaxIdx = xiaIndex;
      }
      if (xiaStat.duration < xiaStats[xiaMinIdx].duration) {
        xiaMinIdx = xiaIndex;
      }
    });

    if (xiaMaxIdx === xiaMinIdx) {
      break;
    }

    const xiaGap = xiaStats[xiaMaxIdx].duration - xiaStats[xiaMinIdx].duration;
    if (xiaGap <= 150 || xiaStats[xiaMaxIdx].count <= 1) {
      break;
    }

    const xiaFromOrder = xiaStats[xiaMaxIdx].order;
    let xiaMoved = false;
    for (let xiaK = xiaFromOrder.length - 1; xiaK >= 0 && !xiaMoved; xiaK -= 1) {
      const xiaMovingId = xiaFromOrder[xiaK];
      const xiaNewFrom = xiaFromOrder.filter(function (xiaId) {
        return xiaId !== xiaMovingId;
      });
      const xiaFromResult = xiaBuildDay(xiaNewFrom, xiaSpotMap, xiaCtx);
      if (!xiaFromResult) {
        continue;
      }

      let xiaBestTo = null;
      for (let xiaPos = 0; xiaPos <= xiaStats[xiaMinIdx].order.length; xiaPos += 1) {
        const xiaNewTo = xiaStats[xiaMinIdx].order.slice();
        xiaNewTo.splice(xiaPos, 0, xiaMovingId);
        const xiaToResult = xiaBuildDay(xiaNewTo, xiaSpotMap, xiaCtx);
        if (!xiaToResult) {
          continue;
        }
        const xiaNewGap = Math.abs(xiaFromResult.totalDuration - xiaToResult.totalDuration);
        if (xiaNewGap < xiaGap - 10 && (!xiaBestTo || xiaNewGap < xiaBestTo.gap)) {
          xiaBestTo = { order: xiaNewTo, gap: xiaNewGap };
        }
      }

      if (xiaBestTo) {
        xiaOrders[xiaMaxIdx] = xiaNewFrom;
        xiaOrders[xiaMinIdx] = xiaBestTo.order;
        xiaMoved = true;
      }
    }

    if (!xiaMoved) {
      break;
    }
  }

  return xiaOrders;
}

/** 每日主题：取当天出现最多、且命中用户偏好的标签 */
function xiaBuildTheme(xiaItems, xiaWantTags) {
  const xiaCounter = {};
  xiaItems.forEach(function (xiaItem) {
    xiaItem.spot.tags.forEach(function (xiaTag) {
      xiaCounter[xiaTag] = (xiaCounter[xiaTag] || 0) + 1;
    });
  });

  const xiaOrdered = Object.keys(xiaCounter).sort(function (xiaA, xiaB) {
    return xiaCounter[xiaB] - xiaCounter[xiaA];
  });
  const xiaPreferred = xiaOrdered.filter(function (xiaTag) {
    return xiaWantTags.indexOf(xiaTag) !== -1;
  });
  const xiaPicked = (xiaPreferred.length > 0 ? xiaPreferred : xiaOrdered).slice(0, 2);
  if (xiaPicked.length === 0) {
    return '自由活动';
  }
  return xiaPicked.join('·') + '主题';
}

/** 中文推荐理由 */
function xiaBuildReason(xiaSpot, xiaTravel, xiaWantTags) {
  const xiaMatched = xiaIntersect(xiaSpot.tags, xiaWantTags);
  if (xiaMatched.length > 0) {
    return '标签匹配：' + xiaMatched.join('、');
  }
  const xiaCategoryName = XIA_ROUTE_CONFIG.categoryNames[xiaSpot.category] || '海岛景点';
  return '顺路推荐：' + xiaCategoryName + '，距上一站约 ' + xiaTravel + ' 分钟';
}

/** 组装单日输出结构 */
function xiaBuildDayOutput(xiaOrder, xiaDayIndex, xiaSpotMap, xiaCtx, xiaWantTags) {
  const xiaResult = xiaBuildDay(xiaOrder, xiaSpotMap, xiaCtx);
  if (!xiaResult) {
    return {
      day: xiaDayIndex,
      theme: '自由活动',
      startTime: xiaMinutesToTime(xiaCtx.dayStart),
      endTime: xiaMinutesToTime(xiaCtx.dayStart),
      totalDuration: 0,
      distanceKm: 0,
      items: []
    };
  }

  const xiaItems = xiaResult.items.map(function (xiaItem) {
    const xiaSpot = xiaItem.spot;
    return {
      spotId: xiaSpot.spotId,
      name: xiaSpot.name,
      category: xiaSpot.category,
      cover: xiaSpot.cover,
      startTime: xiaMinutesToTime(xiaItem.start),
      endTime: xiaMinutesToTime(xiaItem.end),
      stayMinutes: xiaSpot.stayMinutes,
      travelMinutes: xiaItem.travelMinutes,
      ticketPrice: Number(xiaSpot.ticketPrice.toFixed(2)),
      latitude: xiaSpot.latitude,
      longitude: xiaSpot.longitude,
      reason: xiaBuildReason(xiaSpot, xiaItem.travelMinutes, xiaWantTags)
    };
  });

  return {
    day: xiaDayIndex,
    theme: xiaBuildTheme(xiaResult.items, xiaWantTags),
    startTime: xiaMinutesToTime(xiaCtx.dayStart),
    endTime: xiaMinutesToTime(xiaResult.endTime),
    totalDuration: Math.round(xiaResult.totalDuration),
    distanceKm: Number(xiaResult.distanceKm.toFixed(1)),
    items: xiaItems
  };
}

/**
 * 生成多日行程
 * @param {object} xiaOptions 配置
 * @param {Array<object>} xiaOptions.spots 该岛在线游玩点
 * @param {number} xiaOptions.days 天数 1~7
 * @param {number} xiaOptions.people 人数 1~8（用于主题文案，不改变时长约束）
 * @param {number} xiaOptions.budget 总预算（元）
 * @param {Array<string>} xiaOptions.tags 偏好标签
 * @param {Array<string>} xiaOptions.avoid 避让标签
 * @param {number} xiaOptions.startLat 起点纬度（民宿）
 * @param {number} xiaOptions.startLng 起点经度（民宿）
 * @param {object} xiaOptions.homestay 民宿对象（可选，提供起点）
 * @returns {object} 行程结果
 */
function xiaPlanRoute(xiaOptions) {
  const xiaOpts = xiaOptions || {};
  const xiaDays = Math.min(XIA_ROUTE_CONFIG.maxDays, Math.max(1, parseInt(xiaOpts.days, 10) || 3));
  const xiaPeople = Math.min(XIA_ROUTE_CONFIG.maxPeople, Math.max(1, parseInt(xiaOpts.people, 10) || 2));
  const xiaBudget = Math.max(0, Number(xiaOpts.budget) || 0);
  const xiaWantTags = xiaNormalizeTagList(xiaOpts.tags);
  const xiaAvoid = xiaNormalizeTagList(xiaOpts.avoid);

  const xiaCandidates = xiaFilterCandidates(xiaOpts.spots, xiaAvoid);
  const xiaTicketCap = xiaBudget * XIA_ROUTE_CONFIG.budgetTicketRatio;
  const xiaPool = xiaTrimPoolByBudget(xiaCandidates, xiaTicketCap, xiaWantTags);

  let xiaStartLat = xiaReadCoord(xiaOpts.startLat);
  let xiaStartLng = xiaReadCoord(xiaOpts.startLng);
  if ((xiaStartLat === null || xiaStartLng === null) && xiaOpts.homestay) {
    xiaStartLat = xiaReadCoord(xiaOpts.homestay.latitude);
    xiaStartLng = xiaReadCoord(xiaOpts.homestay.longitude);
  }
  if (xiaStartLat === null || xiaStartLng === null) {
    if (xiaCandidates.length > 0) {
      xiaStartLat = xiaCandidates[0].latitude;
      xiaStartLng = xiaCandidates[0].longitude;
    } else {
      xiaStartLat = 30.86;
      xiaStartLng = 122.66;
    }
  }

  const xiaMatrix = xiaBuildDistanceMatrix(xiaPool);
  const xiaIndexById = {};
  const xiaSpotMap = {};
  xiaPool.forEach(function (xiaSpot, xiaIndex) {
    xiaIndexById[xiaSpot.spotId] = xiaIndex;
    xiaSpotMap[xiaSpot.spotId] = xiaSpot;
  });

  const xiaCtx = {
    dayStart: XIA_DAY_START_MIN,
    dayEnd: XIA_DAY_END_MIN,
    maxDayMinutes: XIA_ROUTE_CONFIG.maxDayMinutes,
    maxSpots: XIA_ROUTE_CONFIG.maxSpotsPerDay,
    startLat: xiaStartLat,
    startLng: xiaStartLng,
    matrix: xiaMatrix,
    indexById: xiaIndexById
  };

  // 贪心构造每日路线
  const xiaUsed = new Set();
  const xiaOrders = [];
  for (let xiaDay = 0; xiaDay < xiaDays; xiaDay += 1) {
    const xiaOrder = [];
    let xiaCur = XIA_DAY_START_MIN;
    let xiaPosId = 0;

    while (xiaOrder.length < XIA_ROUTE_CONFIG.maxSpotsPerDay) {
      const xiaNext = xiaPickNext(xiaPool, xiaUsed, xiaCur, xiaPosId, xiaCtx, xiaWantTags);
      if (!xiaNext) {
        break;
      }
      xiaOrder.push(xiaNext.spot.spotId);
      xiaUsed.add(xiaNext.spot.spotId);
      xiaCur = xiaNext.end;
      xiaPosId = xiaNext.spot.spotId;
    }

    xiaOrders.push(xiaOrder);
  }

  // 2-opt 逐日优化
  for (let xiaI = 0; xiaI < xiaOrders.length; xiaI += 1) {
    const xiaOptimized = xiaTwoOpt(xiaOrders[xiaI], xiaSpotMap, xiaCtx);
    if (xiaOptimized.result) {
      xiaOrders[xiaI] = xiaOptimized.order;
    }
  }

  // 跨天均衡
  xiaBalanceDays(xiaOrders, xiaSpotMap, xiaCtx);

  const xiaDaysOut = xiaOrders.map(function (xiaOrder, xiaIndex) {
    return xiaBuildDayOutput(xiaOrder, xiaIndex + 1, xiaSpotMap, xiaCtx, xiaWantTags);
  });

  const xiaTotalTickets = xiaDaysOut.reduce(function (xiaAcc, xiaDay) {
    return (
      xiaAcc +
      xiaDay.items.reduce(function (xiaInner, xiaItem) {
        return xiaInner + xiaItem.ticketPrice;
      }, 0)
    );
  }, 0);

  const xiaTotalDuration = xiaDaysOut.reduce(function (xiaAcc, xiaDay) {
    return xiaAcc + xiaDay.totalDuration;
  }, 0);

  console.log(
    '[xia] 行程规划：天数=' + xiaDays + ' 人数=' + xiaPeople + ' 预算=' + xiaBudget +
    ' 候选=' + xiaCandidates.length + ' 可编排=' + xiaPool.length +
    ' 门票合计=' + xiaTotalTickets.toFixed(0) + '（上限 ' + xiaTicketCap.toFixed(0) + '）'
  );

  return {
    days: xiaDaysOut,
    totalTickets: Number(xiaTotalTickets.toFixed(2)),
    totalDuration: xiaTotalDuration,
    algorithm: 'greedy+2opt'
  };
}

module.exports = {
  xiaHaversine,
  xiaBuildDistanceMatrix,
  xiaTravelMinutes,
  xiaTimeToMinutes,
  xiaMinutesToTime,
  xiaDeriveSpotTags,
  xiaPlanRoute
};

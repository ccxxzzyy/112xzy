/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_ai_trip.js
 * 说明：AI 行程管家：需求输入、快捷示例、天数/人数/预算参数、生成 loading 与呼吸光晕、
 *       偏好解析卡、逐日行程时间轴、每日 SVG 路线描绘、来源徽标（在线 / 离线降级）、
 *       推荐民宿、小贴士、重新规划与错误重试。
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;
  var xiaRoute = window.xiaIslandRoute;

  xiaUI.xiaSetTabbarActive('ai');

  var XIA_MAX_LEN = 200;
  var XIA_BUDGET_MIN = 500;
  var XIA_BUDGET_MAX = 20000;

  var XIA_CATEGORY_NAMES = {
    lighthouse: '灯塔',
    beach: '沙滩',
    snorkel: '浮潜点',
    viewpoint: '观景平台',
    village: '渔村',
    museum: '博物馆',
    pier: '码头',
    market: '市集',
    church: '教堂',
    temple: '庙宇'
  };

  var XIA_DEFAULT_TIPS = [
    '出发前查好船班与潮汐时刻，给往返码头留出机动时间。',
    '海岛紫外线强，防晒霜、遮阳帽和墨镜要随身带好。',
    '返程船班多在傍晚，预留至少 1 小时到码头候船。'
  ];

  function xiaById(xiaId) {
    return xiaDoc.getElementById(xiaId);
  }

  function xiaNum(xiaValue) {
    var xiaVal = Number(xiaValue);
    return isFinite(xiaVal) ? xiaVal : 0;
  }

  function xiaClamp(xiaValue, xiaMin, xiaMax) {
    return Math.max(xiaMin, Math.min(xiaMax, xiaValue));
  }

  function xiaEsc(xiaValue) {
    return xiaUI.xiaEscapeHtml(xiaValue);
  }

  function xiaReduceMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  var xiaEl = {
    status: xiaById('xiaAiStatus'),
    statusText: xiaById('xiaAiStatusText'),
    message: xiaById('xiaAiMessage'),
    count: xiaById('xiaAiCount'),
    prefill: xiaById('xiaAiPrefill'),
    chips: xiaById('xiaAiChips'),
    days: xiaById('xiaAiDays'),
    people: xiaById('xiaAiPeople'),
    budget: xiaById('xiaAiBudget'),
    budgetChips: xiaById('xiaAiBudgetChips'),
    submit: xiaById('xiaAiSubmit'),
    thinking: xiaById('xiaAiThinking'),
    error: xiaById('xiaAiError'),
    errorMsg: xiaById('xiaAiErrorMsg'),
    retry: xiaById('xiaAiRetry'),
    result: xiaById('xiaAiResult'),
    skeleton: xiaById('xiaAiSkeleton'),
    content: xiaById('xiaAiContent'),
    source: xiaById('xiaAiSource'),
    prefCard: xiaById('xiaAiPrefCard'),
    daysBox: xiaById('xiaAiDaysBox'),
    homestays: xiaById('xiaAiHomestays'),
    tips: xiaById('xiaAiTips'),
    reset: xiaById('xiaAiReset')
  };

  var xiaState = {
    loading: false,
    lastData: null,
    lastPayload: null
  };

  /* ========================================================================
     01. 输入区：字数统计、快捷示例、游玩点预填
     ===================================================================== */
  function xiaUpdateCount() {
    var xiaLen = xiaEl.message.value.length;
    xiaEl.count.textContent = xiaLen + '/' + XIA_MAX_LEN;
    xiaEl.count.classList.toggle('xia-ai-count--near', xiaLen >= 180);
  }

  function xiaSetMessage(xiaText) {
    xiaEl.message.value = String(xiaText || '').slice(0, XIA_MAX_LEN);
    xiaUpdateCount();
  }

  /** 从 localStorage / URL 读取 island.html 选中的游玩点名称 */
  function xiaReadTripSpots() {
    var xiaList = [];
    var xiaRaw = '';

    try {
      xiaRaw = window.localStorage.getItem('xia_trip_spots') || '';
    } catch (xiaErr) {
      console.warn('[xiaAiTrip] 读取本地游玩点失败', xiaErr);
    }

    if (xiaRaw) {
      try {
        var xiaParsed = JSON.parse(xiaRaw);
        if (Array.isArray(xiaParsed)) {
          xiaList = xiaParsed;
        }
      } catch (xiaErr) {
        console.warn('[xiaAiTrip] 本地游玩点不是合法 JSON', xiaErr);
      }
    }

    if (!xiaList.length) {
      var xiaQuery = xiaUI.xiaGetQuery('spots') || '';
      if (!xiaQuery) {
        var xiaHash = String(window.location.hash || '').replace(/^#/, '');
        if (xiaHash.indexOf('spots=') === 0) {
          xiaQuery = decodeURIComponent(xiaHash.slice(6));
        }
      }
      if (xiaQuery) {
        try {
          var xiaParsedQuery = JSON.parse(xiaQuery);
          if (Array.isArray(xiaParsedQuery)) {
            xiaList = xiaParsedQuery;
          }
        } catch (xiaErr) {
          xiaList = xiaQuery.split(/[,，、|]/);
        }
      }
    }

    var xiaNames = [];
    xiaList.forEach(function (xiaItem) {
      var xiaName = typeof xiaItem === 'string'
        ? xiaItem
        : String((xiaItem && (xiaItem.name || xiaItem.title)) || '');
      xiaName = xiaName.trim();
      if (xiaName && xiaNames.indexOf(xiaName) === -1) {
        xiaNames.push(xiaName);
      }
    });
    return xiaNames.slice(0, 8);
  }

  function xiaApplySpotPrefill() {
    var xiaNames = xiaReadTripSpots();
    if (!xiaNames.length) {
      return;
    }
    var xiaText = '想游玩：' + xiaNames.join('、') + '。';
    var xiaCurrent = xiaEl.message.value.trim();
    if (!xiaCurrent) {
      xiaSetMessage(xiaText);
    } else if (xiaCurrent.indexOf('想游玩') === -1) {
      xiaSetMessage(xiaText + xiaCurrent);
    }
    xiaEl.prefill.hidden = false;
    xiaEl.prefill.textContent =
      '已读取你选中的 ' + xiaNames.length + ' 个游玩点，可继续补充天数、人数与预算。';
    console.log('[xiaAiTrip] 预填游玩点：', xiaNames);
  }

  /* ========================================================================
     02. 参数：天数 / 人数步进、预算快捷档位
     ===================================================================== */
  function xiaBindSteppers() {
    var xiaButtons = xiaDoc.querySelectorAll('.xia-ai-stepper-btn');
    Array.prototype.forEach.call(xiaButtons, function (xiaBtn) {
      xiaBtn.addEventListener('click', function () {
        var xiaTarget = xiaById(xiaBtn.getAttribute('data-target'));
        var xiaGroup = xiaBtn.closest('.xia-ai-stepper');
        if (!xiaTarget || !xiaGroup) {
          return;
        }
        var xiaMin = parseInt(xiaGroup.getAttribute('data-min'), 10);
        var xiaMax = parseInt(xiaGroup.getAttribute('data-max'), 10);
        if (!isFinite(xiaMin)) {
          xiaMin = 1;
        }
        if (!isFinite(xiaMax)) {
          xiaMax = 9;
        }
        var xiaStep = parseInt(xiaBtn.getAttribute('data-step'), 10) || 1;
        var xiaCurrent = parseInt(xiaTarget.textContent, 10) || xiaMin;
        var xiaNext = xiaClamp(xiaCurrent + xiaStep, xiaMin, xiaMax);
        xiaTarget.textContent = String(xiaNext);
        console.log('[xiaAiTrip] 参数调整：', xiaTarget.id, xiaNext);
      });
    });
  }

  function xiaSyncBudgetChips() {
    var xiaVal = String(Math.round(xiaNum(xiaEl.budget.value)));
    var xiaChips = xiaEl.budgetChips.querySelectorAll('[data-budget]');
    Array.prototype.forEach.call(xiaChips, function (xiaChip) {
      var xiaOn = xiaChip.getAttribute('data-budget') === xiaVal;
      xiaChip.classList.toggle('xia-tag--active', xiaOn);
      xiaChip.setAttribute('aria-pressed', xiaOn ? 'true' : 'false');
    });
  }

  function xiaBindBudget() {
    xiaEl.budget.addEventListener('input', xiaSyncBudgetChips);
    xiaEl.budget.addEventListener('blur', function () {
      var xiaVal = xiaClamp(
        Math.round(xiaNum(xiaEl.budget.value)) || 3000,
        XIA_BUDGET_MIN,
        XIA_BUDGET_MAX
      );
      xiaEl.budget.value = String(xiaVal);
      xiaSyncBudgetChips();
    });
    xiaEl.budgetChips.addEventListener('click', function (xiaEvent) {
      var xiaBtn = xiaEvent.target.closest('[data-budget]');
      if (!xiaBtn) {
        return;
      }
      xiaEl.budget.value = xiaBtn.getAttribute('data-budget');
      xiaSyncBudgetChips();
    });
  }

  /* ========================================================================
     03. 提交与请求
     ===================================================================== */
  function xiaCollectPayload() {
    var xiaMessage = xiaEl.message.value.trim();
    if (!xiaMessage) {
      xiaUI.xiaToast('先说说你想怎么玩，再来生成行程', 'info');
      xiaEl.message.focus();
      return null;
    }
    if (xiaMessage.length < 2) {
      xiaUI.xiaToast('再多说一点你的计划吧', 'info');
      xiaEl.message.focus();
      return null;
    }
    if (xiaMessage.length > XIA_MAX_LEN) {
      xiaMessage = xiaMessage.slice(0, XIA_MAX_LEN);
      xiaSetMessage(xiaMessage);
    }

    var xiaDays = xiaClamp(parseInt(xiaEl.days.textContent, 10) || 3, 1, 7);
    var xiaPeople = xiaClamp(parseInt(xiaEl.people.textContent, 10) || 2, 1, 8);
    var xiaBudget = xiaClamp(
      Math.round(xiaNum(xiaEl.budget.value)) || 3000,
      XIA_BUDGET_MIN,
      XIA_BUDGET_MAX
    );

    xiaEl.days.textContent = String(xiaDays);
    xiaEl.people.textContent = String(xiaPeople);
    xiaEl.budget.value = String(xiaBudget);
    xiaSyncBudgetChips();

    return {
      message: xiaMessage,
      days: xiaDays,
      people: xiaPeople,
      budget: xiaBudget
    };
  }

  function xiaUpdateStatus(xiaSource) {
    if (!xiaEl.status) {
      return;
    }
    xiaEl.status.classList.remove('xia-ai-status--offline', 'xia-ai-status--busy');
    if (xiaSource === 'rule+algo') {
      xiaEl.status.classList.add('xia-ai-status--offline');
      xiaEl.statusText.textContent = '离线规划 · 本地规则引擎';
      return;
    }
    if (xiaSource === 'llm+algo') {
      xiaEl.statusText.textContent = '在线 · AI 已规划';
      return;
    }
    xiaEl.statusText.textContent = '在线 · AI 已就绪';
  }

  function xiaSetLoading(xiaLoading) {
    xiaState.loading = !!xiaLoading;
    xiaUI.xiaLoading(xiaEl.submit, xiaLoading);
    xiaEl.thinking.classList.toggle('xia-ai-thinking--on', xiaLoading);
    if (xiaLoading) {
      xiaEl.status.classList.remove('xia-ai-status--offline');
      xiaEl.status.classList.add('xia-ai-status--busy');
      xiaEl.statusText.textContent = '规划中 · 正在理解需求';
    } else {
      xiaEl.status.classList.remove('xia-ai-status--busy');
      xiaUpdateStatus(xiaState.lastData ? xiaState.lastData.source : '');
    }
  }

  function xiaShowSkeleton() {
    xiaEl.error.hidden = true;
    /* 首次生成展示骨架屏；已有结果时保留旧结果，避免重新规划时页面闪空 */
    if (!xiaState.lastData) {
      xiaEl.result.hidden = false;
      xiaEl.skeleton.hidden = false;
      xiaEl.content.hidden = true;
    }
  }

  function xiaHideSkeleton() {
    xiaEl.skeleton.hidden = true;
    if (!xiaState.lastData) {
      xiaEl.result.hidden = true;
    }
  }

  function xiaShowError(xiaErr) {
    var xiaRateLimited = !!xiaErr && (
      xiaErr.code === 429 ||
      xiaErr.status === 429 ||
      (xiaErr.xiaData && xiaErr.xiaData.code === 429)
    );
    var xiaMsg = xiaRateLimited
      ? '请求太频繁，请稍后再试'
      : ((xiaErr && xiaErr.message) || '行程生成失败，请稍后重试');

    console.error('[xiaAiTrip] 行程生成失败：', xiaErr);
    xiaEl.error.hidden = false;
    xiaEl.errorMsg.textContent = xiaMsg;
    xiaUI.xiaToast(xiaMsg, 'error');
  }

  function xiaGenerate() {
    if (xiaState.loading) {
      return;
    }
    var xiaPayload = xiaCollectPayload();
    if (!xiaPayload) {
      return;
    }

    xiaState.lastPayload = xiaPayload;
    xiaEl.error.hidden = true;
    xiaSetLoading(true);
    xiaShowSkeleton();
    console.log('[xiaAiTrip] 发起行程规划：', xiaPayload);

    xiaPost('/ai/trip', xiaPayload, { timeout: 45000 }).then(function (xiaData) {
      console.log('[xiaAiTrip] /api/ai/trip 返回数据：', xiaData);
      if (!xiaData || !Array.isArray(xiaData.days)) {
        throw new Error('行程数据为空，请稍后重试');
      }
      xiaState.lastData = xiaData;
      xiaRenderResult(xiaData);
    }).catch(function (xiaErr) {
      xiaHideSkeleton();
      xiaShowError(xiaErr);
    }).then(function () {
      xiaSetLoading(false);
    });
  }

  /* ========================================================================
     04. 结果渲染
     ===================================================================== */
  function xiaDurationText(xiaMinutes) {
    var xiaMin = Math.max(0, Math.round(xiaNum(xiaMinutes)));
    if (xiaMin < 60) {
      return xiaMin + ' 分钟';
    }
    var xiaHour = Math.floor(xiaMin / 60);
    var xiaRest = xiaMin % 60;
    return xiaHour + ' 小时' + (xiaRest ? ' ' + xiaRest + ' 分' : '');
  }

  function xiaImageSrc(xiaPath, xiaFallback) {
    var xiaValue = String(xiaPath || '').trim();
    if (!xiaValue) {
      return xiaFallback;
    }
    if (/^(https?:)?\/\//i.test(xiaValue)) {
      return xiaFallback;
    }
    if (xiaValue.charAt(0) === '/' || xiaValue.indexOf('./') === 0) {
      return xiaEsc(xiaValue);
    }
    return xiaEsc('./' + xiaValue);
  }

  function xiaSourceHtml(xiaData) {
    var xiaOffline = xiaData.source === 'rule+algo' || xiaData.offline === true;
    var xiaHtml = '' +
      '<span class="xia-ai-source-icon"><i class="xia-icon ' +
        (xiaOffline ? 'xia-icon-wifi' : 'xia-icon-ai') + '"></i></span>' +
      '<div class="xia-ai-source-body">' +
        '<p class="xia-ai-source-title">' +
          (xiaOffline
            ? '离线规划模式 · 已使用本地规则引擎'
            : 'AI 在线规划 · 已结合路线算法校验') +
        '</p>' +
        '<p class="xia-ai-source-desc">' +
          (xiaOffline
            ? '本次未能连接大模型（网络异常、限流或超时），已切换本地规则引擎生成行程，时间窗、预算与每日时长约束同样通过校验。'
            : '大模型已完成需求解析，路线由 Haversine 距离矩阵 + 贪心 + 2-opt 算法校验，可直接照着走。') +
        '</p>' +
        '<div class="xia-ai-source-badges">' +
          '<span class="xia-ai-source-badge">' +
            (xiaOffline ? '本地规则 + 路线算法' : 'LLM + 路线算法') + '</span>';

    if (xiaNum(xiaData.adjusted) > 0) {
      xiaHtml += '<span class="xia-ai-source-badge xia-ai-source-badge--warn">已自动修正 ' +
        xiaNum(xiaData.adjusted) + ' 处不合理安排</span>';
    }
    if (xiaData.cached) {
      xiaHtml += '<span class="xia-ai-source-badge xia-ai-source-badge--accent">命中缓存</span>';
    }
    if (xiaOffline) {
      xiaHtml += '<span class="xia-ai-source-badge xia-ai-source-badge--warn">离线规划</span>';
    }

    return xiaHtml + '</div></div>';
  }

  function xiaTagListHtml(xiaTags, xiaModifier, xiaEmptyText) {
    var xiaList = Array.isArray(xiaTags) ? xiaTags.filter(function (xiaTag) {
      return String(xiaTag || '').trim();
    }) : [];
    if (!xiaList.length) {
      return '<span class="xia-hint">' + xiaEsc(xiaEmptyText) + '</span>';
    }
    return xiaList.map(function (xiaTag) {
      return '<span class="xia-tag ' + xiaModifier + '">' + xiaEsc(xiaTag) + '</span>';
    }).join('');
  }

  function xiaPreferenceHtml(xiaPreference, xiaFallback) {
    var xiaPref = xiaPreference || {};
    var xiaFallbackData = xiaFallback || {};
    var xiaDays = xiaNum(xiaPref.days) || xiaNum(xiaFallbackData.days);
    var xiaPeople = xiaNum(xiaPref.people) || xiaNum(xiaFallbackData.people);
    var xiaBudget = xiaNum(xiaPref.budget) || xiaNum(xiaFallbackData.budget);
    var xiaSummary = String(xiaPref.summary || '').trim() ||
      '已根据你的描述匹配海岛、游玩点与预算，逐日安排见下方。';

    return '' +
      '<div class="xia-ai-pref-grid">' +
        '<div class="xia-ai-pref-item">' +
          '<span class="xia-ai-pref-num">' + xiaDays + '</span>' +
          '<span class="xia-ai-pref-label">出行天数</span>' +
        '</div>' +
        '<div class="xia-ai-pref-item">' +
          '<span class="xia-ai-pref-num">' + xiaPeople + '</span>' +
          '<span class="xia-ai-pref-label">同行人数</span>' +
        '</div>' +
        '<div class="xia-ai-pref-item">' +
          '<span class="xia-ai-pref-num">' + xiaUI.xiaFormatPrice(xiaBudget) + '</span>' +
          '<span class="xia-ai-pref-label">总预算</span>' +
        '</div>' +
      '</div>' +
      '<div class="xia-ai-pref-group">' +
        '<span class="xia-ai-pref-group-label">偏好标签</span>' +
        '<div class="xia-ai-pref-tags">' +
          xiaTagListHtml(xiaPref.tags, 'xia-tag--active', '未识别到明确偏好') +
        '</div>' +
      '</div>' +
      '<div class="xia-ai-pref-group">' +
        '<span class="xia-ai-pref-group-label">尽量避开</span>' +
        '<div class="xia-ai-pref-tags">' +
          xiaTagListHtml(xiaPref.avoid, 'xia-tag--accent', '暂无特别避让') +
        '</div>' +
      '</div>' +
      '<p class="xia-ai-pref-summary">' + xiaEsc(xiaSummary) + '</p>';
  }

  function xiaStopHtml(xiaItem) {
    var xiaCategory = XIA_CATEGORY_NAMES[xiaItem.category] || '海岛景点';
    var xiaTicket = xiaNum(xiaItem.ticketPrice) > 0
      ? '门票 ' + xiaUI.xiaFormatPrice(xiaItem.ticketPrice)
      : '免门票';
    var xiaTravel = xiaNum(xiaItem.travelMinutes) > 0
      ? '<span><i class="xia-icon xia-icon-location"></i>车程 ' +
        xiaNum(xiaItem.travelMinutes) + ' 分钟</span>'
      : '';

    return '' +
      '<div class="xia-timeline-item">' +
        '<div class="xia-ai-stop">' +
          '<div class="xia-ai-stop-top">' +
            '<span class="xia-ai-stop-time">' + xiaEsc(xiaItem.startTime || '--:--') + '</span>' +
            '<span class="xia-ai-stop-arrive">建议到达</span>' +
            '<span class="xia-ai-cat">' + xiaEsc(xiaCategory) + '</span>' +
          '</div>' +
          '<p class="xia-ai-stop-name">' + xiaEsc(xiaItem.name || '未命名游玩点') + '</p>' +
          '<div class="xia-ai-stop-meta">' +
            '<span><i class="xia-icon xia-icon-clock"></i>停留 ' +
              xiaNum(xiaItem.stayMinutes) + ' 分钟</span>' +
            '<span><i class="xia-icon xia-icon-ticket"></i>' + xiaTicket + '</span>' +
            xiaTravel +
          '</div>' +
          '<p class="xia-ai-stop-reason">' + xiaEsc(xiaItem.reason || '顺路推荐') + '</p>' +
        '</div>' +
      '</div>';
  }

  function xiaRouteSvgHtml(xiaItems, xiaDayNo) {
    if (!xiaRoute || typeof xiaRoute.xiaNormalizePoints !== 'function') {
      return '';
    }
    var xiaPoints = xiaRoute.xiaNormalizePoints(xiaItems, 300, 120, 22);
    if (!xiaPoints.length) {
      return '';
    }
    var xiaD = xiaRoute.xiaBuildPolyline(xiaPoints);
    var xiaPathHtml = xiaPoints.length > 1
      ? '<path class="xia-ai-route-halo" d="' + xiaD + '"></path>' +
        '<path class="xia-ai-route-path" d="' + xiaD + '"></path>'
      : '';
    var xiaDotsHtml = xiaPoints.map(function (xiaPoint) {
      return '<circle class="xia-ai-route-dot" cx="' + xiaPoint.x + '" cy="' + xiaPoint.y +
        '" r="8"></circle>' +
        '<text class="xia-ai-route-num" x="' + xiaPoint.x + '" y="' + (xiaPoint.y + 3.2) + '">' +
        xiaPoint.label + '</text>';
    }).join('');

    return '' +
      '<div class="xia-ai-route">' +
        '<svg viewBox="0 0 300 120" role="img" aria-label="第 ' + xiaDayNo + ' 天路线示意图">' +
          xiaPathHtml + xiaDotsHtml +
        '</svg>' +
        '<div class="xia-ai-route-caption">' +
          '<span>路线示意 · ' + xiaPoints.length + ' 个点</span>' +
          '<span>按游览顺序编号</span>' +
        '</div>' +
      '</div>';
  }

  function xiaDayHtml(xiaDay, xiaIndex) {
    var xiaItems = Array.isArray(xiaDay.items) ? xiaDay.items : [];
    var xiaDayNo = xiaNum(xiaDay.day) || (xiaIndex + 1);
    var xiaTheme = String(xiaDay.theme || '自由活动');
    var xiaBody = xiaItems.length
      ? '<div class="xia-timeline">' + xiaItems.map(xiaStopHtml).join('') + '</div>' +
        xiaRouteSvgHtml(xiaItems, xiaDayNo)
      : '<div class="xia-ai-day-empty">本日自由活动，可以在民宿附近随意走走。</div>';

    return '' +
      '<article class="xia-card xia-ai-day">' +
        '<div class="xia-ai-day-head">' +
          '<span class="xia-ai-day-no">DAY<b>' + xiaDayNo + '</b></span>' +
          '<div class="xia-ai-day-info">' +
            '<p class="xia-ai-day-title">' + xiaEsc(xiaTheme) + '</p>' +
            '<div class="xia-ai-day-meta">' +
              '<span class="xia-ai-day-chip"><i class="xia-icon xia-icon-clock"></i>' +
                xiaEsc(xiaDay.startTime || '--:--') + '–' +
                xiaEsc(xiaDay.endTime || '--:--') + '</span>' +
              '<span class="xia-ai-day-chip"><i class="xia-icon xia-icon-clock"></i>总时长 ' +
                xiaDurationText(xiaDay.totalDuration) + '</span>' +
              '<span class="xia-ai-day-chip"><i class="xia-icon xia-icon-location"></i>移动 ' +
                xiaNum(xiaDay.distanceKm).toFixed(1) + ' km</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        xiaBody +
      '</article>';
  }

  function xiaDaysHtml(xiaDays) {
    if (!Array.isArray(xiaDays) || !xiaDays.length) {
      return '<p class="xia-hint">暂时没有可展示的行程，请调整需求后重试。</p>';
    }
    return xiaDays.map(xiaDayHtml).join('');
  }

  function xiaHomestaysHtml(xiaList) {
    if (!Array.isArray(xiaList) || !xiaList.length) {
      return '<p class="xia-hint">当前海岛暂时没有可推荐民宿。</p>';
    }
    return xiaList.slice(0, 3).map(function (xiaHs, xiaIndex) {
      var xiaCover = xiaImageSrc(
        xiaHs.cover,
        './images/photos/hs/hs-0' + ((xiaIndex % 9) + 1) + '.jpg'
      );
      var xiaRating = (Math.round(xiaNum(xiaHs.rating) * 10) / 10).toFixed(1);
      return '' +
        '<a class="xia-ai-hs-card" href="./detail.html?id=' + encodeURIComponent(xiaHs.id) + '">' +
          '<span class="xia-ai-hs-cover">' +
            '<img src="' + xiaCover + '" alt="' + xiaEsc(xiaHs.name || '民宿封面') +
              '" loading="lazy">' +
          '</span>' +
          '<span class="xia-ai-hs-body">' +
            '<span class="xia-ai-hs-name">' + xiaEsc(xiaHs.name || '海岛民宿') + '</span>' +
            '<span class="xia-ai-hs-meta"><i class="xia-icon xia-icon-star"></i> ' +
              xiaRating + ' 分 · ' + xiaNum(xiaHs.reviewCount) + ' 条评价</span>' +
            '<span class="xia-ai-hs-foot">' +
              '<span class="xia-price">' + xiaUI.xiaFormatPrice(xiaHs.price) +
                '<span class="xia-price-unit">/晚</span></span>' +
              '<span class="xia-ai-hs-go">查看详情<i class="xia-icon xia-icon-arrow-right"></i></span>' +
            '</span>' +
          '</span>' +
        '</a>';
    }).join('');
  }

  function xiaTipsHtml(xiaTips) {
    var xiaList = Array.isArray(xiaTips) ? xiaTips.filter(function (xiaTip) {
      return String(xiaTip || '').trim();
    }) : [];
    if (!xiaList.length) {
      xiaList = XIA_DEFAULT_TIPS.slice();
    }
    return xiaList.slice(0, 4).map(function (xiaTip) {
      return '<li>' + xiaEsc(xiaTip) + '</li>';
    }).join('');
  }

  function xiaAnimateRoutes() {
    if (!xiaRoute || typeof xiaRoute.xiaAnimatePath !== 'function') {
      return;
    }
    var xiaPaths = xiaEl.daysBox.querySelectorAll('.xia-ai-route-path');
    Array.prototype.forEach.call(xiaPaths, function (xiaPath, xiaIndex) {
      xiaRoute.xiaAnimatePath(xiaPath, { duration: 1300, delay: xiaIndex * 160 });
    });
  }

  function xiaScrollToResult() {
    if (!xiaEl.result || typeof xiaEl.result.scrollIntoView !== 'function') {
      return;
    }
    window.setTimeout(function () {
      xiaEl.result.scrollIntoView({
        behavior: xiaReduceMotion() ? 'auto' : 'smooth',
        block: 'start'
      });
    }, 80);
  }

  function xiaRenderResult(xiaData) {
    var xiaOffline = xiaData.source === 'rule+algo' || xiaData.offline === true;

    xiaEl.source.className = 'xia-ai-source ' +
      (xiaOffline ? 'xia-ai-source--offline' : 'xia-ai-source--online');
    xiaEl.source.innerHTML = xiaSourceHtml(xiaData);
    xiaEl.prefCard.innerHTML = xiaPreferenceHtml(xiaData.preference, xiaState.lastPayload);
    xiaEl.daysBox.innerHTML = xiaDaysHtml(xiaData.days);
    xiaEl.homestays.innerHTML = xiaHomestaysHtml(xiaData.homestays);
    xiaEl.tips.innerHTML = xiaTipsHtml(xiaData.tips);

    xiaEl.skeleton.hidden = true;
    xiaEl.result.hidden = false;
    xiaEl.content.hidden = false;
    xiaEl.content.classList.remove('xia-ai-content--in');
    /* 触发重排以便每次生成都重新播放淡入 */
    void xiaEl.content.offsetWidth;
    xiaEl.content.classList.add('xia-ai-content--in');

    xiaUpdateStatus(xiaData.source);
    console.log('[xiaAiTrip] 行程渲染完成：source=' + xiaData.source +
      ' 天数=' + xiaData.days.length + ' 修正=' + xiaNum(xiaData.adjusted) +
      ' 缓存=' + !!xiaData.cached);

    window.requestAnimationFrame(xiaAnimateRoutes);
    xiaScrollToResult();
  }

  /* ========================================================================
     05. 事件绑定与初始化
     ===================================================================== */
  xiaEl.message.addEventListener('input', xiaUpdateCount);

  xiaEl.chips.addEventListener('click', function (xiaEvent) {
    var xiaBtn = xiaEvent.target.closest('[data-message]');
    if (!xiaBtn) {
      return;
    }
    xiaSetMessage(xiaBtn.getAttribute('data-message'));
    xiaEl.error.hidden = true;
    xiaEl.message.focus();
  });

  xiaEl.submit.addEventListener('click', xiaGenerate);
  xiaEl.retry.addEventListener('click', xiaGenerate);

  xiaEl.reset.addEventListener('click', function () {
    xiaEl.error.hidden = true;
    xiaEl.message.focus();
    xiaEl.message.scrollIntoView({
      behavior: xiaReduceMotion() ? 'auto' : 'smooth',
      block: 'center'
    });
    xiaUI.xiaToast('调整需求后可以再次生成', 'info');
  });

  xiaBindSteppers();
  xiaBindBudget();
  xiaApplySpotPrefill();
  xiaUpdateCount();
  xiaSyncBudgetChips();
  xiaUpdateStatus('');

  console.log('[xiaAiTrip] AI 行程管家已初始化');
})();

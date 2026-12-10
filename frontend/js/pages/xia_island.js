/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_island.js
 * 说明：海岛玩乐：海岛切换 chips、海岛 Hero、游玩点列表与加入行程
 *       （localStorage xia_trip_spots，去重、最多 8 个）、推荐岛上民宿
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;

  var xiaTripKey = 'xia_trip_spots';
  var xiaMaxTripSpots = 8;

  var xiaCategoryMap = {
    lighthouse: '灯塔',
    beach: '沙滩',
    temple: '庙宇',
    village: '渔村',
    snorkel: '浮潜',
    viewpoint: '观景',
    museum: '博物馆',
    pier: '码头',
    market: '市集',
    church: '教堂'
  };

  var xiaIslands = [];
  var xiaCurrentIsland = null;

  function xiaById(xiaId) {
    return xiaDoc.getElementById(xiaId);
  }

  var xiaEl = {
    chips: xiaById('xiaIslandChips'),
    hero: xiaById('xiaIslandHero'),
    cover: xiaById('xiaIslandCover'),
    name: xiaById('xiaIslandName'),
    summary: xiaById('xiaIslandSummary'),
    tags: xiaById('xiaIslandTags'),
    tripCount: xiaById('xiaTripSpotCount'),
    spotList: xiaById('xiaSpotList'),
    homestays: xiaById('xiaIslandHomestays')
  };

  /* ========================================================================
     01. 行程点本地存储
     ===================================================================== */
  function xiaReadTripSpots() {
    try {
      var xiaRaw = window.localStorage.getItem(xiaTripKey);
      var xiaArr = xiaRaw ? JSON.parse(xiaRaw) : [];
      return Array.isArray(xiaArr) ? xiaArr : [];
    } catch (xiaErr) {
      console.error('[xiaIsland] 行程点读取失败：', xiaErr);
      return [];
    }
  }

  function xiaWriteTripSpots(xiaArr) {
    try {
      window.localStorage.setItem(xiaTripKey, JSON.stringify(xiaArr));
    } catch (xiaErr) {
      console.error('[xiaIsland] 行程点写入失败：', xiaErr);
      xiaUI.xiaToast('浏览器存储不可用，行程未保存');
    }
  }

  function xiaSyncTripCount() {
    if (xiaEl.tripCount) {
      xiaEl.tripCount.textContent = String(xiaReadTripSpots().length);
    }
  }

  function xiaSpotKey(xiaItem) {
    if (xiaItem && typeof xiaItem === 'object') {
      return String(xiaItem.id || xiaItem.name || '');
    }
    return String(xiaItem || '');
  }

  function xiaAddTripSpot(xiaSpot) {
    var xiaArr = xiaReadTripSpots();
    var xiaName = String(xiaSpot.name || '').trim();
    if (!xiaName) {
      return;
    }

    var xiaExists = xiaArr.some(function (xiaItem) {
      return xiaSpotKey(xiaItem) === String(xiaSpot.id) ||
        String(xiaItem && (xiaItem.name || xiaItem)) === xiaName;
    });
    if (xiaExists) {
      xiaUI.xiaToast('「' + xiaName + '」已在行程中');
      return;
    }
    if (xiaArr.length >= xiaMaxTripSpots) {
      xiaUI.xiaToast('最多保存 ' + xiaMaxTripSpots + ' 个玩乐点，请先删除部分行程');
      return;
    }

    xiaArr.push({
      id: xiaSpot.id,
      name: xiaName,
      islandId: xiaSpot.islandId,
      islandName: xiaSpot.islandName || ''
    });
    xiaWriteTripSpots(xiaArr);
    xiaSyncTripCount();
    xiaUI.xiaToast('已加入行程：' + xiaName + '（共 ' + xiaArr.length + ' 个）', 'success');
    console.log('[xiaIsland] 行程点列表：', xiaArr);
  }

  /* ========================================================================
     02. 格式化
     ===================================================================== */
  function xiaFmtDuration(xiaMin) {
    var xiaVal = Number(xiaMin) || 0;
    if (!xiaVal) {
      return '时长待定';
    }
    if (xiaVal < 60) {
      return xiaVal + ' 分钟';
    }
    var xiaHours = xiaVal / 60;
    return (xiaHours % 1 === 0 ? String(xiaHours) : xiaHours.toFixed(1)) + ' 小时';
  }

  function xiaFmtTicket(xiaPrice) {
    var xiaNum = Number(xiaPrice) || 0;
    return xiaNum > 0 ? '¥' + xiaNum : '免费';
  }

  /* ========================================================================
     03. 渲染
     ===================================================================== */
  function xiaRenderChips() {
    if (!xiaEl.chips) {
      return;
    }
    xiaEl.chips.innerHTML = xiaIslands.map(function (xiaIsland) {
      var xiaActive = xiaCurrentIsland && xiaIsland.id === xiaCurrentIsland.id;
      return '<button class="xia-island-chip' + (xiaActive ? ' xia-island-chip--active' : '') + '" ' +
        'type="button" role="tab" aria-selected="' + (xiaActive ? 'true' : 'false') + '" ' +
        'data-xia-island-id="' + xiaIsland.id + '">' +
        '<img src="' + xiaUI.xiaEscapeHtml(xiaIsland.cover || './images/photos/hs/hs-01.jpg') + '" ' +
          'alt="' + xiaUI.xiaEscapeHtml(xiaIsland.name) + '" loading="lazy">' +
        '<span>' + xiaUI.xiaEscapeHtml(xiaIsland.name) + '</span>' +
        '</button>';
    }).join('');
  }

  function xiaRenderHero() {
    if (!xiaCurrentIsland) {
      return;
    }
    if (xiaEl.cover) {
      xiaEl.cover.src = xiaCurrentIsland.cover || './images/photos/hs/hs-01.jpg';
      xiaEl.cover.alt = xiaCurrentIsland.name + ' 封面';
    }
    if (xiaEl.name) {
      xiaEl.name.textContent = xiaCurrentIsland.name;
    }
    if (xiaEl.summary) {
      xiaEl.summary.textContent = xiaCurrentIsland.summary || '海岛上的灯塔、沙滩与渔村，等你慢慢走。';
    }
    if (xiaEl.tags) {
      var xiaTagHtml = '';
      if (xiaCurrentIsland.season) {
        xiaTagHtml += '<span class="xia-island-hero-tag xia-island-hero-tag--season">最佳季节 · ' +
          xiaUI.xiaEscapeHtml(xiaCurrentIsland.season) + '</span>';
      }
      (xiaCurrentIsland.tags || []).slice(0, 4).forEach(function (xiaTag) {
        xiaTagHtml += '<span class="xia-island-hero-tag">' + xiaUI.xiaEscapeHtml(xiaTag) + '</span>';
      });
      xiaTagHtml += '<span class="xia-island-hero-tag">' + xiaCurrentIsland.spotCount + ' 个玩乐点</span>';
      xiaTagHtml += '<span class="xia-island-hero-tag">' + xiaCurrentIsland.homestayCount + ' 家民宿</span>';
      xiaEl.tags.innerHTML = xiaTagHtml;
    }
  }

  function xiaSpotCardHtml(xiaSpot) {
    var xiaCategory = xiaCategoryMap[xiaSpot.category] || xiaSpot.category || '玩乐';
    return '<article class="xia-spot-card" data-xia-spot-id="' + xiaSpot.id + '">' +
      '<div class="xia-spot-card-top">' +
        '<div class="xia-spot-card-cover">' +
          '<img src="' + xiaUI.xiaEscapeHtml(xiaSpot.cover || './images/ui/ui-placeholder.svg') + '" ' +
            'alt="' + xiaUI.xiaEscapeHtml(xiaSpot.name) + '" loading="lazy">' +
        '</div>' +
        '<div class="xia-spot-card-body">' +
          '<h3 class="xia-spot-card-name">' + xiaUI.xiaEscapeHtml(xiaSpot.name) + '</h3>' +
          '<div class="xia-spot-card-tags">' +
            '<span class="xia-tag xia-tag--accent">' + xiaUI.xiaEscapeHtml(xiaCategory) + '</span>' +
            '<span class="xia-tag">' + xiaUI.xiaEscapeHtml(xiaSpot.openTime || '全天') + ' - ' +
              xiaUI.xiaEscapeHtml(xiaSpot.closeTime || '不限') + '</span>' +
            '<span class="xia-tag">建议 ' + xiaFmtDuration(xiaSpot.durationMin) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<p class="xia-spot-card-desc">' + xiaUI.xiaEscapeHtml(xiaSpot.description || '暂无介绍') + '</p>' +
      '<div class="xia-spot-card-foot">' +
        '<span class="xia-spot-price">门票 <b>' + xiaUI.xiaEscapeHtml(xiaFmtTicket(xiaSpot.ticketPrice)) + '</b>' +
          (Number(xiaSpot.ticketPrice) > 0 ? '<em> / 人</em>' : '') + '</span>' +
        '<button class="xia-btn xia-btn--primary xia-btn--sm" type="button" ' +
          'data-xia-add-spot="' + xiaSpot.id + '">加入行程</button>' +
      '</div>' +
      '</article>';
  }

  function xiaRenderSpots(xiaList) {
    if (!xiaEl.spotList) {
      return;
    }
    if (!xiaList || !xiaList.length) {
      xiaEl.spotList.innerHTML = xiaUI.xiaEmpty('这座岛暂时还没有上架的玩乐点，换一座岛看看吧。', '暂无玩乐点');
      return;
    }
    xiaEl.spotList.innerHTML = xiaList.map(xiaSpotCardHtml).join('');
  }

  function xiaRenderHomestays(xiaList) {
    if (!xiaEl.homestays) {
      return;
    }
    if (!xiaList || !xiaList.length) {
      xiaEl.homestays.innerHTML = '<p class="xia-hint">这座岛上的民宿正在整理中，先去民宿列表逛逛。</p>';
      return;
    }
    xiaEl.homestays.innerHTML = xiaList.map(function (xiaItem) {
      return '<a class="xia-hs-card" href="./detail.html?id=' + xiaItem.id + '">' +
        '<div class="xia-hs-cover">' +
          '<img src="' + xiaUI.xiaEscapeHtml(xiaItem.cover || './images/photos/hs/hs-01.jpg') + '" ' +
            'alt="' + xiaUI.xiaEscapeHtml(xiaItem.name) + '" loading="lazy">' +
        '</div>' +
        '<div class="xia-hs-body">' +
          '<h3 class="xia-hs-title">' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</h3>' +
          '<p class="xia-hs-sub">' + xiaUI.xiaEscapeHtml(xiaItem.islandName || '海岛') + '</p>' +
          '<div class="xia-hs-meta">' +
            '<span class="xia-hs-meta-item"><i class="xia-icon xia-icon-star"></i>' +
              (Number(xiaItem.rating) || 0).toFixed(1) + '</span>' +
            '<span class="xia-hs-meta-item"><i class="xia-icon xia-icon-guest"></i>' +
              (xiaItem.maxGuests || 2) + ' 人</span>' +
          '</div>' +
          '<div class="xia-hs-foot">' +
            '<span class="xia-price"><em>¥</em>' + xiaUI.xiaEscapeHtml(String(xiaItem.price)) +
              '<span class="xia-price-unit">/晚</span></span>' +
            '<span class="xia-btn xia-btn--accent xia-btn--sm">查看</span>' +
          '</div>' +
        '</div>' +
        '</a>';
    }).join('');
  }

  /* ========================================================================
     04. 数据加载
     ===================================================================== */
  function xiaLoadSpots() {
    if (!xiaCurrentIsland) {
      return;
    }
    xiaEl.spotList.innerHTML = '<div class="xia-spot-card">' +
      '<div class="xia-skeleton xia-skeleton-line xia-skeleton-line--lg"></div>' +
      '<div class="xia-skeleton xia-skeleton-line"></div></div>';
    xiaGet('/spots', { islandId: xiaCurrentIsland.id }).then(function (xiaData) {
      console.log('[xiaIsland] 游玩点列表：', xiaData);
      xiaRenderSpots(xiaData);
    }).catch(function (xiaErr) {
      console.error('[xiaIsland] 游玩点加载失败：', xiaErr);
      xiaEl.spotList.innerHTML = xiaUI.xiaEmpty('玩乐点加载失败，请稍后刷新重试。', '加载失败');
    });
  }

  function xiaLoadHomestays() {
    if (!xiaCurrentIsland) {
      return;
    }
    xiaEl.homestays.innerHTML = '<div class="xia-skeleton xia-skeleton-card"></div>';
    xiaGet('/homestays', { islandId: xiaCurrentIsland.id, pageSize: 4 }).then(function (xiaData) {
      console.log('[xiaIsland] 推荐民宿：', xiaData);
      xiaRenderHomestays(xiaData && xiaData.list);
    }).catch(function (xiaErr) {
      console.error('[xiaIsland] 推荐民宿加载失败：', xiaErr);
      xiaEl.homestays.innerHTML = '<p class="xia-hint">推荐民宿加载失败，稍后再试。</p>';
    });
  }

  function xiaSelectIsland(xiaIslandId) {
    var xiaTarget = null;
    xiaIslands.forEach(function (xiaIsland) {
      if (String(xiaIsland.id) === String(xiaIslandId)) {
        xiaTarget = xiaIsland;
      }
    });
    xiaCurrentIsland = xiaTarget || xiaIslands[0] || null;
    if (!xiaCurrentIsland) {
      return;
    }
    if (xiaUI.xiaSetQuery) {
      xiaUI.xiaSetQuery({ islandId: xiaCurrentIsland.id });
    }
    xiaRenderChips();
    xiaRenderHero();
    xiaLoadSpots();
    xiaLoadHomestays();
  }

  function xiaLoadIslands() {
    xiaGet('/islands').then(function (xiaData) {
      console.log('[xiaIsland] 海岛列表：', xiaData);
      xiaIslands = Array.isArray(xiaData) ? xiaData : [];
      if (!xiaIslands.length) {
        xiaEl.chips.innerHTML = '<span class="xia-hint">暂无海岛数据</span>';
        xiaEl.spotList.innerHTML = xiaUI.xiaEmpty('暂时没有可展示的海岛，请稍后再来。', '暂无海岛');
        xiaEl.homestays.innerHTML = '';
        return;
      }
      var xiaQueryId = Number(xiaUI.xiaGetQuery('islandId')) || 0;
      xiaSelectIsland(xiaQueryId || xiaIslands[0].id);
    }).catch(function (xiaErr) {
      console.error('[xiaIsland] 海岛列表加载失败：', xiaErr);
      xiaEl.chips.innerHTML = '<span class="xia-hint">加载失败</span>';
      xiaEl.spotList.innerHTML = xiaUI.xiaEmpty('海岛数据加载失败，请检查网络后刷新。', '加载失败');
      xiaEl.homestays.innerHTML = '';
    });
  }

  /* ========================================================================
     05. 事件
     ===================================================================== */
  if (xiaEl.chips) {
    xiaEl.chips.addEventListener('click', function (xiaEvent) {
      var xiaBtn = xiaEvent.target.closest('[data-xia-island-id]');
      if (!xiaBtn) {
        return;
      }
      var xiaId = Number(xiaBtn.getAttribute('data-xia-island-id')) || 0;
      if (xiaCurrentIsland && xiaId === xiaCurrentIsland.id) {
        return;
      }
      xiaSelectIsland(xiaId);
    });
  }

  if (xiaEl.spotList) {
    xiaEl.spotList.addEventListener('click', function (xiaEvent) {
      var xiaBtn = xiaEvent.target.closest('[data-xia-add-spot]');
      if (!xiaBtn) {
        return;
      }
      var xiaId = Number(xiaBtn.getAttribute('data-xia-add-spot')) || 0;
      var xiaSpot = null;
      var xiaCards = xiaEl.spotList.querySelectorAll('[data-xia-spot-id]');
      Array.prototype.forEach.call(xiaCards, function (xiaCard) {
        if (Number(xiaCard.getAttribute('data-xia-spot-id')) === xiaId) {
          xiaSpot = xiaCard;
        }
      });
      if (!xiaSpot) {
        return;
      }
      var xiaNameNode = xiaSpot.querySelector('.xia-spot-card-name');
      xiaAddTripSpot({
        id: xiaId,
        name: xiaNameNode ? xiaNameNode.textContent.trim() : '',
        islandId: xiaCurrentIsland ? xiaCurrentIsland.id : 0,
        islandName: xiaCurrentIsland ? xiaCurrentIsland.name : ''
      });
    });
  }

  xiaSyncTripCount();
  xiaLoadIslands();
})();

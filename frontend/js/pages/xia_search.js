/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_search.js
 * 说明：搜索结果页：自动聚焦、300ms 防抖联合搜索、历史记录（最多 10 条）、
 *       热门关键词、民宿 / 玩乐双 Tab 结果渲染
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;
  var xiaHistoryKey = 'xia_search_history';
  var xiaMaxHistory = 10;
  var xiaHotWords = ['日出', '海景', '浮潜', '亲子', '安静', '海鲜'];

  var xiaCategoryNames = {
    lighthouse: '灯塔',
    beach: '沙滩',
    temple: '寺庙',
    village: '渔村',
    snorkel: '浮潜',
    viewpoint: '观景台',
    museum: '博物馆',
    pier: '码头',
    market: '市集',
    church: '教堂'
  };

  function xiaById(xiaId) {
    return xiaDoc.getElementById(xiaId);
  }

  function xiaNum(xiaValue) {
    var xiaVal = Number(xiaValue);
    return isFinite(xiaVal) ? xiaVal : 0;
  }

  function xiaOneDecimal(xiaValue) {
    return (Math.round(xiaNum(xiaValue) * 10) / 10).toFixed(1);
  }

  var xiaState = {
    kw: '',
    type: 'homestay',
    data: null,
    seq: 0
  };

  var xiaEl = {
    input: xiaById('xiaSearchInput'),
    searchBtn: xiaById('xiaSearchBtn'),
    cancelBtn: xiaById('xiaSearchCancel'),
    historyPanel: xiaById('xiaSearchHistoryPanel'),
    resultPanel: xiaById('xiaSearchResultPanel'),
    historyBlock: xiaById('xiaHistoryBlock'),
    historyTags: xiaById('xiaHistoryTags'),
    clearBtn: xiaById('xiaClearHistory'),
    hotTags: xiaById('xiaHotTags'),
    tabs: xiaById('xiaSearchTabs'),
    tabHomeCount: xiaById('xiaTabHomestayCount'),
    tabSpotCount: xiaById('xiaTabSpotCount'),
    summary: xiaById('xiaSearchSummary'),
    homestayList: xiaById('xiaHomestayList'),
    spotList: xiaById('xiaSpotList'),
    empty: xiaById('xiaSearchEmpty'),
    loading: xiaById('xiaSearchLoading')
  };

  /* ========================================================================
     01. 视图切换 / 历史记录
     ===================================================================== */
  function xiaSetView(xiaMode) {
    var xiaIdle = xiaMode === 'idle';
    xiaEl.historyPanel.classList.toggle('xia-hidden', !xiaIdle);
    xiaEl.resultPanel.classList.toggle('xia-hidden', xiaIdle);
  }

  function xiaReadHistory() {
    try {
      var xiaRaw = window.localStorage.getItem(xiaHistoryKey);
      var xiaArr = xiaRaw ? JSON.parse(xiaRaw) : [];
      if (!Array.isArray(xiaArr)) {
        return [];
      }
      return xiaArr
        .map(function (xiaItem) { return String(xiaItem).trim(); })
        .filter(function (xiaItem) { return !!xiaItem; })
        .slice(0, xiaMaxHistory);
    } catch (xiaErr) {
      console.error('[xiaSearch] 搜索历史读取失败：', xiaErr);
      return [];
    }
  }

  function xiaWriteHistory(xiaKeyword) {
    var xiaArr = xiaReadHistory().filter(function (xiaItem) {
      return xiaItem !== xiaKeyword;
    });
    xiaArr.unshift(xiaKeyword);
    xiaArr = xiaArr.slice(0, xiaMaxHistory);
    try {
      window.localStorage.setItem(xiaHistoryKey, JSON.stringify(xiaArr));
    } catch (xiaErr) {
      console.error('[xiaSearch] 搜索历史写入失败：', xiaErr);
    }
    return xiaArr;
  }

  function xiaRenderHistory() {
    var xiaArr = xiaReadHistory();
    xiaEl.historyBlock.classList.toggle('xia-hidden', xiaArr.length === 0);
    xiaEl.historyTags.innerHTML = xiaArr.map(function (xiaKeyword) {
      return '<button class="xia-tag xia-tag--outline" type="button" data-kw="' +
        xiaUI.xiaEscapeHtml(xiaKeyword) + '">' +
        '<i class="xia-icon xia-icon-clock"></i>' +
        xiaUI.xiaEscapeHtml(xiaKeyword) + '</button>';
    }).join('');
  }

  function xiaRenderHot() {
    xiaEl.hotTags.innerHTML = xiaHotWords.map(function (xiaKeyword) {
      return '<button class="xia-tag" type="button" data-kw="' +
        xiaUI.xiaEscapeHtml(xiaKeyword) + '">' +
        xiaUI.xiaEscapeHtml(xiaKeyword) + '</button>';
    }).join('');
  }

  function xiaClearHistory() {
    if (!xiaReadHistory().length) {
      return;
    }
    xiaUI.xiaConfirm('清空后无法恢复，确定清空全部搜索历史吗？', '清空搜索历史').then(function (xiaOk) {
      if (!xiaOk) {
        return;
      }
      try {
        window.localStorage.removeItem(xiaHistoryKey);
      } catch (xiaErr) {
        console.error('[xiaSearch] 搜索历史清除失败：', xiaErr);
      }
      xiaRenderHistory();
      xiaUI.xiaToast('搜索历史已清空');
    });
  }

  /* ========================================================================
     02. 结果模板
     ===================================================================== */
  function xiaHomestayRowHtml(xiaItem) {
    var xiaTags = (xiaItem.tags || []).slice(0, 3).map(function (xiaTag) {
      return '<span class="xia-mini-tag">' + xiaUI.xiaEscapeHtml(xiaTag) + '</span>';
    }).join('');

    return '' +
      '<a class="xia-hs-row" href="./detail.html?id=' + encodeURIComponent(xiaItem.id) + '">' +
        '<span class="xia-hs-row-cover"><img src="' +
          xiaUI.xiaEscapeHtml(xiaItem.cover || './images/photos/hs/hs-01.jpg') + '" alt="' +
          xiaUI.xiaEscapeHtml(xiaItem.name) + '" loading="lazy"></span>' +
        '<span class="xia-hs-row-body">' +
          '<span class="xia-hs-row-name">' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</span>' +
          '<span class="xia-hs-row-meta"><i class="xia-icon xia-icon-compass"></i>' +
            xiaUI.xiaEscapeHtml(xiaItem.islandName || '海岛民宿') + ' · 可住 ' +
            Math.max(1, xiaNum(xiaItem.maxGuests)) + ' 人</span>' +
          '<span class="xia-hs-row-meta"><i class="xia-icon xia-icon-star"></i>' +
            xiaOneDecimal(xiaItem.rating) + ' 分 · ' + xiaNum(xiaItem.reviewCount) + ' 条评价</span>' +
          '<span class="xia-hs-tags">' + xiaTags + '</span>' +
        '</span>' +
        '<span class="xia-hs-row-price"><b>' + xiaUI.xiaFormatPrice(xiaItem.price) +
          '</b><em>起 / 晚</em></span>' +
      '</a>';
  }

  function xiaDurationText(xiaMinutes) {
    var xiaMin = xiaNum(xiaMinutes);
    if (!xiaMin) {
      return '';
    }
    if (xiaMin < 60) {
      return xiaMin + ' 分钟';
    }
    return '约 ' + (Math.round(xiaMin / 6) / 10) + ' 小时';
  }

  function xiaSpotRowHtml(xiaSpot) {
    var xiaCategory = xiaCategoryNames[xiaSpot.category] || '海岛玩乐';
    var xiaTime = xiaSpot.openTime && xiaSpot.closeTime
      ? xiaSpot.openTime + '–' + xiaSpot.closeTime
      : '全天开放';
    var xiaDuration = xiaDurationText(xiaSpot.durationMin);
    var xiaTicket = xiaNum(xiaSpot.ticketPrice);
    var xiaPriceHtml = xiaTicket > 0
      ? '<span class="xia-spot-price">' + xiaUI.xiaFormatPrice(xiaTicket) + '</span>'
      : '<span class="xia-spot-price xia-spot-price--free">免费</span>';

    return '' +
      '<a class="xia-spot-row" href="./island.html?islandId=' +
        encodeURIComponent(xiaSpot.islandId) + '">' +
        '<span class="xia-spot-cover"><img src="' +
          xiaUI.xiaEscapeHtml(xiaSpot.cover || './images/photos/island/island-huaniao.jpg') + '" alt="' +
          xiaUI.xiaEscapeHtml(xiaSpot.name) + '" loading="lazy"></span>' +
        '<span class="xia-spot-body">' +
          '<span class="xia-spot-name">' + xiaUI.xiaEscapeHtml(xiaSpot.name) + '</span>' +
          '<span class="xia-spot-meta"><i class="xia-icon xia-icon-compass"></i>' +
            xiaUI.xiaEscapeHtml(xiaSpot.islandName || '海岛') + ' · ' +
            xiaUI.xiaEscapeHtml(xiaCategory) + '</span>' +
          '<span class="xia-spot-meta"><i class="xia-icon xia-icon-clock"></i>' +
            xiaUI.xiaEscapeHtml(xiaTime) +
            (xiaDuration ? ' · 建议 ' + xiaUI.xiaEscapeHtml(xiaDuration) : '') + '</span>' +
        '</span>' +
        xiaPriceHtml +
      '</a>';
  }

  /* ========================================================================
     03. 结果渲染与 Tab
     ===================================================================== */
  function xiaUpdateTabsUI() {
    var xiaTabs = xiaEl.tabs.querySelectorAll('.xia-tab');
    Array.prototype.forEach.call(xiaTabs, function (xiaTab) {
      var xiaActive = xiaTab.getAttribute('data-type') === xiaState.type;
      xiaTab.classList.toggle('xia-tab--active', xiaActive);
      xiaTab.setAttribute('aria-selected', xiaActive ? 'true' : 'false');
    });
    xiaEl.homestayList.classList.toggle('xia-hidden', xiaState.type !== 'homestay');
    xiaEl.spotList.classList.toggle('xia-hidden', xiaState.type !== 'spot');
  }

  function xiaRenderResults() {
    var xiaData = xiaState.data || {};
    var xiaHomes = Array.isArray(xiaData.homestays) ? xiaData.homestays : [];
    var xiaSpots = Array.isArray(xiaData.spots) ? xiaData.spots : [];
    var xiaTotal = xiaHomes.length + xiaSpots.length;

    xiaEl.summary.innerHTML = '找到 <b>' + xiaTotal + '</b> 个与“' +
      xiaUI.xiaEscapeHtml(xiaState.kw) + '”相关的结果';
    xiaEl.tabHomeCount.textContent = String(xiaHomes.length);
    xiaEl.tabSpotCount.textContent = String(xiaSpots.length);
    xiaEl.loading.classList.add('xia-hidden');

    if (!xiaTotal) {
      xiaEl.tabs.classList.add('xia-hidden');
      xiaEl.homestayList.classList.add('xia-hidden');
      xiaEl.spotList.classList.add('xia-hidden');
      xiaEl.empty.classList.remove('xia-hidden');
      xiaEl.empty.innerHTML = xiaUI.xiaEmpty(
        '没有找到“' + xiaState.kw + '”相关内容，换个关键词试试', '没有结果'
      );
      return;
    }

    xiaEl.tabs.classList.remove('xia-hidden');
    xiaEl.empty.classList.add('xia-hidden');

    xiaEl.homestayList.innerHTML = xiaHomes.length
      ? xiaHomes.map(xiaHomestayRowHtml).join('')
      : '<p class="xia-hint xia-search-list-hint">没有相关民宿，看看玩乐结果。</p>';
    xiaEl.spotList.innerHTML = xiaSpots.length
      ? xiaSpots.map(xiaSpotRowHtml).join('')
      : '<p class="xia-hint xia-search-list-hint">没有相关玩乐点，看看民宿结果。</p>';

    if (xiaState.type === 'homestay' && !xiaHomes.length && xiaSpots.length) {
      xiaState.type = 'spot';
    } else if (xiaState.type === 'spot' && !xiaSpots.length && xiaHomes.length) {
      xiaState.type = 'homestay';
    }
    xiaUpdateTabsUI();
  }

  /* ========================================================================
     04. 搜索请求
     ===================================================================== */
  function xiaDoSearch(xiaKeyword, xiaExplicit) {
    var xiaKw = String(xiaKeyword || '').trim().slice(0, 40);
    if (!xiaKw) {
      xiaState.kw = '';
      xiaState.seq += 1;
      xiaUI.xiaSetQuery({ kw: null }, true);
      xiaSetView('idle');
      xiaRenderHistory();
      return;
    }

    xiaState.kw = xiaKw;
    xiaEl.input.value = xiaKw;
    if (xiaExplicit) {
      xiaWriteHistory(xiaKw);
      xiaRenderHistory();
    }
    xiaUI.xiaSetQuery({ kw: xiaKw }, true);

    xiaSetView('result');
    xiaEl.loading.classList.remove('xia-hidden');
    xiaEl.summary.textContent = '正在搜索“' + xiaKw + '”…';
    xiaEl.tabs.classList.add('xia-hidden');
    xiaEl.homestayList.classList.add('xia-hidden');
    xiaEl.spotList.classList.add('xia-hidden');
    xiaEl.empty.classList.add('xia-hidden');

    var xiaSeq = ++xiaState.seq;
    console.log('[xiaSearch] 发起联合搜索：', xiaKw);
    xiaGet('/search', { kw: xiaKw }).then(function (xiaData) {
      if (xiaSeq !== xiaState.seq) {
        return;
      }
      console.log('[xiaSearch] 搜索结果渲染数据：', xiaData);
      xiaState.data = xiaData || { homestays: [], spots: [] };
      xiaRenderResults();
    }).catch(function (xiaErr) {
      if (xiaSeq !== xiaState.seq) {
        return;
      }
      console.error('[xiaSearch] 搜索失败：', xiaErr);
      xiaEl.loading.classList.add('xia-hidden');
      xiaEl.tabs.classList.add('xia-hidden');
      xiaEl.homestayList.classList.add('xia-hidden');
      xiaEl.spotList.classList.add('xia-hidden');
      xiaEl.empty.classList.remove('xia-hidden');
      xiaEl.empty.innerHTML = xiaUI.xiaEmpty(
        '搜索失败，请确认后端与数据库已启动后重试', '搜索失败'
      );
      xiaEl.summary.textContent = '搜索失败';
    });
  }

  /* ========================================================================
     05. 事件绑定
     ===================================================================== */
  var xiaDebouncedSearch = xiaUI.xiaDebounce(function () {
    xiaDoSearch(xiaEl.input.value, false);
  }, 300);

  xiaEl.input.addEventListener('input', function () {
    if (!xiaEl.input.value.trim()) {
      xiaState.seq += 1;
      xiaState.kw = '';
      xiaUI.xiaSetQuery({ kw: null }, true);
      xiaSetView('idle');
      xiaRenderHistory();
      return;
    }
    xiaDebouncedSearch();
  });

  xiaEl.input.addEventListener('keydown', function (xiaEvent) {
    if (xiaEvent.key !== 'Enter') {
      return;
    }
    xiaEvent.preventDefault();
    xiaDoSearch(xiaEl.input.value, true);
  });

  xiaEl.searchBtn.addEventListener('click', function () {
    xiaDoSearch(xiaEl.input.value, true);
  });

  xiaEl.cancelBtn.addEventListener('click', function () {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.location.href = './index.html';
    }
  });

  function xiaOnTagClick(xiaEvent) {
    var xiaBtn = xiaEvent.target.closest('[data-kw]');
    if (!xiaBtn) {
      return;
    }
    xiaDoSearch(xiaBtn.getAttribute('data-kw'), true);
  }

  xiaEl.historyTags.addEventListener('click', xiaOnTagClick);
  xiaEl.hotTags.addEventListener('click', xiaOnTagClick);
  xiaEl.clearBtn.addEventListener('click', xiaClearHistory);

  xiaEl.tabs.addEventListener('click', function (xiaEvent) {
    var xiaBtn = xiaEvent.target.closest('.xia-tab');
    if (!xiaBtn) {
      return;
    }
    var xiaType = xiaBtn.getAttribute('data-type');
    if (xiaType !== 'homestay' && xiaType !== 'spot') {
      return;
    }
    xiaState.type = xiaType;
    xiaUpdateTabsUI();
  });

  /* ========================================================================
     06. 启动
     ===================================================================== */
  xiaUI.xiaSetTabbarActive('homestay');
  xiaRenderHot();
  xiaRenderHistory();

  var xiaInitialKw = String(xiaUI.xiaGetQuery('kw') || '').trim();
  if (xiaInitialKw) {
    xiaEl.input.value = xiaInitialKw.slice(0, 40);
    xiaDoSearch(xiaInitialKw, true);
  } else {
    xiaSetView('idle');
    xiaEl.input.focus();
  }
})();

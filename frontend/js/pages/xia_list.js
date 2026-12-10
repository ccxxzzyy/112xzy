/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_list.js
 * 说明：民宿列表：URL 参数同步、排序、标签多选、价格/人数筛选弹层、
 *       骨架屏、空态、分页加载更多（IntersectionObserver + 按钮兜底）
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;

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

  var xiaSorts = ['bayes', 'price-asc', 'price-desc', 'rating'];
  var xiaPriceMax = 1500;
  var xiaGuestMax = 10;

  var xiaState = {
    page: 1,
    pageSize: 8,
    sort: 'bayes',
    islandId: '',
    keyword: '',
    tags: [],
    minPrice: '',
    maxPrice: '',
    guests: 0,
    total: 0,
    hasMore: true,
    loading: false,
    loaded: false,
    seq: 0
  };

  var xiaEl = {
    grid: xiaById('xiaListGrid'),
    empty: xiaById('xiaListEmpty'),
    foot: xiaById('xiaListFoot'),
    more: xiaById('xiaLoadMore'),
    sentinel: xiaById('xiaListSentinel'),
    count: xiaById('xiaListCount'),
    pageHint: xiaById('xiaListPageHint'),
    chips: xiaById('xiaListChips'),
    sortTabs: xiaById('xiaSortTabs'),
    filterBtn: xiaById('xiaFilterBtn'),
    mask: xiaById('xiaFilterMask'),
    closeBtn: xiaById('xiaFilterClose'),
    priceMin: xiaById('xiaPriceMin'),
    priceMax: xiaById('xiaPriceMax'),
    priceFill: xiaById('xiaPriceFill'),
    priceText: xiaById('xiaFilterPriceText'),
    guestValue: xiaById('xiaGuestValue'),
    guestText: xiaById('xiaFilterGuestText'),
    guestMinus: xiaById('xiaGuestMinus'),
    guestPlus: xiaById('xiaGuestPlus'),
    confirm: xiaById('xiaFilterConfirm'),
    reset: xiaById('xiaFilterReset')
  };

  var xiaGuestDraft = 0;

  /* ========================================================================
     01. URL 参数初始化
     ===================================================================== */
  function xiaParsePrice(xiaRaw, xiaFallback) {
    if (xiaRaw === null || xiaRaw === undefined || xiaRaw === '') {
      return xiaFallback;
    }
    var xiaVal = Math.round(Number(xiaRaw));
    if (!isFinite(xiaVal) || xiaVal < 0 || xiaVal > xiaPriceMax) {
      return xiaFallback;
    }
    return xiaVal;
  }

  function xiaReadUrlState() {
    var xiaParams = new URLSearchParams(window.location.search);

    var xiaSort = xiaParams.get('sort') || '';
    xiaState.sort = xiaSorts.indexOf(xiaSort) > -1 ? xiaSort : 'bayes';

    xiaState.islandId = String(xiaParams.get('islandId') || '').replace(/[^\d]/g, '');
    xiaState.keyword = String(xiaParams.get('keyword') || '').slice(0, 40);

    xiaState.tags = String(xiaParams.get('tags') || '')
      .split(',')
      .map(function (xiaTag) { return xiaTag.trim(); })
      .filter(function (xiaTag) { return !!xiaTag; })
      .slice(0, 6);

    var xiaMin = xiaParsePrice(xiaParams.get('minPrice'), '');
    var xiaMax = xiaParsePrice(xiaParams.get('maxPrice'), '');
    xiaState.minPrice = xiaMin === 0 ? '' : xiaMin;
    xiaState.maxPrice = xiaMax === xiaPriceMax ? '' : xiaMax;
    if (xiaState.minPrice !== '' && xiaState.maxPrice !== '' &&
        xiaState.minPrice > xiaState.maxPrice) {
      xiaState.minPrice = '';
      xiaState.maxPrice = '';
    }

    var xiaGuests = parseInt(xiaParams.get('guests'), 10);
    xiaState.guests = isFinite(xiaGuests) ? Math.max(0, Math.min(xiaGuestMax, xiaGuests)) : 0;

    var xiaPage = parseInt(xiaParams.get('page'), 10);
    xiaState.page = isFinite(xiaPage) && xiaPage > 0 ? xiaPage : 1;
    xiaGuestDraft = xiaState.guests;
  }

  /* ========================================================================
     02. 视图状态同步
     ===================================================================== */
  function xiaUpdateSortUI() {
    var xiaTabs = xiaEl.sortTabs.querySelectorAll('.xia-tab');
    Array.prototype.forEach.call(xiaTabs, function (xiaTab) {
      var xiaActive = xiaTab.getAttribute('data-sort') === xiaState.sort;
      xiaTab.classList.toggle('xia-tab--active', xiaActive);
      xiaTab.setAttribute('aria-selected', xiaActive ? 'true' : 'false');
    });
  }

  function xiaUpdateChipsUI() {
    var xiaChips = xiaEl.chips.querySelectorAll('.xia-tag');
    Array.prototype.forEach.call(xiaChips, function (xiaChip) {
      var xiaOn = xiaState.tags.indexOf(xiaChip.getAttribute('data-tag')) > -1;
      xiaChip.classList.toggle('xia-tag--active', xiaOn);
      xiaChip.setAttribute('aria-pressed', xiaOn ? 'true' : 'false');
    });
  }

  function xiaUpdateRangeVisual() {
    var xiaMin = Number(xiaEl.priceMin.value);
    var xiaMax = Number(xiaEl.priceMax.value);
    xiaEl.priceFill.style.left = (xiaMin / xiaPriceMax * 100) + '%';
    xiaEl.priceFill.style.right = (100 - xiaMax / xiaPriceMax * 100) + '%';
    xiaEl.priceText.textContent = xiaUI.xiaFormatPrice(xiaMin) + ' - ' + xiaUI.xiaFormatPrice(xiaMax);
  }

  function xiaHasFilter() {
    return xiaState.tags.length > 0 ||
      xiaState.minPrice !== '' ||
      xiaState.maxPrice !== '' ||
      xiaState.guests > 0;
  }

  function xiaUpdateFilterUI() {
    xiaEl.priceMin.value = xiaState.minPrice === '' ? 0 : xiaState.minPrice;
    xiaEl.priceMax.value = xiaState.maxPrice === '' ? xiaPriceMax : xiaState.maxPrice;
    xiaUpdateRangeVisual();

    xiaEl.guestValue.textContent = String(xiaState.guests);
    xiaEl.guestText.textContent = xiaState.guests > 0 ? xiaState.guests + ' 人' : '不限';
    xiaEl.guestMinus.disabled = xiaState.guests <= 0;
    xiaEl.guestPlus.disabled = xiaState.guests >= xiaGuestMax;

    xiaEl.filterBtn.classList.toggle('xia-filter-btn--on', xiaHasFilter());
  }

  function xiaSyncUrl() {
    xiaUI.xiaSetQuery({
      islandId: xiaState.islandId || null,
      keyword: xiaState.keyword || null,
      tags: xiaState.tags.length ? xiaState.tags.join(',') : null,
      minPrice: xiaState.minPrice !== '' ? xiaState.minPrice : null,
      maxPrice: xiaState.maxPrice !== '' ? xiaState.maxPrice : null,
      guests: xiaState.guests > 0 ? xiaState.guests : null,
      sort: xiaState.sort === 'bayes' ? null : xiaState.sort,
      page: xiaState.page > 1 ? xiaState.page : null
    }, true);
  }

  /* ========================================================================
     03. 列表卡片模板
     ===================================================================== */
  function xiaListCardHtml(xiaItem) {
    var xiaTags = (xiaItem.tags || []).slice(0, 3).map(function (xiaTag) {
      return '<span class="xia-mini-tag">' + xiaUI.xiaEscapeHtml(xiaTag) + '</span>';
    }).join('');

    return '' +
      '<a class="xia-hs-card" href="./detail.html?id=' + encodeURIComponent(xiaItem.id) + '">' +
        '<div class="xia-hs-cover">' +
          '<img src="' + xiaUI.xiaEscapeHtml(xiaItem.cover || './images/photos/hs/hs-01.jpg') +
            '" alt="' + xiaUI.xiaEscapeHtml(xiaItem.name) + '" loading="lazy">' +
          '<div class="xia-hs-badge-row">' +
            '<span class="xia-badge">' + xiaUI.xiaEscapeHtml(xiaItem.islandName || '海岛民宿') + '</span>' +
            '<span class="xia-badge xia-badge--accent">' +
              xiaOneDecimal(xiaItem.bayesScore || xiaItem.rating) + ' 分</span>' +
          '</div>' +
        '</div>' +
        '<div class="xia-hs-body">' +
          '<h3 class="xia-hs-title">' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</h3>' +
          '<div class="xia-hs-sub"><i class="xia-icon xia-icon-location"></i>' +
            xiaUI.xiaEscapeHtml(xiaItem.address || '海岛民宿') + '</div>' +
          '<div class="xia-hs-tags">' + xiaTags + '</div>' +
          '<div class="xia-hs-meta">' +
            '<span class="xia-hs-meta-item"><i class="xia-icon xia-icon-guest"></i>可住 ' +
              Math.max(1, xiaNum(xiaItem.maxGuests)) + ' 人</span>' +
            '<span class="xia-hs-meta-item"><i class="xia-icon xia-icon-star"></i>' +
              xiaOneDecimal(xiaItem.rating) + '（' + xiaNum(xiaItem.reviewCount) + '）</span>' +
          '</div>' +
          '<div class="xia-hs-foot">' +
            '<span class="xia-price">' + xiaUI.xiaFormatPrice(xiaItem.price) +
              '<span class="xia-price-unit">/晚</span></span>' +
            '<span class="xia-hs-book">可订</span>' +
          '</div>' +
        '</div>' +
      '</a>';
  }

  /* ========================================================================
     04. 请求与渲染
     ===================================================================== */
  function xiaBuildQuery() {
    var xiaQuery = {
      page: xiaState.page,
      pageSize: xiaState.pageSize,
      sort: xiaState.sort
    };
    if (xiaState.islandId) {
      xiaQuery.islandId = xiaState.islandId;
    }
    if (xiaState.keyword) {
      xiaQuery.keyword = xiaState.keyword;
    }
    if (xiaState.tags.length) {
      xiaQuery.tags = xiaState.tags.join(',');
    }
    if (xiaState.minPrice !== '') {
      xiaQuery.minPrice = xiaState.minPrice;
    }
    if (xiaState.maxPrice !== '') {
      xiaQuery.maxPrice = xiaState.maxPrice;
    }
    if (xiaState.guests > 0) {
      xiaQuery.guests = xiaState.guests;
    }
    return xiaQuery;
  }

  function xiaUpdateSummary() {
    xiaEl.count.innerHTML = '共 <b>' + xiaState.total + '</b> 家民宿';
    if (!xiaState.total) {
      xiaEl.pageHint.textContent = '';
      return;
    }
    xiaEl.pageHint.textContent = xiaState.hasMore
      ? '已显示 ' + xiaEl.grid.children.length + ' 家'
      : '已全部加载';
  }

  function xiaRenderList(xiaList, xiaReset) {
    if (!xiaList.length) {
      xiaEl.grid.innerHTML = '';
      xiaEl.foot.hidden = true;
      if (xiaReset) {
        xiaEl.empty.hidden = false;
        xiaEl.empty.innerHTML = xiaUI.xiaEmpty(
          '没有符合条件的民宿，试试放宽价格或减少标签', '暂无结果'
        ) + '<button class="xia-btn xia-btn--soft xia-btn--sm xia-list-empty-btn" type="button" data-xia-reset>重置筛选</button>';
        var xiaResetBtn = xiaEl.empty.querySelector('[data-xia-reset]');
        if (xiaResetBtn) {
          xiaResetBtn.addEventListener('click', xiaResetFilters);
        }
      }
      return;
    }

    var xiaHtml = xiaList.map(xiaListCardHtml).join('');
    if (xiaReset) {
      xiaEl.grid.innerHTML = xiaHtml;
    } else {
      xiaEl.grid.insertAdjacentHTML('beforeend', xiaHtml);
    }
    xiaEl.empty.hidden = true;
    xiaEl.foot.hidden = !xiaState.hasMore;
    xiaEl.more.textContent = '加载更多';
  }

  function xiaFetchList(xiaReset, xiaStartPage) {
    if (!xiaReset && xiaState.loading) {
      return;
    }
    if (!xiaReset && !xiaState.hasMore) {
      return;
    }

    if (xiaReset) {
      xiaState.page = xiaStartPage || 1;
      xiaState.hasMore = true;
      xiaEl.grid.innerHTML = xiaUI.xiaSkeleton(4);
      xiaEl.empty.hidden = true;
      xiaEl.foot.hidden = true;
      xiaEl.count.textContent = '正在为你挑民宿…';
      xiaEl.pageHint.textContent = '';
    }

    xiaState.loading = true;
    var xiaSeq = ++xiaState.seq;
    var xiaQuery = xiaBuildQuery();
    console.log('[xiaList] 请求民宿列表：', xiaQuery);
    xiaUI.xiaLoading(xiaEl.more, true);

    xiaGet('/homestays', xiaQuery).then(function (xiaData) {
      if (xiaSeq !== xiaState.seq) {
        return;
      }
      xiaState.loading = false;
      xiaState.loaded = true;
      xiaUI.xiaLoading(xiaEl.more, false);

      var xiaList = (xiaData && xiaData.list) || [];
      xiaState.total = xiaNum(xiaData && xiaData.total);
      xiaState.hasMore = !!(xiaData && xiaData.hasMore);
      console.log('[xiaList] 列表渲染数据：', xiaData);

      xiaRenderList(xiaList, xiaReset);
      xiaUpdateSummary();
      xiaSyncUrl();
    }).catch(function (xiaErr) {
      if (xiaSeq !== xiaState.seq) {
        return;
      }
      xiaState.loading = false;
      xiaState.loaded = true;
      xiaUI.xiaLoading(xiaEl.more, false);
      console.error('[xiaList] 民宿列表加载失败：', xiaErr);

      if (!xiaReset) {
        xiaState.page = Math.max(1, xiaState.page - 1);
      }
      xiaEl.grid.innerHTML = '';
      xiaEl.foot.hidden = true;
      xiaEl.empty.hidden = false;
      xiaEl.empty.innerHTML = xiaUI.xiaEmpty(
        '民宿列表加载失败，请确认后端与数据库已启动', '加载失败'
      );
      xiaEl.count.textContent = '加载失败';
      xiaEl.pageHint.textContent = '';
    });
  }

  function xiaLoadMore() {
    if (xiaState.loading || !xiaState.hasMore || !xiaState.total) {
      return;
    }
    xiaState.page += 1;
    xiaFetchList(false);
  }

  /* ========================================================================
     05. 排序 / 标签 / 筛选弹层交互
     ===================================================================== */
  function xiaResetFilters() {
    xiaState.tags = [];
    xiaState.minPrice = '';
    xiaState.maxPrice = '';
    xiaState.guests = 0;
    xiaState.sort = 'bayes';
    xiaGuestDraft = 0;
    xiaUpdateSortUI();
    xiaUpdateChipsUI();
    xiaUpdateFilterUI();
    xiaSyncUrl();
    xiaFetchList(true);
  }

  function xiaOpenFilter() {
    xiaUpdateFilterUI();
    xiaGuestDraft = xiaState.guests;
    xiaEl.mask.classList.add('xia-modal-mask--open');
    xiaDoc.body.style.overflow = 'hidden';
  }

  function xiaCloseFilter() {
    xiaEl.mask.classList.remove('xia-modal-mask--open');
    xiaDoc.body.style.overflow = '';
  }

  xiaEl.sortTabs.addEventListener('click', function (xiaEvent) {
    var xiaBtn = xiaEvent.target.closest('.xia-tab');
    if (!xiaBtn) {
      return;
    }
    var xiaSort = xiaBtn.getAttribute('data-sort');
    if (xiaSorts.indexOf(xiaSort) < 0 || xiaSort === xiaState.sort) {
      return;
    }
    xiaState.sort = xiaSort;
    xiaUpdateSortUI();
    xiaSyncUrl();
    xiaFetchList(true);
  });

  xiaEl.chips.addEventListener('click', function (xiaEvent) {
    var xiaBtn = xiaEvent.target.closest('.xia-tag');
    if (!xiaBtn) {
      return;
    }
    var xiaTag = xiaBtn.getAttribute('data-tag');
    var xiaIndex = xiaState.tags.indexOf(xiaTag);
    if (xiaIndex > -1) {
      xiaState.tags.splice(xiaIndex, 1);
    } else {
      xiaState.tags.push(xiaTag);
    }
    xiaUpdateChipsUI();
    xiaSyncUrl();
    xiaFetchList(true);
  });

  xiaEl.filterBtn.addEventListener('click', xiaOpenFilter);
  xiaEl.closeBtn.addEventListener('click', xiaCloseFilter);
  xiaEl.mask.addEventListener('click', function (xiaEvent) {
    if (xiaEvent.target === xiaEl.mask) {
      xiaCloseFilter();
    }
  });
  xiaDoc.addEventListener('keydown', function (xiaEvent) {
    if (xiaEvent.key === 'Escape' && xiaEl.mask.classList.contains('xia-modal-mask--open')) {
      xiaCloseFilter();
    }
  });

  xiaEl.priceMin.addEventListener('input', function () {
    if (Number(xiaEl.priceMin.value) > Number(xiaEl.priceMax.value)) {
      xiaEl.priceMax.value = xiaEl.priceMin.value;
    }
    xiaUpdateRangeVisual();
  });

  xiaEl.priceMax.addEventListener('input', function () {
    if (Number(xiaEl.priceMax.value) < Number(xiaEl.priceMin.value)) {
      xiaEl.priceMin.value = xiaEl.priceMax.value;
    }
    xiaUpdateRangeVisual();
  });

  xiaEl.guestMinus.addEventListener('click', function () {
    xiaGuestDraft = Math.max(0, xiaGuestDraft - 1);
    xiaEl.guestValue.textContent = String(xiaGuestDraft);
    xiaEl.guestText.textContent = xiaGuestDraft > 0 ? xiaGuestDraft + ' 人' : '不限';
    xiaEl.guestMinus.disabled = xiaGuestDraft <= 0;
    xiaEl.guestPlus.disabled = xiaGuestDraft >= xiaGuestMax;
  });

  xiaEl.guestPlus.addEventListener('click', function () {
    xiaGuestDraft = Math.min(xiaGuestMax, xiaGuestDraft + 1);
    xiaEl.guestValue.textContent = String(xiaGuestDraft);
    xiaEl.guestText.textContent = xiaGuestDraft > 0 ? xiaGuestDraft + ' 人' : '不限';
    xiaEl.guestMinus.disabled = xiaGuestDraft <= 0;
    xiaEl.guestPlus.disabled = xiaGuestDraft >= xiaGuestMax;
  });

  xiaEl.reset.addEventListener('click', function () {
    xiaGuestDraft = 0;
    xiaEl.priceMin.value = 0;
    xiaEl.priceMax.value = xiaPriceMax;
    xiaEl.guestValue.textContent = '0';
    xiaEl.guestText.textContent = '不限';
    xiaEl.guestMinus.disabled = true;
    xiaEl.guestPlus.disabled = false;
    xiaUpdateRangeVisual();
  });

  xiaEl.confirm.addEventListener('click', function () {
    var xiaMin = Number(xiaEl.priceMin.value);
    var xiaMax = Number(xiaEl.priceMax.value);
    xiaState.minPrice = xiaMin > 0 ? xiaMin : '';
    xiaState.maxPrice = xiaMax < xiaPriceMax ? xiaMax : '';
    xiaState.guests = xiaGuestDraft;
    console.log('[xiaList] 筛选条件：', {
      minPrice: xiaState.minPrice,
      maxPrice: xiaState.maxPrice,
      guests: xiaState.guests,
      tags: xiaState.tags
    });
    xiaCloseFilter();
    xiaUpdateFilterUI();
    xiaSyncUrl();
    xiaFetchList(true);
  });

  xiaEl.more.addEventListener('click', xiaLoadMore);

  if ('IntersectionObserver' in window && xiaEl.sentinel) {
    var xiaObserver = new IntersectionObserver(function (xiaEntries) {
      xiaEntries.forEach(function (xiaEntry) {
        if (xiaEntry.isIntersecting) {
          xiaLoadMore();
        }
      });
    }, { rootMargin: '240px 0px' });
    xiaObserver.observe(xiaEl.sentinel);
  }

  /* ========================================================================
     06. 启动
     ===================================================================== */
  xiaUI.xiaSetTabbarActive('homestay');
  xiaReadUrlState();
  xiaUpdateSortUI();
  xiaUpdateChipsUI();
  xiaUpdateFilterUI();
  xiaFetchList(true, xiaState.page);
})();

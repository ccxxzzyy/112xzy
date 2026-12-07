/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_detail.js
 * 说明：民宿详情：图集滑动与圆点、收藏（localStorage）、设施映射、
 *       房型价格、住客评价加载更多、预订须知折叠、底部预订栏
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;
  var xiaFavKey = 'xia_favorites';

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

  var xiaId = (function () {
    var xiaRaw = xiaUI.xiaGetQuery('id');
    return xiaRaw && /^\d+$/.test(xiaRaw) ? xiaRaw : '';
  })();

  var xiaEl = {
    hero: xiaById('xiaDetailHero'),
    gallery: xiaById('xiaDetailGallery'),
    dots: xiaById('xiaDetailDots'),
    body: xiaById('xiaDetailBody'),
    bar: xiaById('xiaBookingBar'),
    barPrice: xiaById('xiaBarPrice'),
    barHint: xiaById('xiaBarHint'),
    bookBtn: xiaById('xiaBookBtn'),
    favBtn: xiaById('xiaFavBtn')
  };

  var xiaCurrent = null;
  var xiaReviewKeys = [];
  var xiaReviewTotal = 0;
  var xiaReviewsLoading = false;
  var xiaGalleryTick = false;

  var xiaFacilityIcons = {
    'WiFi': 'wifi',
    '无线网络': 'wifi',
    '空调': 'ac',
    '早餐': 'breakfast',
    '海景露台': 'beach',
    '露台': 'beach',
    '独立卫浴': 'shield',
    '24小时热水': 'wave',
    '吹风机': 'shield',
    '投影仪': 'ticket',
    '公用厨房': 'kitchen',
    '厨房': 'kitchen',
    '免费停车': 'parking',
    '停车': 'parking',
    '宠物友好': 'pet',
    '洗衣机': 'shield',
    '冰箱': 'kitchen'
  };

  /* ========================================================================
     01. 收藏（localStorage: xia_favorites）
     ===================================================================== */
  function xiaReadFav() {
    try {
      var xiaRaw = window.localStorage.getItem(xiaFavKey);
      var xiaArr = xiaRaw ? JSON.parse(xiaRaw) : [];
      if (!Array.isArray(xiaArr)) {
        return [];
      }
      return xiaArr.map(function (xiaItem) { return String(xiaItem); });
    } catch (xiaErr) {
      console.error('[xiaDetail] 收藏数据读取失败：', xiaErr);
      return [];
    }
  }

  function xiaWriteFav(xiaArr) {
    try {
      window.localStorage.setItem(xiaFavKey, JSON.stringify(xiaArr));
    } catch (xiaErr) {
      console.error('[xiaDetail] 收藏数据写入失败：', xiaErr);
      xiaUI.xiaToast('浏览器存储不可用，收藏未保存');
    }
  }

  function xiaSyncFavUI() {
    if (!xiaEl.favBtn) {
      return;
    }
    var xiaOn = !!xiaId && xiaReadFav().indexOf(xiaId) > -1;
    xiaEl.favBtn.classList.toggle('xia-back-btn--on', xiaOn);
    xiaEl.favBtn.setAttribute('aria-pressed', xiaOn ? 'true' : 'false');
    xiaEl.favBtn.setAttribute('aria-label', xiaOn ? '取消收藏' : '收藏民宿');
  }

  if (xiaEl.favBtn) {
    xiaEl.favBtn.addEventListener('click', function () {
      if (!xiaId || !xiaCurrent) {
        return;
      }
      var xiaArr = xiaReadFav();
      var xiaIndex = xiaArr.indexOf(xiaId);
      if (xiaIndex > -1) {
        xiaArr.splice(xiaIndex, 1);
        xiaUI.xiaToast('已取消收藏');
      } else {
        xiaArr.push(xiaId);
        xiaUI.xiaToast('已加入收藏');
      }
      xiaWriteFav(xiaArr);
      xiaSyncFavUI();
      console.log('[xiaDetail] 收藏列表：', xiaArr);
    });
  }

  /* ========================================================================
     02. 图集渲染与圆点跟随
     ===================================================================== */
  function xiaGallerySources(xiaItem) {
    var xiaImages = Array.isArray(xiaItem.images) ? xiaItem.images.filter(function (xiaSrc) {
      return !!xiaSrc;
    }) : [];
    if (!xiaImages.length && xiaItem.cover) {
      xiaImages = [xiaItem.cover];
    }
    return xiaImages.slice(0, 3);
  }

  function xiaRenderGallery(xiaItem) {
    var xiaSources = xiaGallerySources(xiaItem);
    if (!xiaEl.gallery) {
      return;
    }
    if (!xiaSources.length) {
      xiaEl.gallery.innerHTML = '<div class="xia-gallery-item">' +
        xiaUI.xiaEmpty('商家暂未上传图片', '暂无图片') + '</div>';
      return;
    }
    xiaEl.gallery.innerHTML = xiaSources.map(function (xiaSrc, xiaIndex) {
      return '<div class="xia-gallery-item">' +
        '<img src="' + xiaUI.xiaEscapeHtml(xiaSrc) + '" alt="' +
          xiaUI.xiaEscapeHtml(xiaItem.name) + ' 图 ' + (xiaIndex + 1) + '" ' +
          (xiaIndex === 0 ? 'fetchpriority="high"' : 'loading="lazy"') + '>' +
        '<span class="xia-gallery-count">' + (xiaIndex + 1) + ' / ' + xiaSources.length + '</span>' +
      '</div>';
    }).join('');

    if (xiaEl.dots) {
      xiaEl.dots.innerHTML = xiaSources.map(function (xiaSrc, xiaIndex) {
        return '<span class="xia-dot' + (xiaIndex === 0 ? ' xia-dot--active' : '') + '"></span>';
      }).join('');
    }
  }

  function xiaSyncGalleryDots() {
    if (!xiaEl.gallery || !xiaEl.dots) {
      return;
    }
    var xiaFirst = xiaEl.gallery.firstElementChild;
    if (!xiaFirst) {
      return;
    }
    var xiaStep = xiaFirst.offsetWidth + 8;
    var xiaIndex = Math.round(xiaEl.gallery.scrollLeft / xiaStep);
    var xiaDots = xiaEl.dots.children;
    Array.prototype.forEach.call(xiaDots, function (xiaDot, xiaDotIndex) {
      xiaDot.classList.toggle('xia-dot--active', xiaDotIndex === xiaIndex);
    });
  }

  if (xiaEl.gallery) {
    xiaEl.gallery.addEventListener('scroll', function () {
      if (xiaGalleryTick) {
        return;
      }
      xiaGalleryTick = true;
      window.requestAnimationFrame(function () {
        xiaGalleryTick = false;
        xiaSyncGalleryDots();
      });
    }, { passive: true });
  }

  /* ========================================================================
     03. 评价模板与追加
     ===================================================================== */
  function xiaReviewHtml(xiaReview) {
    var xiaName = xiaReview.username || xiaReview.userName || '匿名住客';
    var xiaDate = xiaUI.xiaFormatDate(xiaReview.createdAt || xiaReview.date, 'YYYY-MM-DD');
    return '' +
      '<article class="xia-review">' +
        '<div class="xia-review-head">' +
          '<span class="xia-avatar xia-avatar--sm"><img src="' +
            xiaUI.xiaEscapeHtml(xiaReview.avatar || './images/ui/ui-avatar.svg') +
            '" alt="' + xiaUI.xiaEscapeHtml(xiaName) + ' 的头像" loading="lazy"></span>' +
          '<span class="xia-col">' +
            '<span class="xia-review-name">' + xiaUI.xiaEscapeHtml(xiaName) + '</span>' +
            '<span class="xia-review-date">' + xiaUI.xiaEscapeHtml(xiaDate) + '</span>' +
          '</span>' +
          '<span class="xia-rating"><i class="xia-icon xia-icon-star"></i>' +
            '<b class="xia-rating-num">' + xiaOneDecimal(xiaReview.rating) + '</b></span>' +
        '</div>' +
        '<p class="xia-review-text">' + xiaUI.xiaEscapeHtml(xiaReview.content) + '</p>' +
      '</article>';
  }

  function xiaAddReviews(xiaList, xiaAppend) {
    var xiaBox = xiaById('xiaReviewList');
    if (!xiaBox) {
      return 0;
    }
    var xiaHtml = '';
    var xiaAdded = 0;
    (xiaList || []).forEach(function (xiaReview) {
      var xiaKey = String(xiaReview.id || (xiaReview.username + '|' +
        xiaReview.createdAt + '|' + xiaReview.content));
      if (xiaReviewKeys.indexOf(xiaKey) > -1) {
        return;
      }
      xiaReviewKeys.push(xiaKey);
      xiaHtml += xiaReviewHtml(xiaReview);
      xiaAdded += 1;
    });
    if (!xiaHtml) {
      return 0;
    }
    if (xiaAppend) {
      xiaBox.insertAdjacentHTML('beforeend', xiaHtml);
    } else {
      xiaBox.innerHTML = xiaHtml;
    }
    return xiaAdded;
  }

  function xiaUpdateReviewMore() {
    var xiaBox = xiaById('xiaReviewList');
    var xiaMore = xiaById('xiaReviewMore');
    if (!xiaBox || !xiaMore) {
      return;
    }
    var xiaShown = xiaBox.querySelectorAll('.xia-review').length;
    if (!xiaReviewTotal || xiaShown >= xiaReviewTotal) {
      xiaMore.classList.add('xia-hidden');
      return;
    }
    xiaMore.classList.remove('xia-hidden');
    xiaMore.disabled = false;
    xiaMore.textContent = '查看全部评价（' + xiaReviewTotal + ' 条）';
  }

  function xiaBindReviewMore() {
    var xiaMore = xiaById('xiaReviewMore');
    if (!xiaMore) {
      return;
    }
    xiaMore.addEventListener('click', function () {
      if (xiaReviewsLoading) {
        return;
      }
      xiaReviewsLoading = true;
      xiaUI.xiaLoading(xiaMore, true);
      xiaGet('/homestays/' + encodeURIComponent(xiaId) + '/reviews', {
        page: 1,
        pageSize: 50
      }).then(function (xiaData) {
        console.log('[xiaDetail] 全部评价数据：', xiaData);
        var xiaList = Array.isArray(xiaData) ? xiaData : (xiaData && xiaData.list) || [];
        if (xiaData && xiaData.total) {
          xiaReviewTotal = xiaNum(xiaData.total) || xiaReviewTotal;
        }
        var xiaAdded = xiaAddReviews(xiaList, true);
        xiaReviewsLoading = false;
        xiaUI.xiaLoading(xiaMore, false);
        if (!xiaAdded) {
          xiaMore.textContent = '已显示全部评价';
          xiaMore.disabled = true;
          return;
        }
        xiaUpdateReviewMore();
      }).catch(function (xiaErr) {
        console.error('[xiaDetail] 评价加载失败：', xiaErr);
        xiaReviewsLoading = false;
        xiaUI.xiaLoading(xiaMore, false);
        xiaUI.xiaToast('评价加载失败，请稍后再试');
      });
    });
  }

  function xiaBindCollapse() {
    var xiaHeads = xiaEl.body.querySelectorAll('.xia-collapse-head');
    Array.prototype.forEach.call(xiaHeads, function (xiaHead) {
      xiaHead.addEventListener('click', function () {
        var xiaPanel = xiaHead.parentNode;
        var xiaOpen = xiaPanel.classList.toggle('xia-collapse--open');
        xiaHead.setAttribute('aria-expanded', xiaOpen ? 'true' : 'false');
      });
    });
  }

  /* ========================================================================
     04. 详情模板
     ===================================================================== */
  function xiaDetailTemplate(xiaItem) {
    var xiaTagsHtml = (xiaItem.tags || []).map(function (xiaTag) {
      return '<span class="xia-tag xia-tag--outline">' + xiaUI.xiaEscapeHtml(xiaTag) + '</span>';
    }).join('');

    var xiaFacilities = (xiaItem.facilities || []).map(function (xiaName) {
      var xiaIcon = xiaFacilityIcons[xiaName] || 'shield';
      return '<span class="xia-facility">' +
        '<i class="xia-icon xia-icon-' + xiaIcon + '"></i>' +
        '<span>' + xiaUI.xiaEscapeHtml(xiaName) + '</span></span>';
    }).join('');
    if (!xiaFacilities) {
      xiaFacilities = '<p class="xia-hint">商家暂未填写设施信息，可在预订前咨询。</p>';
    }

    var xiaBeds = xiaNum(xiaItem.beds) || 1;
    var xiaBedrooms = xiaNum(xiaItem.bedrooms) || 1;
    var xiaMaxGuests = Math.max(1, xiaNum(xiaItem.maxGuests) || 1);

    return '' +
      '<section class="xia-card xia-detail-card">' +
        '<h1 class="xia-detail-name">' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</h1>' +
        '<div class="xia-detail-meta">' +
          '<span class="xia-rating"><i class="xia-icon xia-icon-star"></i>' +
            '<b class="xia-rating-num">' + xiaOneDecimal(xiaItem.rating) + '</b>' +
            '<span class="xia-rating-count">' + xiaNum(xiaItem.reviewCount) + ' 条评价</span></span>' +
          '<span class="xia-detail-meta-item"><i class="xia-icon xia-icon-compass"></i>' +
            xiaUI.xiaEscapeHtml((xiaItem.island && xiaItem.island.name) ||
              xiaItem.islandName || '海岛民宿') + '</span>' +
          '<span class="xia-detail-meta-item"><i class="xia-icon xia-icon-guest"></i>可住 ' +
            xiaMaxGuests + ' 人</span>' +
        '</div>' +
        '<p class="xia-detail-addr"><i class="xia-icon xia-icon-location"></i>' +
          '<span>' + xiaUI.xiaEscapeHtml(xiaItem.address || '地址待补充') + '</span></p>' +
        (xiaTagsHtml ? '<div class="xia-chips xia-chips--wrap xia-detail-tags">' + xiaTagsHtml + '</div>' : '') +
        (xiaItem.description
          ? '<p class="xia-detail-desc">' + xiaUI.xiaEscapeHtml(xiaItem.description) + '</p>'
          : '') +
      '</section>' +

      '<section class="xia-card xia-detail-card">' +
        '<div class="xia-section-head">' +
          '<h2 class="xia-section-title">设施与服务</h2>' +
          '<span class="xia-hint">房源已核验</span>' +
        '</div>' +
        '<div class="xia-facility-grid">' + xiaFacilities + '</div>' +
      '</section>' +

      '<section class="xia-card xia-detail-card">' +
        '<div class="xia-section-head">' +
          '<div>' +
            '<h2 class="xia-section-title">房型与价格</h2>' +
            '<p class="xia-section-sub">整套房源 · 独立入住</p>' +
          '</div>' +
          '<span class="xia-price">' + xiaUI.xiaFormatPrice(xiaItem.price) +
            '<span class="xia-price-unit">/晚</span></span>' +
        '</div>' +
        '<div class="xia-room-grid">' +
          '<span class="xia-room-cell"><i class="xia-icon xia-icon-guest"></i>' +
            '<b>' + xiaMaxGuests + '</b>可住人数</span>' +
          '<span class="xia-room-cell"><i class="xia-icon xia-icon-homestay"></i>' +
            '<b>' + xiaBeds + '</b>床型（张）</span>' +
          '<span class="xia-room-cell"><i class="xia-icon xia-icon-home"></i>' +
            '<b>' + xiaBedrooms + '</b>卧室（间）</span>' +
        '</div>' +
        '<div class="xia-room-note"><i class="xia-icon xia-icon-shield"></i>' +
          '<span>下单后商家将在 2 小时内确认；确认前可免费取消，房费由平台担保。</span></div>' +
      '</section>' +

      '<section class="xia-card xia-detail-card">' +
        '<div class="xia-section-head">' +
          '<h2 class="xia-section-title">住客评价</h2>' +
          '<span class="xia-section-more" id="xiaReviewTotal">共 ' + xiaNum(xiaItem.reviewCount) + ' 条</span>' +
        '</div>' +
        '<div class="xia-review-summary">' +
          '<span class="xia-review-score">' + xiaOneDecimal(xiaItem.rating) + '<small>/5</small></span>' +
          '<span class="xia-col">' +
            xiaUI.xiaStarHtml(xiaItem.rating) +
            '<span class="xia-hint">位置、卫生与服务是住客最常提到的关键词</span>' +
          '</span>' +
        '</div>' +
        '<div id="xiaReviewList"></div>' +
        '<button class="xia-btn xia-btn--soft xia-btn--block xia-btn--sm xia-review-more" ' +
          'id="xiaReviewMore" type="button">查看全部评价</button>' +
      '</section>' +

      '<section class="xia-section xia-detail-notes">' +
        '<div class="xia-section-head">' +
          '<h2 class="xia-section-title">预订须知</h2>' +
        '</div>' +
        '<div class="xia-collapse">' +
          '<button class="xia-collapse-head" type="button" aria-expanded="false">' +
            '入住与退房<i class="xia-icon xia-icon-arrow-right"></i></button>' +
          '<div class="xia-collapse-body">' +
            '<p>入住时间 14:00 之后，退房时间 12:00 之前；提前到店可免费寄存行李。</p>' +
            '<p>支持 24 小时自助入住指引，深夜抵达请提前告知商家。</p>' +
          '</div>' +
        '</div>' +
        '<div class="xia-collapse">' +
          '<button class="xia-collapse-head" type="button" aria-expanded="false">' +
            '退订规则<i class="xia-icon xia-icon-arrow-right"></i></button>' +
          '<div class="xia-collapse-body">' +
            '<p>入住前 3 天（含）取消，可全额退款；入住前 3 天内取消，收取首晚房费。</p>' +
            '<p>法定节假日与暑期旺季订单，确认后不可退改，请合理安排行程。</p>' +
          '</div>' +
        '</div>' +
        '<div class="xia-collapse">' +
          '<button class="xia-collapse-head" type="button" aria-expanded="false">' +
            '上岛交通提示<i class="xia-icon xia-icon-arrow-right"></i></button>' +
          '<div class="xia-collapse-body">' +
            '<p>上岛需提前一天购买船票，旺季建议至少提前 1 小时到达码头候船。</p>' +
            '<p>民宿可代订码头接驳车（费用另计），请在下单备注中填写船班时间。</p>' +
          '</div>' +
        '</div>' +
      '</section>';
  }

  /* ========================================================================
     05. 页面渲染入口
     ===================================================================== */
  function xiaShowFatal(xiaText, xiaTitle) {
    if (xiaEl.hero) {
      xiaEl.hero.classList.add('xia-hidden');
    }
    if (xiaEl.bar) {
      xiaEl.bar.classList.add('xia-hidden');
    }
    if (xiaEl.body) {
      xiaEl.body.innerHTML =
        '<div class="xia-detail-fatal">' +
          xiaUI.xiaEmpty(xiaText, xiaTitle) +
          '<a class="xia-btn xia-btn--primary xia-btn--sm" href="./list.html">返回民宿列表</a>' +
        '</div>';
    }
  }

  function xiaRenderDetail(xiaItem) {
    xiaCurrent = xiaItem;
    xiaDoc.title = xiaItem.name + ' · 屿宿';

    xiaRenderGallery(xiaItem);
    xiaEl.body.innerHTML = xiaDetailTemplate(xiaItem);

    xiaReviewKeys = [];
    xiaReviewTotal = xiaNum(xiaItem.reviewCount);
    var xiaInitialReviews = Array.isArray(xiaItem.reviews) ? xiaItem.reviews : [];
    var xiaAdded = xiaAddReviews(xiaInitialReviews, false);
    if (!xiaAdded) {
      xiaById('xiaReviewList').innerHTML =
        '<p class="xia-hint xia-review-empty">还没有住客评价，入住后可以来写下第一段海风记忆。</p>';
    } else if (xiaInitialReviews.length > xiaReviewTotal) {
      xiaReviewTotal = xiaInitialReviews.length;
    }
    xiaUpdateReviewMore();
    xiaBindReviewMore();
    xiaBindCollapse();
    xiaSyncGalleryDots();

    xiaEl.barPrice.innerHTML = xiaUI.xiaFormatPrice(xiaItem.price) +
      '<span class="xia-price-unit">/晚</span>';
    xiaEl.barHint.textContent = '可住 ' + Math.max(1, xiaNum(xiaItem.maxGuests)) +
      ' 人 · ' + (xiaNum(xiaItem.beds) || 1) + ' 张床';
    xiaEl.bookBtn.href = './booking.html?hid=' + encodeURIComponent(xiaItem.id);
    xiaEl.bar.classList.remove('xia-hidden');

    xiaSyncFavUI();
  }

  function xiaLoadDetail() {
    console.log('[xiaDetail] 请求民宿详情，id =', xiaId);
    xiaGet('/homestays/' + encodeURIComponent(xiaId)).then(function (xiaItem) {
      console.log('[xiaDetail] 详情渲染数据：', xiaItem);
      if (!xiaItem || !xiaItem.id) {
        xiaShowFatal('这家民宿可能已下架，换个海岛看看吧', '未找到民宿');
        return;
      }
      xiaRenderDetail(xiaItem);
    }).catch(function (xiaErr) {
      console.error('[xiaDetail] 详情加载失败：', xiaErr);
      if (xiaErr && xiaErr.status === 404) {
        xiaShowFatal('这家民宿可能已下架或链接有误', '未找到民宿');
        return;
      }
      xiaShowFatal('民宿详情加载失败，请确认后端与数据库已启动', '加载失败');
    });
  }

  /* ========================================================================
     06. 启动
     ===================================================================== */
  xiaUI.xiaSetTabbarActive('homestay');

  if (!xiaId) {
    console.warn('[xiaDetail] URL 缺少合法的民宿编号 id');
    xiaShowFatal('缺少民宿编号，请从民宿列表重新进入', '链接有误');
    return;
  }

  xiaSyncFavUI();
  xiaLoadDetail();
})();

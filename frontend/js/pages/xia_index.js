/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_index.js
 * 说明：首页逻辑：canvas 海浪粒子背景、原生轮播（4s 自动 + 手势 + 圆点）、
 *       海岛分类 / 精选民宿 / 口碑榜单的数据渲染、个人中心入口
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;

  xiaUI.xiaSetTabbarActive('home');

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

  function xiaCover(xiaPath, xiaFallback) {
    return xiaUI.xiaEscapeHtml(xiaPath || xiaFallback || './images/photos/hs/hs-01.jpg');
  }

  /* ========================================================================
     01. canvas 海浪背景（2~3 层正弦波 + 浪花粒子）
     ===================================================================== */
  var xiaCanvas = xiaById('xiaWavesCanvas');
  var xiaCtx = xiaCanvas && xiaCanvas.getContext ? xiaCanvas.getContext('2d') : null;
  var xiaWaves = { w: 0, h: 0, t: 0, raf: null, drops: [] };
  var xiaReduceMotion = !!(window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function xiaResizeCanvas() {
    if (!xiaCtx) {
      return;
    }
    var xiaDpr = Math.min(window.devicePixelRatio || 1, 2);
    xiaWaves.w = xiaCanvas.clientWidth || 375;
    xiaWaves.h = xiaCanvas.clientHeight || 132;
    xiaCanvas.width = Math.round(xiaWaves.w * xiaDpr);
    xiaCanvas.height = Math.round(xiaWaves.h * xiaDpr);
    xiaCtx.setTransform(xiaDpr, 0, 0, xiaDpr, 0, 0);

    xiaWaves.drops = [];
    for (var xiaI = 0; xiaI < 18; xiaI += 1) {
      xiaWaves.drops.push({
        x: Math.random() * xiaWaves.w,
        y: Math.random() * xiaWaves.h,
        r: 0.8 + Math.random() * 1.8,
        vx: (Math.random() - 0.5) * 0.18,
        vy: -0.12 - Math.random() * 0.22,
        a: 0.24 + Math.random() * 0.42
      });
    }
  }

  function xiaDrawWaveLayer(xiaTime, xiaAmp, xiaLen, xiaSpeed, xiaBaseY, xiaAlpha, xiaRgb) {
    xiaCtx.beginPath();
    xiaCtx.moveTo(0, xiaWaves.h);
    for (var xiaX = 0; xiaX <= xiaWaves.w; xiaX += 5) {
      var xiaY = xiaBaseY +
        Math.sin(xiaX / xiaLen + xiaTime * xiaSpeed) * xiaAmp +
        Math.sin(xiaX / (xiaLen * 0.52) - xiaTime * xiaSpeed * 0.7) * xiaAmp * 0.38;
      xiaCtx.lineTo(xiaX, xiaY);
    }
    xiaCtx.lineTo(xiaWaves.w, xiaWaves.h);
    xiaCtx.closePath();
    xiaCtx.fillStyle = 'rgba(' + xiaRgb + ',' + xiaAlpha + ')';
    xiaCtx.fill();
  }

  function xiaDrawWaves() {
    if (!xiaCtx) {
      return;
    }
    xiaCtx.clearRect(0, 0, xiaWaves.w, xiaWaves.h);
    xiaDrawWaveLayer(xiaWaves.t * 0.9, 7, 62, 1.1, xiaWaves.h * 0.6, 0.14, '140, 224, 232');
    xiaDrawWaveLayer(xiaWaves.t, 9, 86, 0.8, xiaWaves.h * 0.73, 0.18, '255, 255, 255');
    xiaDrawWaveLayer(xiaWaves.t * 1.2, 6, 48, 1.5, xiaWaves.h * 0.86, 0.12, '255, 190, 150');

    for (var xiaI = 0; xiaI < xiaWaves.drops.length; xiaI += 1) {
      var xiaDrop = xiaWaves.drops[xiaI];
      xiaCtx.beginPath();
      xiaCtx.fillStyle = 'rgba(255, 255, 255, ' + xiaDrop.a + ')';
      xiaCtx.arc(xiaDrop.x, xiaDrop.y, xiaDrop.r, 0, Math.PI * 2);
      xiaCtx.fill();
    }
  }

  function xiaUpdateDrops() {
    for (var xiaI = 0; xiaI < xiaWaves.drops.length; xiaI += 1) {
      var xiaDrop = xiaWaves.drops[xiaI];
      xiaDrop.x += xiaDrop.vx;
      xiaDrop.y += xiaDrop.vy;
      if (xiaDrop.y < -6) {
        xiaDrop.y = xiaWaves.h + 4;
        xiaDrop.x = Math.random() * xiaWaves.w;
      }
      if (xiaDrop.x < -6) {
        xiaDrop.x = xiaWaves.w + 4;
      } else if (xiaDrop.x > xiaWaves.w + 6) {
        xiaDrop.x = -4;
      }
    }
  }

  function xiaWavesLoop() {
    xiaWaves.t += 0.016;
    xiaUpdateDrops();
    xiaDrawWaves();
    xiaWaves.raf = window.requestAnimationFrame(xiaWavesLoop);
  }

  function xiaStartWaves() {
    xiaResizeCanvas();
    if (!xiaCtx) {
      return;
    }
    if (xiaWaves.raf) {
      window.cancelAnimationFrame(xiaWaves.raf);
      xiaWaves.raf = null;
    }
    if (xiaReduceMotion) {
      xiaWaves.t = 1.6;
      xiaDrawWaves();
      return;
    }
    xiaWavesLoop();
  }

  xiaStartWaves();
  window.addEventListener('resize', xiaUI.xiaDebounce(xiaStartWaves, 200));
  xiaDoc.addEventListener('visibilitychange', function () {
    if (!xiaCtx || xiaReduceMotion) {
      return;
    }
    if (xiaDoc.hidden) {
      if (xiaWaves.raf) {
        window.cancelAnimationFrame(xiaWaves.raf);
        xiaWaves.raf = null;
      }
    } else if (!xiaWaves.raf) {
      xiaWavesLoop();
    }
  });

  /* ========================================================================
     02. 原生轮播：4 秒自动、触摸滑动、圆点指示
     ===================================================================== */
  var xiaCarousel = xiaById('xiaBannerCarousel');
  var xiaTrack = xiaById('xiaBannerTrack');
  var xiaDotsBox = xiaById('xiaBannerDots');
  var xiaSlideCount = xiaTrack ? xiaTrack.children.length : 0;
  var xiaSlideIndex = 0;
  var xiaSlideTimer = null;
  var xiaTouchStartX = 0;
  var xiaTouchStartY = 0;
  var xiaTouchActive = false;

  function xiaUpdateDots() {
    if (!xiaDotsBox) {
      return;
    }
    var xiaDots = xiaDotsBox.querySelectorAll('.xia-dot');
    Array.prototype.forEach.call(xiaDots, function (xiaDot, xiaIndex) {
      xiaDot.classList.toggle('xia-dot--active', xiaIndex === xiaSlideIndex);
      xiaDot.setAttribute('aria-current', xiaIndex === xiaSlideIndex ? 'true' : 'false');
    });
  }

  function xiaGoSlide(xiaIndex) {
    if (!xiaTrack || !xiaSlideCount) {
      return;
    }
    xiaSlideIndex = (xiaIndex + xiaSlideCount) % xiaSlideCount;
    xiaTrack.style.transform = 'translate3d(-' + xiaSlideIndex * 100 + '%, 0, 0)';
    xiaUpdateDots();
  }

  function xiaStopSlide() {
    if (xiaSlideTimer) {
      window.clearInterval(xiaSlideTimer);
      xiaSlideTimer = null;
    }
  }

  function xiaPlaySlide() {
    xiaStopSlide();
    if (xiaReduceMotion || xiaSlideCount < 2) {
      return;
    }
    xiaSlideTimer = window.setInterval(function () {
      xiaGoSlide(xiaSlideIndex + 1);
    }, 4000);
  }

  if (xiaDotsBox) {
    xiaDotsBox.addEventListener('click', function (xiaEvent) {
      var xiaBtn = xiaEvent.target.closest('.xia-dot');
      if (!xiaBtn) {
        return;
      }
      xiaGoSlide(Number(xiaBtn.getAttribute('data-index')) || 0);
      xiaPlaySlide();
    });
  }

  if (xiaCarousel && xiaSlideCount > 1) {
    xiaCarousel.addEventListener('touchstart', function (xiaEvent) {
      if (!xiaEvent.touches || !xiaEvent.touches.length) {
        return;
      }
      xiaTouchActive = true;
      xiaTouchStartX = xiaEvent.touches[0].clientX;
      xiaTouchStartY = xiaEvent.touches[0].clientY;
      xiaStopSlide();
    }, { passive: true });

    xiaCarousel.addEventListener('touchend', function (xiaEvent) {
      if (!xiaTouchActive || !xiaEvent.changedTouches || !xiaEvent.changedTouches.length) {
        return;
      }
      xiaTouchActive = false;
      var xiaDx = xiaEvent.changedTouches[0].clientX - xiaTouchStartX;
      var xiaDy = xiaEvent.changedTouches[0].clientY - xiaTouchStartY;
      if (Math.abs(xiaDx) > 40 && Math.abs(xiaDx) > Math.abs(xiaDy)) {
        xiaGoSlide(xiaSlideIndex + (xiaDx < 0 ? 1 : -1));
      }
      xiaPlaySlide();
    }, { passive: true });

    xiaCarousel.addEventListener('mouseenter', xiaStopSlide);
    xiaCarousel.addEventListener('mouseleave', xiaPlaySlide);
    xiaPlaySlide();

    xiaDoc.addEventListener('visibilitychange', function () {
      if (xiaDoc.hidden) {
        xiaStopSlide();
      } else {
        xiaPlaySlide();
      }
    });
  }

  /* ========================================================================
     03. 首页搜索入口
     ===================================================================== */
  var xiaSearchInput = xiaById('xiaHeroSearchInput');
  var xiaSearchBtn = xiaById('xiaHeroSearchBtn');

  function xiaGoSearch() {
    var xiaKeyword = xiaSearchInput ? xiaSearchInput.value.trim() : '';
    if (!xiaKeyword) {
      xiaUI.xiaToast('输入海岛、民宿或关键词试试');
      if (xiaSearchInput) {
        xiaSearchInput.focus();
      }
      return;
    }
    console.log('[xiaIndex] 跳转搜索：', xiaKeyword);
    window.location.href = './search.html?kw=' + encodeURIComponent(xiaKeyword);
  }

  if (xiaSearchBtn) {
    xiaSearchBtn.addEventListener('click', xiaGoSearch);
  }
  if (xiaSearchInput) {
    xiaSearchInput.addEventListener('keydown', function (xiaEvent) {
      if (xiaEvent.key === 'Enter') {
        xiaEvent.preventDefault();
        xiaGoSearch();
      }
    });
  }

  /* ========================================================================
     04. 品牌头像入口（登录后进个人中心）
     ===================================================================== */
  var xiaAvatarLink = xiaById('xiaHomeAvatar');
  var xiaAvatarImg = xiaById('xiaHomeAvatarImg');
  var xiaAuth = window.xiaAuth;
  var xiaUser = xiaAuth ? xiaAuth.xiaGetUser() : null;

  if (xiaAvatarLink) {
    xiaAvatarLink.href = xiaAuth && xiaAuth.xiaIsLogin() ? './profile.html' : './login.html';
  }
  if (xiaAvatarImg && xiaUser && xiaUser.avatar) {
    xiaAvatarImg.src = xiaUser.avatar;
    xiaAvatarImg.alt = (xiaUser.username || '用户') + ' 的头像';
  }

  /* ========================================================================
     05. 模板：民宿卡 / 海岛卡 / 榜单行
     ===================================================================== */
  function xiaHomestayCardHtml(xiaItem) {
    var xiaTags = (xiaItem.tags || []).slice(0, 2).map(function (xiaTag) {
      return '<span class="xia-mini-tag">' + xiaUI.xiaEscapeHtml(xiaTag) + '</span>';
    }).join('');

    return '' +
      '<a class="xia-hs-card" href="./detail.html?id=' + encodeURIComponent(xiaItem.id) + '">' +
        '<div class="xia-hs-cover">' +
          '<img src="' + xiaCover(xiaItem.cover) + '" alt="' + xiaUI.xiaEscapeHtml(xiaItem.name) + '" loading="lazy">' +
          '<div class="xia-hs-badge-row">' +
            '<span class="xia-badge">' + xiaUI.xiaEscapeHtml(xiaItem.islandName || '海岛民宿') + '</span>' +
            '<span class="xia-badge xia-badge--accent">' + xiaOneDecimal(xiaItem.bayesScore || xiaItem.rating) + ' 分</span>' +
          '</div>' +
        '</div>' +
        '<div class="xia-hs-body">' +
          '<h3 class="xia-hs-title">' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</h3>' +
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
            '<span class="xia-mini-tag xia-mini-tag--accent">评价 ' + xiaNum(xiaItem.reviewCount) + '</span>' +
          '</div>' +
        '</div>' +
      '</a>';
  }

  function xiaIslandCardHtml(xiaIsland) {
    return '' +
      '<a class="xia-island-card" href="./list.html?islandId=' + encodeURIComponent(xiaIsland.id) + '">' +
        '<img src="' + xiaCover(xiaIsland.cover, './images/photos/island/island-huaniao.jpg') +
          '" alt="' + xiaUI.xiaEscapeHtml(xiaIsland.name) + '" loading="lazy">' +
        '<span class="xia-island-count">' + xiaNum(xiaIsland.homestayCount) + ' 家民宿</span>' +
        '<span class="xia-island-name">' + xiaUI.xiaEscapeHtml(xiaIsland.name) + '</span>' +
        '<span class="xia-island-tip">' + xiaUI.xiaEscapeHtml(xiaIsland.season || '全年') +
          ' · ' + xiaNum(xiaIsland.spotCount) + ' 个玩乐点</span>' +
      '</a>';
  }

  function xiaRankRowHtml(xiaItem, xiaIndex) {
    var xiaNo = xiaIndex + 1 < 10 ? '0' + (xiaIndex + 1) : String(xiaIndex + 1);
    return '' +
      '<a class="xia-rank-item" href="./detail.html?id=' + encodeURIComponent(xiaItem.id) + '">' +
        '<span class="xia-rank-no' + (xiaIndex < 3 ? ' xia-rank-no--top' : '') + '">' + xiaNo + '</span>' +
        '<span class="xia-rank-thumb"><img src="' + xiaCover(xiaItem.cover) +
          '" alt="' + xiaUI.xiaEscapeHtml(xiaItem.name) + '" loading="lazy"></span>' +
        '<span class="xia-rank-info">' +
          '<span class="xia-rank-name">' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</span>' +
          '<span class="xia-rank-meta"><i class="xia-icon xia-icon-star"></i>' +
            xiaOneDecimal(xiaItem.rating) + ' 分 · ' + xiaNum(xiaItem.reviewCount) + ' 条评价</span>' +
        '</span>' +
        '<span class="xia-rank-score">' + xiaOneDecimal(xiaItem.bayesScore || xiaItem.rating) +
          '<em>综合评分</em></span>' +
      '</a>';
  }

  /* ========================================================================
     06. 海岛分类
     ===================================================================== */
  function xiaLoadIslands() {
    var xiaBox = xiaById('xiaIslandScroll');
    if (!xiaBox) {
      return;
    }
    xiaGet('/islands').then(function (xiaList) {
      console.log('[xiaIndex] 海岛列表渲染：', xiaList);
      if (!Array.isArray(xiaList) || !xiaList.length) {
        xiaBox.innerHTML = xiaUI.xiaEmpty('暂时没有可预订的海岛', '暂无海岛');
        return;
      }
      xiaBox.innerHTML = xiaList.map(xiaIslandCardHtml).join('');
    }).catch(function (xiaErr) {
      console.error('[xiaIndex] 海岛列表加载失败：', xiaErr);
      xiaBox.innerHTML = xiaUI.xiaEmpty('海岛数据加载失败，请确认后端与数据库已启动', '加载失败');
    });
  }

  /* ========================================================================
     07. 精选民宿 + 口碑榜单（同一次贝叶斯排序请求）
     ===================================================================== */
  function xiaLoadFeatured() {
    var xiaGrid = xiaById('xiaFeaturedGrid');
    var xiaRankBox = xiaById('xiaRankList');
    if (!xiaGrid || !xiaRankBox) {
      return;
    }
    xiaGrid.innerHTML = xiaUI.xiaSkeleton(4);
    xiaRankBox.innerHTML = xiaUI.xiaSkeleton(1);

    xiaGet('/homestays', { sort: 'bayes', page: 1, pageSize: 6 }).then(function (xiaData) {
      console.log('[xiaIndex] 精选民宿 / 榜单数据：', xiaData);
      var xiaList = (xiaData && xiaData.list) || [];
      if (!xiaList.length) {
        xiaGrid.innerHTML = xiaUI.xiaEmpty('暂时没有上架的民宿', '暂无民宿');
        xiaRankBox.innerHTML = '<p class="xia-hint">榜单暂时为空</p>';
        return;
      }
      xiaGrid.innerHTML = xiaList.map(xiaHomestayCardHtml).join('');
      xiaRankBox.innerHTML = xiaList.slice(0, 5).map(xiaRankRowHtml).join('');
    }).catch(function (xiaErr) {
      console.error('[xiaIndex] 精选民宿加载失败：', xiaErr);
      xiaGrid.innerHTML = xiaUI.xiaEmpty('民宿数据加载失败，请确认后端与数据库已启动', '加载失败');
      xiaRankBox.innerHTML = '<p class="xia-hint">榜单暂时不可用</p>';
    });
  }

  xiaLoadIslands();
  xiaLoadFeatured();
})();

﻿﻿﻿﻿﻿﻿﻿/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-14 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_index.js
 * 说明：首页逻辑：canvas 海浪粒子背景、原生轮播（4s 自动 + 手势 + 圆点）、
 *       双列瀑布流（海岛推广卡 + 民宿卡）、口碑榜单渲染、悬浮语音入口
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
    xiaWaves.h = xiaCanvas.clientHeight || 96;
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
    xiaDrawWaveLayer(xiaWaves.t * 0.9, 6, 62, 1.1, xiaWaves.h * 0.6, 0.14, '140, 224, 232');
    xiaDrawWaveLayer(xiaWaves.t, 8, 86, 0.8, xiaWaves.h * 0.73, 0.18, '255, 255, 255');
    xiaDrawWaveLayer(xiaWaves.t * 1.2, 5, 48, 1.5, xiaWaves.h * 0.86, 0.12, '255, 190, 150');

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
     04. 悬浮语音入口（按住有反馈，松手进入 AI 行程）
     ===================================================================== */
  var xiaVoiceBar = xiaById('xiaVoiceBar');
  if (xiaVoiceBar) {
    xiaVoiceBar.addEventListener('pointerdown', function () {
      xiaVoiceBar.classList.add('is-holding');
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (xiaEvt) {
      xiaVoiceBar.addEventListener(xiaEvt, function () {
        xiaVoiceBar.classList.remove('is-holding');
      });
    });
    xiaVoiceBar.addEventListener('click', function () {
      console.log('[xiaIndex] 通过语音入口进入 AI 行程');
      window.location.href = './ai-trip.html';
    });
  }

  /* ========================================================================
     05. 瀑布流卡片模板（海岛推广卡 / 民宿卡）
     ===================================================================== */
  var xiaAspectList = ['4 / 3', '3 / 4', '1 / 1', '4 / 5'];
  var xiaAspectFactor = { '4 / 3': 0.75, '3 / 4': 1.333, '1 / 1': 1, '4 / 5': 1.25 };

  function xiaRatingWord(xiaScore) {
    if (xiaScore >= 4.8) {
      return '超棒';
    }
    if (xiaScore >= 4.5) {
      return '很好';
    }
    if (xiaScore >= 4.0) {
      return '不错';
    }
    return '还行';
  }

  function xiaFeedHomestayHtml(xiaItem, xiaIndex) {
    var xiaAspect = xiaAspectList[xiaIndex % xiaAspectList.length];
    var xiaTags = xiaItem.tags || [];
    var xiaQuote = xiaTags.length ? '“' + xiaTags.slice(0, 2).join(' · ') + '”' : '“推窗见海，走几步就到沙滩”';
    var xiaScore = xiaOneDecimal(xiaItem.bayesScore || xiaItem.rating);
    var xiaHtml = '' +
      '<a class="xia-feed-card" href="./detail.html?id=' + encodeURIComponent(xiaItem.id) + '">' +
        '<div class="xia-feed-media" style="aspect-ratio: ' + xiaAspect + ';">' +
          '<img src="' + xiaCover(xiaItem.cover) + '" alt="' + xiaUI.xiaEscapeHtml(xiaItem.name) + '" loading="lazy">' +
          '<span class="xia-feed-loc">民宿 · ' + xiaUI.xiaEscapeHtml(xiaItem.islandName || '海岛') + '</span>' +
        '</div>' +
        '<div class="xia-feed-body">' +
          '<h3 class="xia-feed-title">' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</h3>' +
          '<div class="xia-feed-score"><b>' + xiaScore + '</b>分/好<em>' +
            xiaNum(xiaItem.reviewCount) + ' 点评</em></div>' +
          '<p class="xia-feed-quote">' + xiaUI.xiaEscapeHtml(xiaQuote) + '</p>' +
          '<div class="xia-feed-foot">' +
            '<span class="xia-feed-price"><em>¥</em>' + xiaNum(xiaItem.price) + '<small>起</small></span>' +
            '<span class="xia-feed-badge">可住 ' + Math.max(1, xiaNum(xiaItem.maxGuests)) + ' 人</span>' +
          '</div>' +
        '</div>' +
      '</a>';
    return { html: xiaHtml, h: 160 * xiaAspectFactor[xiaAspect] + 108 };
  }

  function xiaFeedIslandHtml(xiaIsland, xiaIndex, xiaMinPrice) {
    var xiaAspect = xiaIndex % 2 ? '1 / 1' : '4 / 5';
    var xiaTags = xiaIsland.tags || [];
    var xiaHtml = '' +
      '<a class="xia-feed-card" href="./list.html?islandId=' + encodeURIComponent(xiaIsland.id) + '">' +
        '<div class="xia-feed-media xia-feed-media--promo" style="aspect-ratio: ' + xiaAspect + ';">' +
          '<img src="' + xiaCover(xiaIsland.cover, './images/photos/island/island-huaniao.jpg') +
            '" alt="' + xiaUI.xiaEscapeHtml(xiaIsland.name) + '" loading="lazy">' +
          '<div class="xia-feed-promo"><b>' + xiaUI.xiaEscapeHtml(xiaIsland.name) + '</b><span>' +
            xiaUI.xiaEscapeHtml(xiaTags.slice(0, 2).join(' · ')) + '</span></div>' +
          '<span class="xia-feed-loc">海岛 · ' + xiaUI.xiaEscapeHtml(xiaIsland.season || '全年') + '</span>' +
        '</div>' +
        '<div class="xia-feed-body">' +
          '<h3 class="xia-feed-title">' + xiaUI.xiaEscapeHtml(xiaIsland.name) +
            ' <span class="xia-feed-tag">' + xiaUI.xiaEscapeHtml(xiaIsland.season || '全年') + '最佳</span></h3>' +
          '<div class="xia-feed-score"><b>' + xiaNum(xiaIsland.homestayCount) + '</b>家民宿<em>· ' +
            xiaNum(xiaIsland.spotCount) + ' 个玩乐点</em></div>' +
          '<p class="xia-feed-quote">“' + xiaUI.xiaEscapeHtml(xiaIsland.summary || '') + '”</p>' +
          '<div class="xia-feed-foot">' +
            (xiaMinPrice ?
              '<span class="xia-feed-price"><em>¥</em>' + xiaNum(xiaMinPrice) + '<small>起</small></span>' :
              '<span class="xia-feed-price" style="font-size:12px;">查看民宿<small>›</small></span>') +
            '<span class="xia-feed-rank">海岛人气榜 No.' + (xiaIndex + 1) + '</span>' +
          '</div>' +
        '</div>' +
      '</a>';
    return { html: xiaHtml, h: 160 * xiaAspectFactor[xiaAspect] + 112 };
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
     06. 瀑布流渲染：把卡片分配到两列，较短的一列优先
     ===================================================================== */
  function xiaRenderFeedGroup(xiaSectionId, xiaCards) {
    var xiaBox = xiaById(xiaSectionId);
    if (!xiaBox) {
      return;
    }
    if (!xiaCards.length) {
      xiaBox.style.display = 'none';
      return;
    }

    var xiaCols = xiaBox.querySelectorAll('.xia-feed-col');
    var xiaColA;
    var xiaColB;
    if (xiaCols.length === 2) {
      xiaColA = xiaCols[0];
      xiaColB = xiaCols[1];
      xiaColA.innerHTML = '';
      xiaColB.innerHTML = '';
    } else {
      xiaBox.innerHTML = '<div class="xia-feed-col"></div><div class="xia-feed-col"></div>';
      xiaColA = xiaBox.children[0];
      xiaColB = xiaBox.children[1];
    }

    var xiaHeights = [0, 0];
    xiaCards.forEach(function (xiaCard) {
      var xiaTarget = xiaHeights[0] <= xiaHeights[1] ? xiaColA : xiaColB;
      var xiaIdx = xiaTarget === xiaColA ? 0 : 1;
      xiaTarget.insertAdjacentHTML('beforeend', xiaCard.html);
      xiaHeights[xiaIdx] += xiaCard.h;
    });
  }

  /* ========================================================================
     07. 数据加载：海岛 + 民宿（贝叶斯排序），拼装瀑布流与榜单
     ===================================================================== */
  function xiaLoadHome() {
    var xiaRankBox = xiaById('xiaRankList');
    var xiaFeedA = xiaById('xiaFeedA');

    Promise.all([
      xiaGet('/islands'),
      xiaGet('/homestays', { sort: 'bayes', page: 1, pageSize: 18 })
    ]).then(function (xiaRes) {
      var xiaIslands = Array.isArray(xiaRes[0]) ? xiaRes[0] : [];
      var xiaHomestays = (xiaRes[1] && xiaRes[1].list) || [];
      console.log('[xiaIndex] 海岛数据：', xiaIslands);
      console.log('[xiaIndex] 民宿数据：', xiaHomestays);

      if (!xiaIslands.length && !xiaHomestays.length) {
        if (xiaFeedA) {
          xiaFeedA.innerHTML = xiaUI.xiaEmpty('暂无民宿数据，请确认后端与数据库已启动', '暂无内容');
        }
        if (xiaRankBox) {
          xiaRankBox.innerHTML = '<p class="xia-hint">榜单暂时为空</p>';
        }
        return;
      }

      var xiaIslandMinPrice = {};
      xiaHomestays.forEach(function (xiaHs) {
        var xiaKey = xiaHs.islandId;
        var xiaPrice = xiaNum(xiaHs.price);
        if (!xiaPrice) {
          return;
        }
        if (!xiaIslandMinPrice[xiaKey] || xiaPrice < xiaIslandMinPrice[xiaKey]) {
          xiaIslandMinPrice[xiaKey] = xiaPrice;
        }
      });

      var xiaCards = [];
      var xiaMaxLen = Math.max(xiaIslands.length, xiaHomestays.length);
      for (var xiaI = 0; xiaI < xiaMaxLen; xiaI += 1) {
        if (xiaIslands[xiaI]) {
          xiaCards.push(xiaFeedIslandHtml(xiaIslands[xiaI], xiaI, xiaIslandMinPrice[xiaIslands[xiaI].id]));
        }
        if (xiaHomestays[xiaI * 2]) {
          xiaCards.push(xiaFeedHomestayHtml(xiaHomestays[xiaI * 2], xiaI * 2));
        }
        if (xiaHomestays[xiaI * 2 + 1]) {
          xiaCards.push(xiaFeedHomestayHtml(xiaHomestays[xiaI * 2 + 1], xiaI * 2 + 1));
        }
      }

      var xiaGroupA = xiaCards.slice(0, 6);
      var xiaGroupB = xiaCards.slice(6, 14);
      var xiaGroupC = xiaCards.slice(14);

      xiaRenderFeedGroup('xiaFeedA', xiaGroupA);
      xiaRenderFeedGroup('xiaFeedB', xiaGroupB);
      xiaRenderFeedGroup('xiaFeedC', xiaGroupC);

      if (xiaRankBox) {
        xiaRankBox.innerHTML = xiaHomestays.slice(0, 5).map(xiaRankRowHtml).join('') ||
          '<p class="xia-hint">榜单暂时为空</p>';
      }
    }).catch(function (xiaErr) {
      console.error('[xiaIndex] 首页数据加载失败：', xiaErr);
      if (xiaFeedA) {
        xiaFeedA.innerHTML = xiaUI.xiaEmpty('数据加载失败，请确认后端与数据库已启动', '加载失败');
      }
      if (xiaRankBox) {
        xiaRankBox.innerHTML = '<p class="xia-hint">榜单暂时不可用</p>';
      }
      ['xiaFeedB', 'xiaFeedC'].forEach(function (xiaId) {
        var xiaBox = xiaById(xiaId);
        if (xiaBox) {
          xiaBox.style.display = 'none';
        }
      });
    });
  }

  xiaLoadHome();
})();

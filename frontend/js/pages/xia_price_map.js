/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-14 | 大模型：DeepSeek-V4.1-Flash
 *
 * 同岛价格定位图：拉取 /api/price-map，用 SVG 绘制「人均每晚 × 口碑评分」散点与价格分位带，
 * 点击圆点显示该民宿在同岛的位置与性价比差值，支持折叠并记忆状态。
 */
(function () {
  'use strict';

  var xiaPmRoot = document.getElementById('xiaPriceMap');
  if (!xiaPmRoot) {
    return;
  }

  var xiaPmEl = {
    head: document.getElementById('xiaPmToggle'),
    body: document.getElementById('xiaPmBody'),
    stats: document.getElementById('xiaPmStats'),
    chart: document.getElementById('xiaPmChart'),
    info: document.getElementById('xiaPmInfo')
  };

  var XIA_PM_OPEN_KEY = 'xia_pm_open';
  var xiaPmState = {
    islandId: Number(new URLSearchParams(window.location.search).get('islandId') || 0),
    data: null,
    selectedId: 0
  };

  /** 折叠状态 */
  function xiaPmApplyOpen(xiaOpen) {
    xiaPmEl.body.hidden = !xiaOpen;
    xiaPmEl.head.textContent = xiaOpen ? '收起' : '展开';
    xiaPmEl.head.setAttribute('aria-expanded', xiaOpen ? 'true' : 'false');
    try {
      window.localStorage.setItem(XIA_PM_OPEN_KEY, xiaOpen ? '1' : '0');
    } catch (xiaErr) {
      console.error('[xiaPm] 折叠状态写入失败', xiaErr);
    }
  }

  /** 数值格式化 */
  function xiaPmMoney(xiaValue) {
    return '¥' + Math.round(Number(xiaValue) || 0);
  }

  /** 统计胶囊 */
  function xiaPmRenderStats(xiaStats) {
    if (!xiaStats) {
      xiaPmEl.stats.innerHTML = '';
      return;
    }
    var xiaItems = [
      { xiaLabel: '可比民宿', xiaValue: xiaStats.count + ' 家' },
      { xiaLabel: '人均中位', xiaValue: xiaPmMoney(xiaStats.p50) },
      { xiaLabel: '人均均价', xiaValue: xiaPmMoney(xiaStats.avgPerPerson) },
      { xiaLabel: '4.8 分以上', xiaValue: xiaStats.highRatingCount + ' 家' }
    ];
    xiaPmEl.stats.innerHTML = xiaItems.map(function (xiaItem) {
      return '<div class="xia-pm-stat">' +
        '<span class="xia-pm-stat-label">' + xiaUI.xiaEscapeHtml(xiaItem.xiaLabel) + '</span>' +
        '<span class="xia-pm-stat-value">' + xiaUI.xiaEscapeHtml(xiaItem.xiaValue) + '</span>' +
      '</div>';
    }).join('');
  }

  /** 散点图 */
  function xiaPmRenderChart(xiaData) {
    var xiaPoints = xiaData.points || [];
    var xiaStats = xiaData.stats;
    if (!xiaPoints.length || !xiaStats) {
      xiaPmEl.chart.innerHTML = '<p class="xia-pm-empty">暂无足够数据绘制价格定位</p>';
      return;
    }

    var xiaW = 320;
    var xiaH = 176;
    var xiaLeft = 32;
    var xiaRight = 306;
    var xiaTop = 18;
    var xiaBottom = 136;

    var xiaPrices = xiaPoints.map(function (xiaPoint) {
      return xiaPoint.pricePerPerson;
    });
    var xiaPriceMin = Math.min.apply(null, xiaPrices);
    var xiaPriceMax = Math.max.apply(null, xiaPrices);
    var xiaXMin = Math.max(0, Math.floor(xiaPriceMin * 0.85 / 10) * 10);
    var xiaXMax = Math.ceil(xiaPriceMax * 1.05 / 10) * 10;
    if (xiaXMax - xiaXMin < 20) {
      xiaXMax = xiaXMin + 20;
    }
    var xiaYMin = 4.0;
    var xiaYMax = 5.0;

    function xiaScaleX(xiaValue) {
      return xiaLeft + (xiaValue - xiaXMin) / (xiaXMax - xiaXMin) * (xiaRight - xiaLeft);
    }

    function xiaScaleY(xiaValue) {
      var xiaClamped = Math.min(xiaYMax, Math.max(xiaYMin, xiaValue));
      return xiaBottom - (xiaClamped - xiaYMin) / (xiaYMax - xiaYMin) * (xiaBottom - xiaTop);
    }

    var xiaMidX = xiaScaleX(xiaStats.p50);
    var xiaMidY = xiaScaleY(4.6);
    var xiaGrid = '';
    for (var xiaIndex = 0; xiaIndex <= 3; xiaIndex++) {
      var xiaTickValue = xiaYMin + xiaIndex * 0.25;
      var xiaTickY = xiaScaleY(xiaTickValue);
      xiaGrid += '<line x1="' + xiaLeft + '" y1="' + xiaTickY.toFixed(1) + '" x2="' + xiaRight + '" y2="' + xiaTickY.toFixed(1) + '" stroke="#eef2f6" stroke-width="1"></line>' +
        '<text x="' + (xiaLeft - 6) + '" y="' + (xiaTickY + 3).toFixed(1) + '" text-anchor="end" class="xia-pm-axis">' + xiaTickValue.toFixed(1) + '</text>';
    }

    var xiaDots = xiaPoints.map(function (xiaPoint) {
      var xiaCx = xiaScaleX(xiaPoint.pricePerPerson).toFixed(1);
      var xiaCy = xiaScaleY(xiaPoint.rating).toFixed(1);
      var xiaActive = xiaPoint.id === xiaPmState.selectedId;
      var xiaRadius = xiaActive ? 6 : 4;
      var xiaFill = xiaActive ? '#fb7185' : (xiaPoint.rating >= 4.8 ? '#0d9488' : '#0e7490');
      return '<circle class="xia-pm-dot" cx="' + xiaCx + '" cy="' + xiaCy + '" r="' + xiaRadius +
        '" fill="' + xiaFill + '" fill-opacity="' + (xiaActive ? '1' : '0.78') + '" stroke="#fff" stroke-width="1.6"' +
        ' data-id="' + xiaPoint.id + '"><title>' + xiaUI.xiaEscapeHtml(xiaPoint.name) + ' · ' + xiaPmMoney(xiaPoint.pricePerPerson) + '/人 · ' + xiaPoint.rating.toFixed(1) + ' 分</title></circle>';
    }).join('');

    var xiaPriceLabels = [xiaXMin, xiaStats.p50, xiaXMax];
    var xiaAxisLabels = xiaPriceLabels.map(function (xiaLabel, xiaIdx) {
      var xiaX = xiaScaleX(xiaLabel);
      var xiaAnchor = xiaIdx === 0 ? 'start' : (xiaIdx === xiaPriceLabels.length - 1 ? 'end' : 'middle');
      return '<text x="' + xiaX.toFixed(1) + '" y="' + (xiaBottom + 16) + '" text-anchor="' + xiaAnchor + '" class="xia-pm-axis">' + Math.round(xiaLabel) + '</text>';
    }).join('');

    xiaPmEl.chart.innerHTML =
      '<svg viewBox="0 0 ' + xiaW + ' ' + xiaH + '" role="img" aria-label="同岛人均价格与评分散点图">' +
        '<defs>' +
          '<linearGradient id="xiaPmDeal" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="rgba(13,148,136,0.16)"></stop>' +
            '<stop offset="100%" stop-color="rgba(13,148,136,0.02)"></stop>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect x="' + xiaLeft + '" y="' + xiaTop + '" width="' + (xiaMidX - xiaLeft).toFixed(1) + '" height="' + (xiaBottom - xiaTop) +
          '" fill="url(#xiaPmDeal)" rx="6"></rect>' +
        '<rect x="' + xiaLeft + '" y="' + xiaTop + '" width="' + (xiaRight - xiaLeft) + '" height="' + (xiaBottom - xiaTop) +
          '" fill="none" stroke="#e2e8f0" stroke-width="1" rx="6"></rect>' +
        xiaGrid +
        '<line x1="' + xiaMidX.toFixed(1) + '" y1="' + xiaTop + '" x2="' + xiaMidX.toFixed(1) + '" y2="' + xiaBottom +
          '" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="4 4"></line>' +
        '<line x1="' + xiaLeft + '" y1="' + xiaMidY.toFixed(1) + '" x2="' + xiaRight + '" y2="' + xiaMidY.toFixed(1) +
          '" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="4 4"></line>' +
        '<text x="' + (xiaLeft + 6) + '" y="' + (xiaTop + 12) + '" class="xia-pm-quadrant">划算区</text>' +
        '<text x="' + (xiaRight - 6) + '" y="' + (xiaTop + 12) + '" text-anchor="end" class="xia-pm-quadrant">高分高价</text>' +
        xiaDots +
        xiaAxisLabels +
        '<text x="' + xiaRight + '" y="' + (xiaBottom + 30) + '" text-anchor="end" class="xia-pm-axis-weak">人均每晚（元）</text>' +
      '</svg>' +
      '<p class="xia-pm-legend"><span class="xia-pm-legend-dot"></span>圆点=一家民宿，点一下看它在同岛的位次</p>';
  }

  /** 点击圆点的信息条 */
  function xiaPmShowInfo(xiaId) {
    var xiaData = xiaPmState.data;
    if (!xiaData || !xiaData.points) {
      return;
    }
    var xiaPoint = xiaData.points.filter(function (xiaItem) {
      return xiaItem.id === xiaId;
    })[0];
    if (!xiaPoint) {
      return;
    }
    var xiaDiff = Math.round((xiaPoint.pricePerPerson - xiaData.stats.p50) / xiaData.stats.p50 * 100);
    var xiaDiffText = xiaDiff === 0
      ? '与同岛中位价持平'
      : (xiaDiff > 0 ? '比同岛中位价高 ' + xiaDiff + '%' : '比同岛中位价低 ' + Math.abs(xiaDiff) + '%');
    var xiaScoreText = xiaPoint.rating >= 4.8 ? '高于 80% 的民宿' : (xiaPoint.rating >= 4.6 ? '处于中上水平' : '口碑一般');
    xiaPmEl.info.innerHTML =
      '<span class="xia-pm-info-name">' + xiaUI.xiaEscapeHtml(xiaPoint.name) + '</span>' +
      '<span class="xia-pm-info-meta">' + xiaPmMoney(xiaPoint.pricePerPerson) + '/人 · ' + xiaPoint.rating.toFixed(1) + ' 分 · ' +
        xiaUI.xiaEscapeHtml(xiaDiffText) + ' · ' + xiaUI.xiaEscapeHtml(xiaScoreText) + '</span>' +
      '<a class="xia-pm-info-link" href="./detail.html?id=' + xiaPoint.id + '">查看详情</a>';

    xiaPmState.selectedId = xiaId;
    xiaPmRenderChart(xiaData);
  }

  /** 加载数据 */
  function xiaPmLoad() {
    xiaGet('/price-map', xiaPmState.islandId ? { islandId: xiaPmState.islandId } : {})
      .then(function (xiaData) {
        console.log('[xiaPm] /api/price-map 返回', xiaData);
        xiaPmState.data = xiaData;
        xiaPmRenderStats(xiaData.stats);
        xiaPmRenderChart(xiaData);
        if (xiaData.island && xiaData.points.length) {
          var xiaTitle = xiaPmRoot.querySelector('.xia-pm-sub');
          if (xiaTitle) {
            xiaTitle.textContent = xiaData.island.name + ' · 横轴人均每晚 · 纵轴口碑评分';
          }
        }
      })
      .catch(function (xiaErr) {
        console.error('[xiaPm] 价格定位数据加载失败', xiaErr);
        xiaPmEl.chart.innerHTML = '<p class="xia-pm-empty">价格定位数据加载失败</p>';
      });
  }

  /** 初始化 */
  function xiaPmInit() {
    var xiaOpen = '1';
    try {
      xiaOpen = window.localStorage.getItem(XIA_PM_OPEN_KEY) || '1';
    } catch (xiaErr) {
      console.error('[xiaPm] 折叠状态读取失败', xiaErr);
    }
    xiaPmApplyOpen(xiaOpen !== '0');

    xiaPmEl.head.addEventListener('click', function () {
      xiaPmApplyOpen(xiaPmEl.body.hidden);
    });

    xiaPmEl.chart.addEventListener('click', function (xiaEvt) {
      var xiaDot = xiaEvt.target.closest('.xia-pm-dot');
      if (!xiaDot) {
        return;
      }
      xiaPmShowInfo(Number(xiaDot.getAttribute('data-id')));
    });

    xiaPmLoad();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', xiaPmInit);
  } else {
    xiaPmInit();
  }
})();

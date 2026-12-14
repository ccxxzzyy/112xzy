/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-14 | 大模型：DeepSeek-V4.1-Flash
 *
 * 观景时刻：按海岛坐标与日期请求 /api/sunlight，用 SVG 绘制太阳轨迹，
 * 展示日出、日落、黄金时刻与倒计时，选择结果写入 localStorage。
 */
(function () {
  'use strict';

  var xiaSunRoot = document.getElementById('xiaSunCard');
  if (!xiaSunRoot) {
    return;
  }

  var xiaSunState = {
    xiaIslands: [],
    xiaIslandId: 0,
    xiaDayOffset: 0,
    xiaPlan: null,
    xiaTimer: null,
    xiaLoading: false
  };

  var xiaSunBox = {
    xiaDate: document.getElementById('xiaSunDate'),
    xiaIslands: document.getElementById('xiaSunIslands'),
    xiaDays: document.getElementById('xiaSunDays'),
    xiaArc: document.getElementById('xiaSunArc'),
    xiaStats: document.getElementById('xiaSunStats'),
    xiaTip: document.getElementById('xiaSunTip')
  };

  var XIA_SUN_ISLAND_KEY = 'xia_sun_island';
  var XIA_SUN_OFFSET_KEY = 'xia_sun_offset';

  /** 东八区日期文本，offset 为相对今天的天数 */
  function xiaSunDateText(xiaOffset) {
    var xiaNow = new Date(Date.now() + 8 * 3600000 + xiaOffset * 86400000);
    return xiaNow.getUTCFullYear() + '-' + String(xiaNow.getUTCMonth() + 1).padStart(2, '0') + '-' + String(xiaNow.getUTCDate()).padStart(2, '0');
  }

  /** 日期短标签：今天 / 明天 / 后天 + 月日 */
  function xiaSunDayLabel(xiaOffset) {
    var xiaNames = ['今天', '明天', '后天'];
    var xiaDate = xiaSunDateText(xiaOffset);
    var xiaParts = xiaDate.split('-');
    return {
      xiaName: xiaNames[xiaOffset] || '第 ' + (xiaOffset + 1) + ' 天',
      xiaShort: Number(xiaParts[1]) + '/' + Number(xiaParts[2])
    };
  }

  /** 读取本地存储 */
  function xiaSunReadStore() {
    try {
      var xiaIsland = Number(window.localStorage.getItem(XIA_SUN_ISLAND_KEY) || 0);
      var xiaOffset = Number(window.localStorage.getItem(XIA_SUN_OFFSET_KEY) || 0);
      xiaSunState.xiaIslandId = xiaIsland > 0 ? xiaIsland : 0;
      xiaSunState.xiaDayOffset = xiaOffset >= 0 && xiaOffset <= 2 ? xiaOffset : 0;
    } catch (xiaErr) {
      console.error('[xiaSun] 读取本地存储失败', xiaErr);
    }
  }

  function xiaSunSaveStore() {
    try {
      window.localStorage.setItem(XIA_SUN_ISLAND_KEY, String(xiaSunState.xiaIslandId));
      window.localStorage.setItem(XIA_SUN_OFFSET_KEY, String(xiaSunState.xiaDayOffset));
    } catch (xiaErr) {
      console.error('[xiaSun] 写入本地存储失败', xiaErr);
    }
  }

  /** 二次贝塞尔取点，用于把太阳放到弧线上 */
  function xiaSunArcPoint(xiaT) {
    var xiaP0 = { x: 12, y: 112 };
    var xiaP1 = { x: 160, y: -34 };
    var xiaP2 = { x: 308, y: 112 };
    var xiaMt = 1 - xiaT;
    return {
      x: xiaMt * xiaMt * xiaP0.x + 2 * xiaMt * xiaT * xiaP1.x + xiaT * xiaT * xiaP2.x,
      y: xiaMt * xiaMt * xiaP0.y + 2 * xiaMt * xiaT * xiaP1.y + xiaT * xiaT * xiaP2.y
    };
  }

  /** 渲染太阳轨迹 SVG */
  function xiaSunRenderArc(xiaPlan) {
    var xiaT = xiaPlan.xiaAvailable ? xiaPlan.xiaProgress : 0;
    var xiaDot = xiaSunArcPoint(xiaT);
    var xiaNoon = xiaSunArcPoint(0.5);
    var xiaGlow = xiaPlan.xiaState === 'day'
      ? '<circle class="xia-sun-glow" cx="' + xiaDot.x.toFixed(1) + '" cy="' + xiaDot.y.toFixed(1) + '" r="14"></circle>'
      : '';
    var xiaDotColor = xiaPlan.xiaState === 'day' ? '#f59e0b' : '#94a3b8';

    xiaSunBox.xiaArc.innerHTML =
      '<svg viewBox="0 0 320 132" role="img" aria-label="太阳轨迹">' +
        '<defs>' +
          '<linearGradient id="xiaSunLine" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0%" stop-color="#fbbf24"></stop>' +
            '<stop offset="50%" stop-color="#f59e0b"></stop>' +
            '<stop offset="100%" stop-color="#fb7185"></stop>' +
          '</linearGradient>' +
          '<linearGradient id="xiaSunFill" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="rgba(251,191,36,0.22)"></stop>' +
            '<stop offset="100%" stop-color="rgba(251,191,36,0)"></stop>' +
          '</linearGradient>' +
        '</defs>' +
        '<path d="M12 112 Q160 -34 308 112 L308 112 L12 112 Z" fill="url(#xiaSunFill)"></path>' +
        '<path d="M12 112 Q160 -34 308 112" fill="none" stroke="url(#xiaSunLine)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="240" stroke-dashoffset="' + (240 - 240 * Math.max(0.12, xiaT)).toFixed(1) + '"></path>' +
        '<line x1="6" y1="112" x2="314" y2="112" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3 4"></line>' +
        '<circle cx="' + xiaNoon.x.toFixed(1) + '" cy="' + xiaNoon.y.toFixed(1) + '" r="2.5" fill="#fcd34d"></circle>' +
        '<circle cx="12" cy="112" r="3" fill="#fbbf24"></circle>' +
        '<circle cx="308" cy="112" r="3" fill="#fb7185"></circle>' +
        xiaGlow +
        '<circle cx="' + xiaDot.x.toFixed(1) + '" cy="' + xiaDot.y.toFixed(1) + '" r="6" fill="' + xiaDotColor + '" stroke="#fff" stroke-width="2"></circle>' +
        '<text x="12" y="126" text-anchor="start" class="xia-sun-arc-label">' + (xiaPlan.xiaSunrise || '--:--') + ' 日出</text>' +
        '<text x="308" y="126" text-anchor="end" class="xia-sun-arc-label">' + (xiaPlan.xiaSunset || '--:--') + ' 日落</text>' +
      '</svg>';
  }

  /** 渲染四项数据 */
  function xiaSunRenderStats(xiaPlan) {
    var xiaCells = [
      { xiaLabel: '日出', xiaValue: xiaPlan.xiaSunrise, xiaUnit: '' },
      { xiaLabel: '日落', xiaValue: xiaPlan.xiaSunset, xiaUnit: '' },
      { xiaLabel: '日照', xiaValue: xiaPlan.xiaDayLength, xiaUnit: '' },
      { xiaLabel: '正午高度', xiaValue: String(xiaPlan.xiaNoonAltitude), xiaUnit: '°' }
    ];
    xiaSunBox.xiaStats.innerHTML = xiaCells.map(function (xiaCell) {
      return '<div class="xia-sun-stat">' +
        '<div class="xia-sun-stat-label">' + xiaUI.xiaEscapeHtml(xiaCell.xiaLabel) + '</div>' +
        '<div class="xia-sun-stat-value">' + xiaUI.xiaEscapeHtml(xiaCell.xiaValue || '--') +
        (xiaCell.xiaUnit ? '<small>' + xiaCell.xiaUnit + '</small>' : '') + '</div>' +
      '</div>';
    }).join('');
  }

  /** 倒计时与黄金时刻提示 */
  function xiaSunRenderTip(xiaPlan) {
    if (!xiaPlan.xiaAvailable) {
      xiaSunBox.xiaTip.innerHTML = '<b>提示：</b>' + xiaUI.xiaEscapeHtml(xiaPlan.xiaReason || '暂无观景数据');
      return;
    }
    var xiaTargetText = xiaPlan.xiaCountdown.xiaTarget === 'sunset' ? '日落' : '日出';
    var xiaHead = '距' + xiaTargetText + '还有 <b>' + xiaUI.xiaEscapeHtml(xiaPlan.xiaCountdown.xiaText) + '</b>';
    var xiaGolden = '傍晚黄金时刻 ' + xiaPlan.xiaGoldenEvening.xiaStart + '–' + xiaPlan.xiaGoldenEvening.xiaEnd +
      '，蓝调 ' + xiaPlan.xiaBlueEvening.xiaStart + '–' + xiaPlan.xiaBlueEvening.xiaEnd;
    var xiaAdvice = xiaPlan.xiaCountdown.xiaTarget === 'sunset'
      ? '建议提前 40 分钟抵达西侧观景点。'
      : '建议日出前 40 分钟抵达东侧观景点。';
    xiaSunBox.xiaTip.innerHTML = xiaHead + ' · ' + xiaUI.xiaEscapeHtml(xiaGolden) + '<br>' + xiaUI.xiaEscapeHtml(xiaAdvice);
  }

  /** 渲染海岛与日期选择 */
  function xiaSunRenderChips() {
    xiaSunBox.xiaIslands.innerHTML = xiaSunState.xiaIslands.map(function (xiaIsland) {
      var xiaActive = xiaIsland.id === xiaSunState.xiaIslandId ? ' xia-sun-chip--active' : '';
      return '<button class="xia-sun-chip' + xiaActive + '" type="button" data-island="' + xiaIsland.id + '">' +
        xiaUI.xiaEscapeHtml(xiaIsland.name) + '</button>';
    }).join('');

    var xiaDays = [0, 1, 2].map(function (xiaOffset) {
      var xiaLabel = xiaSunDayLabel(xiaOffset);
      var xiaActive = xiaOffset === xiaSunState.xiaDayOffset ? ' xia-sun-chip--active' : '';
      return '<button class="xia-sun-chip' + xiaActive + '" type="button" data-offset="' + xiaOffset + '">' +
        xiaLabel.xiaName + '<span class="xia-sun-chip-date">' + xiaLabel.xiaShort + '</span></button>';
    }).join('');
    xiaSunBox.xiaDays.innerHTML = xiaDays;
  }

  /** 请求并渲染 */
  function xiaSunLoad() {
    if (!xiaSunState.xiaIslandId || xiaSunState.xiaLoading) {
      return;
    }
    xiaSunState.xiaLoading = true;
    var xiaDate = xiaSunDateText(xiaSunState.xiaDayOffset);
    xiaSunBox.xiaDate.textContent = xiaDate.replace(/-/g, '/');

    xiaGet('/sunlight', { islandId: xiaSunState.xiaIslandId, date: xiaDate })
      .then(function (xiaData) {
        console.log('[xiaSun] /api/sunlight 返回', xiaData);
        xiaSunState.xiaPlan = xiaData;
        xiaSunRenderArc(xiaData);
        xiaSunRenderStats(xiaData);
        xiaSunRenderTip(xiaData);
      })
      .catch(function (xiaErr) {
        console.error('[xiaSun] 观景时刻加载失败', xiaErr);
        xiaSunBox.xiaTip.textContent = xiaErr.message || '观景时刻加载失败';
      })
      .then(function () {
        xiaSunState.xiaLoading = false;
      });
  }

  /** 事件绑定 */
  function xiaSunBind() {
    xiaSunBox.xiaIslands.addEventListener('click', function (xiaEvt) {
      var xiaBtn = xiaEvt.target.closest('[data-island]');
      if (!xiaBtn) {
        return;
      }
      xiaSunState.xiaIslandId = Number(xiaBtn.getAttribute('data-island'));
      xiaSunSaveStore();
      xiaSunRenderChips();
      xiaSunLoad();
    });

    xiaSunBox.xiaDays.addEventListener('click', function (xiaEvt) {
      var xiaBtn = xiaEvt.target.closest('[data-offset]');
      if (!xiaBtn) {
        return;
      }
      xiaSunState.xiaDayOffset = Number(xiaBtn.getAttribute('data-offset'));
      xiaSunSaveStore();
      xiaSunRenderChips();
      xiaSunLoad();
    });
  }

  /** 每分钟刷新倒计时 */
  function xiaSunStartTimer() {
    if (xiaSunState.xiaTimer) {
      window.clearInterval(xiaSunState.xiaTimer);
    }
    xiaSunState.xiaTimer = window.setInterval(function () {
      if (xiaSunState.xiaPlan) {
        xiaSunLoad();
      }
    }, 60000);
  }

  function xiaSunInit() {
    xiaSunReadStore();
    xiaSunBind();
    xiaSunStartTimer();
    xiaGet('/islands')
      .then(function (xiaList) {
        xiaSunState.xiaIslands = (xiaList || []).slice(0, 6);
        if (!xiaSunState.xiaIslands.length) {
          xiaSunBox.xiaTip.textContent = '暂无海岛数据';
          return;
        }
        var xiaExists = xiaSunState.xiaIslands.some(function (xiaIsland) {
          return xiaIsland.id === xiaSunState.xiaIslandId;
        });
        if (!xiaExists) {
          xiaSunState.xiaIslandId = xiaSunState.xiaIslands[0].id;
        }
        xiaSunRenderChips();
        xiaSunLoad();
      })
      .catch(function (xiaErr) {
        console.error('[xiaSun] 海岛列表加载失败', xiaErr);
        xiaSunBox.xiaTip.textContent = '海岛列表加载失败，请稍后重试';
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', xiaSunInit);
  } else {
    xiaSunInit();
  }
})();

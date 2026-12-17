/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-17 | 大模型：DeepSeek-V4.1-Flash
 *
 * 观景时刻：按海岛坐标与日期请求 /api/sunlight，用带天空氛围的 SVG 绘制太阳轨迹，
 * 展示日出、日落、黄金时刻、蓝调时段与倒计时，选择结果写入 localStorage。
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
    xiaSub: document.getElementById('xiaSunSub'),
    xiaIslands: document.getElementById('xiaSunIslands'),
    xiaDays: document.getElementById('xiaSunDays'),
    xiaArc: document.getElementById('xiaSunArc'),
    xiaCount: document.getElementById('xiaSunCount'),
    xiaStats: document.getElementById('xiaSunStats'),
    xiaLights: document.getElementById('xiaSunLights'),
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
    var xiaP0 = { x: 14, y: 116 };
    var xiaP1 = { x: 160, y: -30 };
    var xiaP2 = { x: 306, y: 116 };
    var xiaMt = 1 - xiaT;
    return {
      x: xiaMt * xiaMt * xiaP0.x + 2 * xiaMt * xiaT * xiaP1.x + xiaT * xiaT * xiaP2.x,
      y: xiaMt * xiaMt * xiaP0.y + 2 * xiaMt * xiaT * xiaP1.y + xiaT * xiaT * xiaP2.y
    };
  }

  /** 根据时段选择天空配色：day / dusk / night */
  function xiaSunTheme(xiaPlan) {
    var xiaState = xiaPlan.xiaAvailable ? xiaPlan.xiaState : 'day';
    if (xiaState === 'before-sunrise') {
      return { xiaMode: 'night', xiaColors: ['#64748b', '#818cf8', '#a78bfa'], xiaDot: '#c7d2fe', xiaDotR: 4 };
    }
    if (xiaState === 'after-sunset') {
      return { xiaMode: 'dusk', xiaColors: ['#fcd34d', '#fb7185', '#c084fc'], xiaDot: '#fda4af', xiaDotR: 5 };
    }
    return { xiaMode: 'day', xiaColors: ['#fbbf24', '#f59e0b', '#fb7185'], xiaDot: '#f59e0b', xiaDotR: 5.6 };
  }

  /** 夜间星点，位置固定以保证每次渲染一致 */
  function xiaSunStars() {
    var xiaPos = [[36, 34], [72, 20], [104, 46], [142, 26], [186, 38], [214, 18], [252, 44], [282, 28], [60, 62], [160, 58], [240, 64], [300, 52]];
    return xiaPos.map(function (xiaPoint, xiaIndex) {
      return '<circle class="xia-sun-star' + (xiaIndex % 3 === 0 ? ' xia-sun-star--dim' : '') +
        '" cx="' + xiaPoint[0] + '" cy="' + xiaPoint[1] + '" r="' + (xiaIndex % 4 === 0 ? 1.4 : 1) + '"></circle>';
    }).join('');
  }

  /** 渲染太阳轨迹 SVG */
  function xiaSunRenderArc(xiaPlan) {
    var xiaTheme = xiaSunTheme(xiaPlan);
    var xiaT = xiaPlan.xiaAvailable ? xiaPlan.xiaProgress : 0;
    var xiaDot = xiaSunArcPoint(xiaT);
    var xiaNoon = xiaSunArcPoint(0.5);
    var xiaDay = xiaTheme.xiaMode === 'day';
    var xiaGlow = '';
    var xiaMoon = '';
    var xiaNowTag = '';

    if (xiaDay && xiaPlan.xiaAvailable) {
      xiaGlow = '<circle class="xia-sun-glow" cx="' + xiaDot.x.toFixed(1) + '" cy="' + xiaDot.y.toFixed(1) + '" r="14"></circle>';
      if (xiaT > 0.06 && xiaT < 0.94) {
        xiaNowTag =
          '<g transform="translate(' + xiaDot.x.toFixed(1) + ',' + (xiaDot.y - 26).toFixed(1) + ')">' +
            '<rect x="-17" y="-9" width="34" height="17" rx="8.5" fill="rgba(255,255,255,0.92)"></rect>' +
            '<text x="0" y="3.2" text-anchor="middle" class="xia-sun-now-text">现在</text>' +
          '</g>';
      }
    }

    if (xiaTheme.xiaMode === 'night') {
      xiaMoon =
        '<circle cx="258" cy="44" r="10" fill="rgba(226,232,240,0.18)"></circle>' +
        '<circle cx="258" cy="44" r="5" fill="#e2e8f0"></circle>' +
        '<circle cx="260.5" cy="42.5" r="4.2" fill="rgba(148,163,184,0.35)"></circle>';
    }

    xiaSunBox.xiaArc.className = 'xia-sun-arc xia-sun-arc--' + xiaTheme.xiaMode;
    xiaSunBox.xiaArc.innerHTML =
      '<svg viewBox="0 0 320 152" role="img" aria-label="太阳轨迹">' +
        '<defs>' +
          '<linearGradient id="xiaSunLine" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0%" stop-color="' + xiaTheme.xiaColors[0] + '"></stop>' +
            '<stop offset="50%" stop-color="' + xiaTheme.xiaColors[1] + '"></stop>' +
            '<stop offset="100%" stop-color="' + xiaTheme.xiaColors[2] + '"></stop>' +
          '</linearGradient>' +
          '<linearGradient id="xiaSunFill" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="rgba(251,191,36,0.26)"></stop>' +
            '<stop offset="100%" stop-color="rgba(251,191,36,0)"></stop>' +
          '</linearGradient>' +
          '<radialGradient id="xiaSunCore" cx="35%" cy="30%" r="75%">' +
            '<stop offset="0%" stop-color="#fffbeb"></stop>' +
            '<stop offset="60%" stop-color="' + xiaTheme.xiaDot + '"></stop>' +
            '<stop offset="100%" stop-color="' + xiaTheme.xiaDot + '"></stop>' +
          '</radialGradient>' +
        '</defs>' +
        (xiaTheme.xiaMode === 'night' ? xiaSunStars() : '') +
        xiaMoon +
        '<path d="M14 116 Q160 -30 306 116 L306 116 L14 116 Z" fill="url(#xiaSunFill)"></path>' +
        '<path class="xia-sun-arc-track" d="M14 116 Q160 -30 306 116" fill="none" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 6"></path>' +
        '<path class="xia-sun-arc-progress" d="M14 116 Q160 -30 306 116" fill="none" stroke="url(#xiaSunLine)" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' + (100 - 100 * Math.max(0.04, xiaT)).toFixed(1) + '"></path>' +
        '<line class="xia-sun-horizon" x1="6" y1="116" x2="314" y2="116" stroke-width="1" stroke-dasharray="3 4"></line>' +
        '<circle cx="' + xiaNoon.x.toFixed(1) + '" cy="' + xiaNoon.y.toFixed(1) + '" r="2.4" fill="#fcd34d" opacity="0.9"></circle>' +
        '<circle cx="14" cy="116" r="3" fill="#fbbf24"></circle>' +
        '<circle cx="306" cy="116" r="3" fill="#fb7185"></circle>' +
        xiaGlow +
        '<circle cx="' + xiaDot.x.toFixed(1) + '" cy="' + xiaDot.y.toFixed(1) + '" r="' + xiaTheme.xiaDotR + '" fill="url(#xiaSunCore)" stroke="rgba(255,255,255,0.95)" stroke-width="1.6"></circle>' +
        xiaNowTag +
        '<text x="12" y="142" text-anchor="start" class="xia-sun-arc-label">' + (xiaPlan.xiaSunrise || '--:--') + ' 日出</text>' +
        '<text x="308" y="142" text-anchor="end" class="xia-sun-arc-label">' + (xiaPlan.xiaSunset || '--:--') + ' 日落</text>' +
      '</svg>';
  }

  /** 渲染四项数据 */
  function xiaSunRenderStats(xiaPlan) {
    var xiaCells = [
      { xiaLabel: '日出', xiaIcon: 'xia-icon-sunrise', xiaValue: xiaPlan.xiaSunrise, xiaUnit: '' },
      { xiaLabel: '日落', xiaIcon: 'xia-icon-sunrise xia-sun-stat-icon--set', xiaValue: xiaPlan.xiaSunset, xiaUnit: '' },
      { xiaLabel: '日照', xiaIcon: 'xia-icon-clock', xiaValue: xiaPlan.xiaDayLength, xiaUnit: '' },
      { xiaLabel: '正午高度', xiaIcon: 'xia-icon-compass', xiaValue: String(xiaPlan.xiaNoonAltitude), xiaUnit: '°' }
    ];
    xiaSunBox.xiaStats.innerHTML = xiaCells.map(function (xiaCell) {
      return '<div class="xia-sun-stat">' +
        '<div class="xia-sun-stat-label"><i class="xia-icon ' + xiaCell.xiaIcon + ' xia-sun-stat-icon" aria-hidden="true"></i>' +
        xiaUI.xiaEscapeHtml(xiaCell.xiaLabel) + '</div>' +
        '<div class="xia-sun-stat-value">' + xiaUI.xiaEscapeHtml(xiaCell.xiaValue || '--') +
        (xiaCell.xiaUnit ? '<small>' + xiaCell.xiaUnit + '</small>' : '') + '</div>' +
      '</div>';
    }).join('');
  }

  /** 倒计时条：距下一次日出 / 日落 */
  function xiaSunRenderCount(xiaPlan) {
    if (!xiaSunBox.xiaCount) {
      return;
    }
    if (!xiaPlan.xiaAvailable) {
      xiaSunBox.xiaCount.hidden = true;
      return;
    }
    var xiaIsSunset = xiaPlan.xiaCountdown.xiaTarget === 'sunset';
    var xiaTargetText = xiaIsSunset ? '日落' : '日出';
    var xiaSideText = xiaIsSunset ? '西侧观景点' : '东侧观景点';
    xiaSunBox.xiaCount.hidden = false;
    xiaSunBox.xiaCount.innerHTML =
      '<span class="xia-sun-count-icon' + (xiaIsSunset ? ' xia-sun-count-icon--set' : '') + '"><i class="xia-icon xia-icon-sunrise" aria-hidden="true"></i></span>' +
      '<span class="xia-sun-count-main"><small>距' + xiaTargetText + '还有</small>' +
        '<strong>' + xiaUI.xiaEscapeHtml(xiaPlan.xiaCountdown.xiaText) + '</strong></span>' +
      '<span class="xia-sun-count-side">预计 ' + xiaUI.xiaEscapeHtml(xiaPlan.xiaCountdown.xiaAt || '--:--') +
        '<br>' + xiaSideText + '</span>';
  }

  /** 单片黄金时刻卡片 */
  function xiaSunLightCard(xiaName, xiaGold, xiaBlue, xiaEve) {
    if (!xiaGold || !xiaBlue) {
      return '';
    }
    return '<div class="xia-sun-light' + (xiaEve ? ' xia-sun-light--eve' : '') + '">' +
      '<span class="xia-sun-light-name"><i class="xia-icon xia-icon-sunrise" aria-hidden="true"></i>' + xiaName + '</span>' +
      '<strong>' + xiaGold.xiaStart + '–' + xiaGold.xiaEnd + '</strong>' +
      '<small>蓝调 ' + xiaBlue.xiaStart + '–' + xiaBlue.xiaEnd + '</small>' +
    '</div>';
  }

  /** 清晨 / 傍晚黄金时刻与蓝调时段 */
  function xiaSunRenderLights(xiaPlan) {
    if (!xiaSunBox.xiaLights) {
      return;
    }
    if (!xiaPlan.xiaAvailable) {
      xiaSunBox.xiaLights.innerHTML = '';
      return;
    }
    xiaSunBox.xiaLights.innerHTML =
      xiaSunLightCard('清晨黄金', xiaPlan.xiaGoldenMorning, xiaPlan.xiaBlueMorning, false) +
      xiaSunLightCard('傍晚黄金', xiaPlan.xiaGoldenEvening, xiaPlan.xiaBlueEvening, true);
  }

  /** 副标题：海岛名称与经纬度 */
  function xiaSunRenderSub(xiaPlan) {
    if (!xiaSunBox.xiaSub || !xiaPlan.island) {
      return;
    }
    xiaSunBox.xiaSub.textContent = xiaPlan.island.name + ' · 北纬 ' + Number(xiaPlan.island.latitude).toFixed(2) +
      '° / 东经 ' + Number(xiaPlan.island.longitude).toFixed(2) + '°';
  }

  /** 底部建议或错误提示 */
  function xiaSunRenderTip(xiaPlan) {
    if (!xiaPlan.xiaAvailable) {
      xiaSunBox.xiaTip.innerHTML = '<i class="xia-icon xia-icon-bell" aria-hidden="true"></i><span>' +
        xiaUI.xiaEscapeHtml(xiaPlan.xiaReason || '暂无观景数据') + '</span>';
      return;
    }
    var xiaAdvice = xiaPlan.xiaCountdown.xiaTarget === 'sunset'
      ? '建议提前 40 分钟抵达西侧观景点，此时天空通透、海面反光最好。'
      : '建议日出前 40 分钟抵达东侧观景点，天空层次最丰富。';
    xiaSunBox.xiaTip.innerHTML = '<i class="xia-icon xia-icon-location" aria-hidden="true"></i><span>' +
      xiaUI.xiaEscapeHtml(xiaAdvice) + '</span>';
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
        xiaSunRenderSub(xiaData);
        xiaSunRenderArc(xiaData);
        xiaSunRenderCount(xiaData);
        xiaSunRenderStats(xiaData);
        xiaSunRenderLights(xiaData);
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
        xiaSunState.xiaIslands = (xiaList || []).slice(0, 8);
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

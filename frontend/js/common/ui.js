/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/common/ui.js
 * 说明：通用 UI 能力：Toast、格式化、防抖、查询参数、星级、骨架屏、空态、
 *       确认弹窗、TabBar 高亮、按钮 loading、HTML 转义
 */
(function (xiaGlobal) {
  'use strict';

  var xiaDoc = xiaGlobal.document;

  /** 依据当前页面位置返回资源前缀（admin 页面在子目录） */
  function xiaAssetBase() {
    return /\/admin\//i.test(xiaGlobal.location.pathname) ? '../images/' : 'images/';
  }

  var xiaUI = {
    /** 转义 HTML，所有用户数据输出前必须调用 */
    xiaEscapeHtml: function (xiaStr) {
      if (xiaStr === null || xiaStr === undefined) {
        return '';
      }
      return String(xiaStr)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    /**
     * 轻提示
     * @param {string} xiaMsg 文本
     * @param {string} xiaType success / error / info
     */
    xiaToast: function (xiaMsg, xiaType) {
      var xiaWrap = xiaDoc.querySelector('.xia-toast-wrap');
      if (!xiaWrap) {
        xiaWrap = xiaDoc.createElement('div');
        xiaWrap.className = 'xia-toast-wrap';
        xiaDoc.body.appendChild(xiaWrap);
      }
      var xiaEl = xiaDoc.createElement('div');
      var xiaKind = xiaType || 'info';
      xiaEl.className = 'xia-toast xia-toast--' + xiaKind;
      xiaEl.setAttribute('role', 'status');
      xiaEl.textContent = xiaMsg === undefined || xiaMsg === null ? '' : String(xiaMsg);
      xiaWrap.appendChild(xiaEl);

      xiaGlobal.requestAnimationFrame(function () {
        xiaEl.classList.add('xia-toast--show');
      });

      setTimeout(function () {
        xiaEl.classList.remove('xia-toast--show');
        setTimeout(function () {
          if (xiaEl.parentNode) {
            xiaEl.parentNode.removeChild(xiaEl);
          }
        }, 260);
      }, 2400);
    },

    /** 价格格式化：1280 → ¥1,280 */
    xiaFormatPrice: function (xiaNum) {
      var xiaVal = Number(xiaNum);
      if (!isFinite(xiaVal)) {
        return '¥0';
      }
      var xiaFixed = Math.round(xiaVal * 100) / 100;
      var xiaParts = String(xiaFixed).split('.');
      xiaParts[0] = xiaParts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return '¥' + xiaParts.join('.');
    },

    /** 日期格式化：支持 Date / 时间戳 / 字符串 */
    xiaFormatDate: function (xiaDate, xiaFmt) {
      if (!xiaDate) {
        return '';
      }
      var xiaD = xiaDate instanceof Date ? xiaDate : new Date(xiaDate);
      if (isNaN(xiaD.getTime())) {
        return '';
      }
      var xiaPad = function (xiaN) {
        return xiaN < 10 ? '0' + xiaN : String(xiaN);
      };
      var xiaMap = {
        YYYY: xiaD.getFullYear(),
        MM: xiaPad(xiaD.getMonth() + 1),
        DD: xiaPad(xiaD.getDate()),
        HH: xiaPad(xiaD.getHours()),
        mm: xiaPad(xiaD.getMinutes())
      };
      var xiaPattern = xiaFmt || 'YYYY-MM-DD';
      return xiaPattern.replace(/YYYY|MM|DD|HH|mm/g, function (xiaToken) {
        return xiaMap[xiaToken];
      });
    },

    /** 防抖 */
    xiaDebounce: function (xiaFn, xiaDelay) {
      var xiaTimer = null;
      var xiaWait = xiaDelay === undefined ? 300 : xiaDelay;
      return function () {
        var xiaArgs = arguments;
        var xiaCtx = this;
        if (xiaTimer) {
          clearTimeout(xiaTimer);
        }
        xiaTimer = setTimeout(function () {
          xiaFn.apply(xiaCtx, xiaArgs);
        }, xiaWait);
      };
    },

    /** 读取 URL 查询参数 */
    xiaGetQuery: function (xiaName) {
      return new URLSearchParams(xiaGlobal.location.search).get(xiaName);
    },

    /**
     * 写入 URL 查询参数（默认 replace），支持多参数对象
     * @param {object} xiaObj 值为 null / '' 时移除该参数
     */
    xiaSetQuery: function (xiaObj, xiaReplace) {
      var xiaParams = new URLSearchParams(xiaGlobal.location.search);
      Object.keys(xiaObj || {}).forEach(function (xiaKey) {
        var xiaVal = xiaObj[xiaKey];
        if (xiaVal === null || xiaVal === undefined || xiaVal === '') {
          xiaParams.delete(xiaKey);
        } else {
          xiaParams.set(xiaKey, xiaVal);
        }
      });
      var xiaSearch = xiaParams.toString();
      var xiaUrl = xiaGlobal.location.pathname + (xiaSearch ? '?' + xiaSearch : '') +
        xiaGlobal.location.hash;
      if (xiaReplace === false) {
        xiaGlobal.history.pushState(null, '', xiaUrl);
      } else {
        xiaGlobal.history.replaceState(null, '', xiaUrl);
      }
    },

    /** 星级 HTML（★ / ☆），仅拼接数字，无用户输入 */
    xiaStarHtml: function (xiaRating) {
      var xiaVal = Math.max(0, Math.min(5, Number(xiaRating) || 0));
      var xiaFull = Math.floor(xiaVal + 0.001);
      var xiaHalf = xiaVal - xiaFull >= 0.5 ? 1 : 0;
      var xiaEmpty = 5 - xiaFull - xiaHalf;
      var xiaHtml = '';
      var xiaI;
      for (xiaI = 0; xiaI < xiaFull; xiaI += 1) {
        xiaHtml += '<span>★</span>';
      }
      if (xiaHalf) {
        xiaHtml += '<span>⯨</span>';
      }
      for (xiaI = 0; xiaI < xiaEmpty; xiaI += 1) {
        xiaHtml += '<span style="opacity:.35">★</span>';
      }
      return '<span class="xia-stars">' + xiaHtml + '</span>';
    },

    /** 骨架屏卡片结构 */
    xiaSkeleton: function (xiaCount) {
      var xiaTotal = Math.max(1, Number(xiaCount) || 1);
      var xiaOne =
        '<div class="xia-skeleton-card">' +
          '<div class="xia-skeleton xia-skeleton-cover"></div>' +
          '<div class="xia-skeleton xia-skeleton-line xia-skeleton-line--lg"></div>' +
          '<div class="xia-skeleton xia-skeleton-line"></div>' +
          '<div class="xia-skeleton xia-skeleton-line xia-skeleton-line--sm"></div>' +
        '</div>';
      return new Array(xiaTotal + 1).join(xiaOne);
    },

    /** 空态结构 */
    xiaEmpty: function (xiaText, xiaTitle) {
      var xiaSrc = xiaAssetBase() + 'ui/ui-empty.svg';
      var xiaTip = this.xiaEscapeHtml(xiaText || '暂时没有找到相关内容');
      var xiaHead = xiaTitle
        ? '<p class="xia-empty-title">' + this.xiaEscapeHtml(xiaTitle) + '</p>'
        : '';
      return (
        '<div class="xia-empty">' +
          '<img class="xia-empty-img" src="' + xiaSrc + '" alt="暂无数据">' +
          xiaHead +
          '<p class="xia-empty-text">' + xiaTip + '</p>' +
        '</div>'
      );
    },

    /**
     * 确认弹窗
     * @returns {Promise<boolean>}
     */
    xiaConfirm: function (xiaMsg, xiaTitle) {
      var xiaSelf = this;
      return new Promise(function (xiaResolve) {
        var xiaMask = xiaDoc.createElement('div');
        xiaMask.className = 'xia-modal-mask xia-modal-mask--open';
        xiaMask.innerHTML =
          '<div class="xia-modal" role="dialog" aria-modal="true">' +
            '<div class="xia-modal-head">' + xiaSelf.xiaEscapeHtml(xiaTitle || '提示') + '</div>' +
            '<div class="xia-modal-body">' + xiaSelf.xiaEscapeHtml(xiaMsg || '确认执行该操作？') + '</div>' +
            '<div class="xia-modal-foot">' +
              '<button type="button" class="xia-btn xia-btn--ghost" data-xia-act="cancel">取消</button>' +
              '<button type="button" class="xia-btn xia-btn--primary" data-xia-act="ok">确定</button>' +
            '</div>' +
          '</div>';
        xiaDoc.body.appendChild(xiaMask);

        var xiaDone = function (xiaResult) {
          xiaMask.removeEventListener('click', xiaOnClick);
          xiaDoc.removeEventListener('keydown', xiaOnKey);
          if (xiaMask.parentNode) {
            xiaMask.parentNode.removeChild(xiaMask);
          }
          xiaResolve(xiaResult);
        };

        var xiaOnClick = function (xiaEvent) {
          if (xiaEvent.target === xiaMask) {
            xiaDone(false);
            return;
          }
          var xiaBtn = xiaEvent.target.closest('[data-xia-act]');
          if (!xiaBtn) {
            return;
          }
          xiaDone(xiaBtn.getAttribute('data-xia-act') === 'ok');
        };

        var xiaOnKey = function (xiaEvent) {
          if (xiaEvent.key === 'Escape') {
            xiaDone(false);
          }
        };

        xiaMask.addEventListener('click', xiaOnClick);
        xiaDoc.addEventListener('keydown', xiaOnKey);
      });
    },

    /**
     * 设置底部 TabBar 高亮
     * @param {string} xiaName home / homestay / ai / user
     */
    xiaSetTabbarActive: function (xiaName) {
      var xiaItems = xiaDoc.querySelectorAll('.xia-tabbar-item');
      Array.prototype.forEach.call(xiaItems, function (xiaItem) {
        var xiaKey = xiaItem.getAttribute('data-tab') || '';
        xiaItem.classList.toggle('xia-tabbar-item--active', !!xiaName && xiaKey === xiaName);
      });
    },

    /**
     * 按钮 loading 状态
     * @param {HTMLElement} xiaBtn 按钮元素
     * @param {boolean} xiaLoading 是否加载中
     */
    xiaLoading: function (xiaBtn, xiaLoading) {
      if (!xiaBtn) {
        return;
      }
      if (xiaLoading) {
        xiaBtn.classList.add('xia-btn--loading');
        xiaBtn.setAttribute('aria-busy', 'true');
        if ('disabled' in xiaBtn) {
          xiaBtn.disabled = true;
        }
      } else {
        xiaBtn.classList.remove('xia-btn--loading');
        xiaBtn.removeAttribute('aria-busy');
        if ('disabled' in xiaBtn) {
          xiaBtn.disabled = false;
        }
      }
    }
  };

  xiaGlobal.xiaUI = xiaUI;
})(window);

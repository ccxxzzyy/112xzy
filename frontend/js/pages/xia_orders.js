/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_orders.js
 * 说明：我的订单：状态 Tab 切换、订单卡片渲染、取消订单二次确认、
 *       已完成订单再次预订、空态与骨架屏
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;

  var xiaStatusMap = {
    pending: { xiaText: '待确认', xiaClass: 'xia-order-status--pending' },
    paid: { xiaText: '已支付', xiaClass: 'xia-order-status--paid' },
    confirmed: { xiaText: '已确认', xiaClass: 'xia-order-status--confirmed' },
    completed: { xiaText: '已完成', xiaClass: 'xia-order-status--completed' },
    cancelled: { xiaText: '已取消', xiaClass: 'xia-order-status--cancelled' }
  };

  var xiaCurrentStatus = 'all';
  var xiaLoadingFlag = false;

  function xiaById(xiaId) {
    return xiaDoc.getElementById(xiaId);
  }

  var xiaEl = {
    tabs: xiaById('xiaOrderTabs'),
    list: xiaById('xiaOrderList')
  };

  function xiaPad(xiaNum) {
    return xiaNum < 10 ? '0' + xiaNum : String(xiaNum);
  }

  function xiaFmtMoney(xiaValue) {
    var xiaNum = Number(xiaValue) || 0;
    return xiaNum % 1 === 0 ? String(xiaNum) : xiaNum.toFixed(2);
  }

  function xiaFmtDateTime(xiaValue) {
    if (!xiaValue) {
      return '';
    }
    var xiaDate = new Date(xiaValue);
    if (isNaN(xiaDate.getTime())) {
      return String(xiaValue).replace('T', ' ').slice(0, 16);
    }
    return xiaDate.getFullYear() + '-' + xiaPad(xiaDate.getMonth() + 1) + '-' +
      xiaPad(xiaDate.getDate()) + ' ' + xiaPad(xiaDate.getHours()) + ':' +
      xiaPad(xiaDate.getMinutes());
  }

  function xiaShortDate(xiaStr) {
    if (!xiaStr) {
      return '';
    }
    var xiaParts = String(xiaStr).slice(0, 10).split('-');
    if (xiaParts.length < 3) {
      return xiaStr;
    }
    return Number(xiaParts[1]) + '月' + xiaParts[2] + '日';
  }

  /* ========================================================================
     01. 渲染
     ===================================================================== */
  function xiaRenderSkeleton() {
    xiaEl.list.innerHTML = '<div class="xia-order-skeleton">' + xiaUI.xiaSkeleton(2) + '</div>';
  }

  function xiaRenderEmpty() {
    xiaEl.list.innerHTML = '<div class="xia-orders-empty">' +
      xiaUI.xiaEmpty('这个状态下还没有订单，去挑一间海岛小院吧。', '暂无订单') +
      '<a class="xia-btn xia-btn--primary xia-btn--sm" href="./list.html">去逛逛</a>' +
      '</div>';
  }

  function xiaRenderError(xiaMsg) {
    xiaEl.list.innerHTML = '<div class="xia-orders-empty">' +
      xiaUI.xiaEmpty(xiaMsg || '订单加载失败，请稍后重试', '加载失败') +
      '<button class="xia-btn xia-btn--ghost xia-btn--sm" type="button" id="xiaOrderRetry">重新加载</button>' +
      '</div>';
    var xiaRetry = xiaById('xiaOrderRetry');
    if (xiaRetry) {
      xiaRetry.addEventListener('click', function () {
        xiaLoadOrders(xiaCurrentStatus);
      });
    }
  }

  function xiaOrderCardHtml(xiaItem) {
    var xiaStatus = xiaStatusMap[xiaItem.status] || {
      xiaText: xiaItem.status || '未知状态',
      xiaClass: 'xia-order-status--pending'
    };
    var xiaActions = '';

    if (xiaItem.status === 'pending' || xiaItem.status === 'confirmed') {
      xiaActions += '<button class="xia-btn xia-btn--ghost xia-btn--sm" type="button" ' +
        'data-xia-action="cancel" data-xia-id="' + xiaItem.id + '">取消订单</button>';
    }
    if (xiaItem.status === 'completed') {
      xiaActions += '<button class="xia-btn xia-btn--accent xia-btn--sm" type="button" ' +
        'data-xia-action="rebook" data-xia-homestay-id="' + xiaItem.homestayId + '">再订一次</button>';
    }

    return '<article class="xia-order-card xia-order-card--link" ' +
      'data-xia-order-id="' + xiaItem.id + '" ' +
      'data-xia-homestay-id="' + xiaItem.homestayId + '" ' +
      'data-xia-status="' + xiaUI.xiaEscapeHtml(xiaItem.status) + '" tabindex="0" ' +
      'role="link" aria-label="查看 ' + xiaUI.xiaEscapeHtml(xiaItem.homestayName) + ' 民宿详情">' +
      '<div class="xia-order-head">' +
        '<span class="xia-order-no">订单号 ' + xiaUI.xiaEscapeHtml(xiaItem.orderNo) + '</span>' +
        '<span class="xia-order-status ' + xiaStatus.xiaClass + '">' + xiaStatus.xiaText + '</span>' +
      '</div>' +
      '<div class="xia-order-body">' +
        '<div class="xia-order-thumb">' +
          '<img src="' + xiaUI.xiaEscapeHtml(xiaItem.cover || './images/ui/ui-placeholder.svg') + '" ' +
            'alt="' + xiaUI.xiaEscapeHtml(xiaItem.homestayName) + ' 封面" loading="lazy">' +
        '</div>' +
        '<div class="xia-order-info">' +
          '<h3 class="xia-order-title">' + xiaUI.xiaEscapeHtml(xiaItem.homestayName) + '</h3>' +
          '<span class="xia-order-sub"><i class="xia-icon xia-icon-compass"></i>' +
            xiaUI.xiaEscapeHtml(xiaItem.islandName || '海岛') + '</span>' +
          '<span class="xia-order-date">' + xiaShortDate(xiaItem.checkIn) + ' - ' +
            xiaShortDate(xiaItem.checkOut) + ' · ' + xiaItem.nights + ' 晚 · ' + xiaItem.guests + ' 人</span>' +
          '<span class="xia-order-sub">下单时间 ' + xiaFmtDateTime(xiaItem.createdAt) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="xia-order-foot">' +
        '<span class="xia-order-total">合计 <b>¥' + xiaFmtMoney(xiaItem.totalPrice) + '</b></span>' +
        '<div class="xia-order-actions">' + xiaActions + '</div>' +
      '</div>' +
      '</article>';
  }

  function xiaRenderOrders(xiaList) {
    if (!xiaList || !xiaList.length) {
      xiaRenderEmpty();
      return;
    }
    xiaEl.list.innerHTML = xiaList.map(xiaOrderCardHtml).join('');
  }

  /* ========================================================================
     02. 数据加载
     ===================================================================== */
  function xiaLoadOrders(xiaStatus) {
    if (xiaLoadingFlag) {
      return;
    }
    xiaLoadingFlag = true;
    xiaCurrentStatus = xiaStatus || 'all';
    xiaRenderSkeleton();

    var xiaQuery = {};
    if (xiaCurrentStatus !== 'all') {
      xiaQuery.status = xiaCurrentStatus;
    }

    xiaGet('/bookings', xiaQuery).then(function (xiaData) {
      console.log('[xiaOrders] 订单列表（' + xiaCurrentStatus + '）：', xiaData);
      xiaLoadingFlag = false;
      xiaRenderOrders(xiaData && xiaData.list);
    }).catch(function (xiaErr) {
      console.error('[xiaOrders] 订单加载失败：', xiaErr);
      xiaLoadingFlag = false;
      xiaRenderError(xiaErr && xiaErr.message);
    });
  }

  /* ========================================================================
     03. 交互
     ===================================================================== */
  if (xiaEl.tabs) {
    xiaEl.tabs.addEventListener('click', function (xiaEvent) {
      var xiaBtn = xiaEvent.target.closest('.xia-tab[data-status]');
      if (!xiaBtn) {
        return;
      }
      var xiaStatus = xiaBtn.getAttribute('data-status');
      if (xiaStatus === xiaCurrentStatus) {
        return;
      }
      Array.prototype.forEach.call(xiaEl.tabs.querySelectorAll('.xia-tab'), function (xiaTab) {
        xiaTab.classList.toggle('xia-tab--active', xiaTab === xiaBtn);
        xiaTab.setAttribute('aria-selected', xiaTab === xiaBtn ? 'true' : 'false');
      });
      xiaLoadOrders(xiaStatus);
    });
  }

  function xiaCancelOrder(xiaBtn) {
    var xiaId = xiaBtn.getAttribute('data-xia-id');
    xiaUI.xiaConfirm('取消后房源名额将释放，确定取消该订单吗？', '取消订单').then(function (xiaOk) {
      if (!xiaOk) {
        return;
      }
      xiaUI.xiaLoading(xiaBtn, true);
      xiaPatch('/bookings/' + xiaId + '/cancel').then(function (xiaData) {
        console.log('[xiaOrders] 取消订单成功：', xiaData);
        xiaUI.xiaToast('订单已取消', 'success');
        xiaLoadOrders(xiaCurrentStatus);
      }).catch(function (xiaErr) {
        console.error('[xiaOrders] 取消订单失败：', xiaErr);
        xiaUI.xiaLoading(xiaBtn, false);
        xiaUI.xiaToast(xiaErr && xiaErr.message ? xiaErr.message : '取消失败，请稍后重试', 'error');
      });
    });
  }

  if (xiaEl.list) {
    xiaEl.list.addEventListener('click', function (xiaEvent) {
      var xiaActionBtn = xiaEvent.target.closest('[data-xia-action]');
      if (xiaActionBtn) {
        xiaEvent.preventDefault();
        xiaEvent.stopPropagation();
        var xiaAction = xiaActionBtn.getAttribute('data-xia-action');
        if (xiaAction === 'cancel') {
          xiaCancelOrder(xiaActionBtn);
        } else if (xiaAction === 'rebook') {
          window.location.href = './detail.html?id=' + xiaActionBtn.getAttribute('data-xia-homestay-id');
        }
        return;
      }
      var xiaCard = xiaEvent.target.closest('[data-xia-order-id]');
      if (xiaCard) {
        window.location.href = './detail.html?id=' + xiaCard.getAttribute('data-xia-homestay-id');
      }
    });

    xiaEl.list.addEventListener('keydown', function (xiaEvent) {
      if (xiaEvent.key !== 'Enter') {
        return;
      }
      var xiaCard = xiaEvent.target.closest('[data-xia-order-id]');
      if (xiaCard) {
        window.location.href = './detail.html?id=' + xiaCard.getAttribute('data-xia-homestay-id');
      }
    });
  }

  xiaLoadOrders('all');
})();

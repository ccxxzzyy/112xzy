/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/admin/xia_admin_orders.js
 * 说明：后台订单管理：列表搜索/状态筛选/分页、手工建单、编辑状态与备注、删除确认
 */
(function (xiaGlobal) {
  'use strict';

  var xiaDoc = xiaGlobal.document;
  var xiaUI = xiaGlobal.xiaUI;
  var xiaAdmin = xiaGlobal.xiaAdmin;

  var xiaState = {
    page: 1,
    pageSize: 8,
    total: 0,
    keyword: '',
    status: '',
    editingId: null,
    rows: {}
  };
  var xiaEls = {};

  var XIA_STATUS_TEXT = {
    pending: { text: '待确认', kind: 'warn' },
    confirmed: { text: '已确认', kind: 'info' },
    completed: { text: '已完成', kind: '' },
    cancelled: { text: '已取消', kind: 'off' }
  };

  function xiaCacheEls() {
    xiaEls = {
      keyword: xiaDoc.getElementById('xiaOrderKeyword'),
      status: xiaDoc.getElementById('xiaOrderStatus'),
      searchBtn: xiaDoc.getElementById('xiaOrderSearchBtn'),
      addBtn: xiaDoc.getElementById('xiaOrderAddBtn'),
      tbody: xiaDoc.getElementById('xiaOrderTbody'),
      pagination: xiaDoc.getElementById('xiaOrderPagination'),
      modal: 'xiaOrderModal',
      modalTitle: xiaDoc.getElementById('xiaOrderModalTitle'),
      form: xiaDoc.getElementById('xiaOrderForm'),
      formError: xiaDoc.getElementById('xiaOrderFormError'),
      saveBtn: xiaDoc.getElementById('xiaOrderSaveBtn')
    };
  }

  /** 状态标签 */
  function xiaStatusTag(xiaStatus) {
    var xiaMeta = XIA_STATUS_TEXT[xiaStatus] || { text: xiaStatus || '未知', kind: 'off' };
    return xiaAdmin.xiaAdminTag(xiaMeta.text, xiaMeta.kind);
  }

  /** 日期显示 */
  function xiaDateText(xiaValue) {
    var xiaText = xiaUI.xiaFormatDate(xiaValue, 'YYYY-MM-DD');
    return xiaText || String(xiaValue || '—');
  }

  /** 创建时间显示 */
  function xiaDateTimeText(xiaValue) {
    var xiaText = xiaUI.xiaFormatDate(xiaValue, 'YYYY-MM-DD HH:mm');
    if (!xiaText && xiaValue) {
      xiaText = String(xiaValue).slice(0, 16);
    }
    return xiaText || '—';
  }

  /** 渲染表格 */
  function xiaRenderRows(xiaList) {
    if (!xiaList || xiaList.length === 0) {
      xiaAdmin.xiaAdminEmptyRow(xiaEls.tbody, 9, '暂无订单数据，试试调整筛选条件');
      return;
    }
    var xiaHtml = '';
    xiaList.forEach(function (xiaItem) {
      xiaState.rows[xiaItem.id] = xiaItem;
      xiaHtml +=
        '<tr>' +
          '<td class="xia-table-num">' + xiaUI.xiaEscapeHtml(xiaItem.orderNo) + '</td>' +
          '<td>' + xiaUI.xiaEscapeHtml(xiaItem.username || '—') + '</td>' +
          '<td><div class="xia-table-main"><span>' + xiaUI.xiaEscapeHtml(xiaItem.homestayName || '—') +
            '</span></div><span class="xia-hint">' + xiaUI.xiaEscapeHtml(xiaItem.islandName || '') + '</span></td>' +
          '<td>' + xiaDateText(xiaItem.checkIn) + ' → ' + xiaDateText(xiaItem.checkOut) + '</td>' +
          '<td>' + (Number(xiaItem.nights) || 0) + ' 晚 / ' + (Number(xiaItem.guests) || 0) + ' 人</td>' +
          '<td class="xia-table-num">' + xiaUI.xiaFormatPrice(xiaItem.totalPrice) + '</td>' +
          '<td>' + xiaStatusTag(xiaItem.status) + '</td>' +
          '<td>' + xiaUI.xiaEscapeHtml(xiaDateTimeText(xiaItem.createdAt)) + '</td>' +
          '<td><div class="xia-table-actions">' +
            '<button type="button" class="xia-btn xia-btn--ghost xia-btn--sm" data-xia-act="edit" data-xia-id="' +
              xiaItem.id + '">编辑</button>' +
            '<button type="button" class="xia-btn xia-btn--danger xia-btn--sm" data-xia-act="delete" data-xia-id="' +
              xiaItem.id + '">删除</button>' +
          '</div></td>' +
        '</tr>';
    });
    xiaEls.tbody.innerHTML = xiaHtml;
  }

  /** 加载列表 */
  function xiaLoadList() {
    var xiaQuery = {
      keyword: xiaState.keyword,
      status: xiaState.status,
      page: xiaState.page,
      pageSize: xiaState.pageSize
    };
    xiaGlobal.xiaGet('/admin/orders', xiaQuery).then(function (xiaData) {
      var xiaList = (xiaData && xiaData.list) || [];
      xiaState.total = Number(xiaData && xiaData.total) || 0;
      xiaState.page = Number(xiaData && xiaData.page) || xiaState.page;
      console.log('[xiaAdminOrders] 列表数据', xiaQuery, 'total=', xiaState.total);
      xiaRenderRows(xiaList);
      xiaAdmin.xiaAdminRenderPagination(
        xiaEls.pagination, xiaState.page, xiaState.pageSize, xiaState.total,
        function (xiaPage) {
          xiaState.page = xiaPage;
          xiaLoadList();
        }
      );
    }).catch(function (xiaErr) {
      xiaAdmin.xiaAdminHandleError(xiaErr);
      xiaAdmin.xiaAdminEmptyRow(xiaEls.tbody, 9, '订单数据加载失败，请稍后重试');
    });
  }

  /** 编辑态字段禁用开关 */
  function xiaToggleEditFields(xiaDisabled) {
    ['username', 'homestayId', 'checkIn', 'checkOut', 'guests', 'contactName', 'contactPhone']
      .forEach(function (xiaName) {
        var xiaEl = xiaEls.form.elements[xiaName];
        if (xiaEl) {
          xiaEl.disabled = !!xiaDisabled;
        }
      });
  }

  /** 打开新增弹窗 */
  function xiaOpenCreate() {
    xiaState.editingId = null;
    xiaEls.modalTitle.textContent = '手工建单';
    xiaAdmin.xiaAdminResetForm(xiaEls.form);
    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaToggleEditFields(false);
    xiaEls.form.elements.guests.value = '2';
    xiaEls.form.elements.status.value = 'pending';
    xiaAdmin.xiaAdminOpenModal(xiaEls.modal);
  }

  /** 打开编辑弹窗（仅状态与备注可改） */
  function xiaOpenEdit(xiaItem) {
    xiaState.editingId = xiaItem.id;
    xiaEls.modalTitle.textContent = '编辑订单 ' + xiaItem.orderNo;
    xiaAdmin.xiaAdminResetForm(xiaEls.form);
    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaAdmin.xiaAdminFillForm(xiaEls.form, {
      username: xiaItem.username,
      homestayId: xiaItem.homestayId,
      checkIn: xiaItem.checkIn,
      checkOut: xiaItem.checkOut,
      guests: xiaItem.guests,
      contactName: xiaItem.contactName,
      contactPhone: xiaItem.contactPhone,
      status: xiaItem.status,
      remark: xiaItem.remark
    });
    xiaToggleEditFields(true);
    console.log('[xiaAdminOrders] 编辑订单', xiaItem);
    xiaAdmin.xiaAdminOpenModal(xiaEls.modal);
  }

  /** 收集新增订单参数 */
  function xiaCollectCreatePayload() {
    var xiaData = xiaAdmin.xiaAdminGetFormData(xiaEls.form);
    if (!xiaData.username) {
      return { xiaError: '请填写下单用户名' };
    }
    var xiaHomestayId = Number(xiaData.homestayId);
    if (!Number.isInteger(xiaHomestayId) || xiaHomestayId < 1) {
      return { xiaError: '请填写有效的民宿 ID' };
    }
    if (!xiaData.checkIn || !xiaData.checkOut) {
      return { xiaError: '请选择入住与离店日期' };
    }
    var xiaIn = new Date(xiaData.checkIn + 'T00:00:00');
    var xiaOut = new Date(xiaData.checkOut + 'T00:00:00');
    if (isNaN(xiaIn.getTime()) || isNaN(xiaOut.getTime())) {
      return { xiaError: '入住/离店日期不合法' };
    }
    var xiaNights = Math.round((xiaOut.getTime() - xiaIn.getTime()) / 86400000);
    if (xiaNights < 1 || xiaNights > 30) {
      return { xiaError: '离店日期需晚于入住日期，且不超过 30 晚' };
    }
    var xiaGuests = Number(xiaData.guests);
    if (!Number.isInteger(xiaGuests) || xiaGuests < 1 || xiaGuests > 8) {
      return { xiaError: '入住人数需为 1~8 的整数' };
    }
    if (!xiaData.contactName) {
      return { xiaError: '请填写联系人姓名' };
    }
    if (!/^1[3-9]\d{9}$/.test(xiaData.contactPhone)) {
      return { xiaError: '请填写正确的 11 位联系人手机号' };
    }
    return {
      xiaPayload: {
        username: xiaData.username,
        homestayId: xiaHomestayId,
        checkIn: xiaData.checkIn,
        checkOut: xiaData.checkOut,
        guests: xiaGuests,
        contactName: xiaData.contactName,
        contactPhone: xiaData.contactPhone,
        remark: xiaData.remark,
        status: xiaData.status
      }
    };
  }

  /** 保存 */
  function xiaSave() {
    var xiaRequest;
    if (xiaState.editingId) {
      var xiaEditData = xiaAdmin.xiaAdminGetFormData(xiaEls.form);
      xiaRequest = xiaGlobal.xiaPut('/admin/orders/' + xiaState.editingId, {
        status: xiaEditData.status,
        remark: xiaEditData.remark
      });
    } else {
      var xiaCollected = xiaCollectCreatePayload();
      if (xiaCollected.xiaError) {
        xiaAdmin.xiaAdminShowFormError(xiaEls.formError, xiaCollected.xiaError);
        return;
      }
      xiaRequest = xiaGlobal.xiaPost('/admin/orders', xiaCollected.xiaPayload);
    }

    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaAdmin.xiaAdminSetLoading(xiaEls.saveBtn, true);

    xiaRequest.then(function (xiaData) {
      console.log('[xiaAdminOrders] 保存成功', xiaData);
      xiaUI.xiaToast(xiaState.editingId ? '订单已更新' : '订单已创建', 'success');
      xiaAdmin.xiaAdminCloseModal(xiaEls.modal);
      if (!xiaState.editingId) {
        xiaState.page = 1;
      }
      xiaLoadList();
    }).catch(function (xiaErr) {
      console.error('[xiaAdminOrders] 保存失败', xiaErr);
      xiaAdmin.xiaAdminShowFormError(xiaEls.formError, (xiaErr && xiaErr.message) || '保存失败');
      xiaUI.xiaToast((xiaErr && xiaErr.message) || '保存失败', 'error');
    }).then(function () {
      xiaAdmin.xiaAdminSetLoading(xiaEls.saveBtn, false);
    });
  }

  /** 删除 */
  function xiaDelete(xiaId) {
    var xiaItem = xiaState.rows[xiaId];
    var xiaName = xiaItem ? xiaItem.orderNo : ('#' + xiaId);
    xiaAdmin.xiaAdminConfirmDelete('订单 ' + xiaName, '确定删除订单「' + xiaName + '」吗？删除后不可恢复。')
      .then(function (xiaOk) {
        if (!xiaOk) {
          return;
        }
        xiaGlobal.xiaDelete('/admin/orders/' + xiaId).then(function () {
          console.log('[xiaAdminOrders] 删除成功', xiaId);
          xiaUI.xiaToast('订单已删除', 'success');
          if (xiaState.page > 1 && xiaState.total - 1 <= (xiaState.page - 1) * xiaState.pageSize) {
            xiaState.page -= 1;
          }
          xiaLoadList();
        }).catch(function (xiaErr) {
          xiaAdmin.xiaAdminHandleError(xiaErr);
        });
      });
  }

  /** 绑定事件 */
  function xiaBindEvents() {
    xiaEls.searchBtn.addEventListener('click', function () {
      xiaState.keyword = xiaEls.keyword.value.trim();
      xiaState.status = xiaEls.status.value;
      xiaState.page = 1;
      xiaLoadList();
    });

    xiaEls.keyword.addEventListener('keydown', function (xiaEvent) {
      if (xiaEvent.key === 'Enter') {
        xiaEls.searchBtn.click();
      }
    });

    xiaEls.status.addEventListener('change', function () {
      xiaEls.searchBtn.click();
    });

    xiaEls.addBtn.addEventListener('click', xiaOpenCreate);
    xiaEls.saveBtn.addEventListener('click', xiaSave);

    xiaEls.tbody.addEventListener('click', function (xiaEvent) {
      var xiaBtn = xiaEvent.target.closest('[data-xia-act]');
      if (!xiaBtn) {
        return;
      }
      var xiaId = Number(xiaBtn.getAttribute('data-xia-id'));
      if (xiaBtn.getAttribute('data-xia-act') === 'edit') {
        xiaOpenEdit(xiaState.rows[xiaId]);
      } else if (xiaBtn.getAttribute('data-xia-act') === 'delete') {
        xiaDelete(xiaId);
      }
    });

    xiaAdmin.xiaAdminBindModal(xiaEls.modal);
  }

  /** 初始化 */
  function xiaInit() {
    var xiaUser = xiaAdmin.xiaAdminGuard();
    if (!xiaUser) {
      return;
    }
    xiaAdmin.xiaAdminInitShell();
    xiaCacheEls();
    xiaBindEvents();
    xiaLoadList();
  }

  if (xiaDoc.readyState === 'loading') {
    xiaDoc.addEventListener('DOMContentLoaded', xiaInit);
  } else {
    xiaInit();
  }
})(window);

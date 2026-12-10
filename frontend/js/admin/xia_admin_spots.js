/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/admin/xia_admin_spots.js
 * 说明：后台游玩点管理：列表搜索/海岛筛选/分页、新增与编辑弹窗、删除确认
 */
(function (xiaGlobal) {
  'use strict';

  var xiaDoc = xiaGlobal.document;
  var xiaUI = xiaGlobal.xiaUI;
  var xiaAdmin = xiaGlobal.xiaAdmin;

  var XIA_CATEGORY_TEXT = {
    lighthouse: '灯塔',
    beach: '沙滩',
    snorkel: '浮潜点',
    viewpoint: '观景平台',
    village: '渔村',
    museum: '博物馆',
    pier: '码头',
    market: '市集',
    church: '教堂',
    temple: '庙宇'
  };

  var xiaState = {
    page: 1,
    pageSize: 8,
    total: 0,
    keyword: '',
    islandId: '',
    editingId: null,
    rows: {}
  };
  var xiaIslands = [];
  var xiaEls = {};

  function xiaCacheEls() {
    xiaEls = {
      keyword: xiaDoc.getElementById('xiaSpotKeyword'),
      island: xiaDoc.getElementById('xiaSpotIsland'),
      searchBtn: xiaDoc.getElementById('xiaSpotSearchBtn'),
      addBtn: xiaDoc.getElementById('xiaSpotAddBtn'),
      tbody: xiaDoc.getElementById('xiaSpotTbody'),
      pagination: xiaDoc.getElementById('xiaSpotPagination'),
      modal: 'xiaSpotModal',
      modalTitle: xiaDoc.getElementById('xiaSpotModalTitle'),
      form: xiaDoc.getElementById('xiaSpotForm'),
      formError: xiaDoc.getElementById('xiaSpotFormError'),
      saveBtn: xiaDoc.getElementById('xiaSpotSaveBtn'),
      islandField: xiaDoc.getElementById('xiaSpotIslandField')
    };
  }

  /** 时间截取 HH:mm */
  function xiaTimeText(xiaValue) {
    return String(xiaValue || '').slice(0, 5) || '—';
  }

  /** 渲染表格 */
  function xiaRenderRows(xiaList) {
    if (!xiaList || xiaList.length === 0) {
      xiaAdmin.xiaAdminEmptyRow(xiaEls.tbody, 9, '暂无游玩点数据，试试调整筛选条件');
      return;
    }
    var xiaHtml = '';
    xiaList.forEach(function (xiaItem) {
      xiaState.rows[xiaItem.id] = xiaItem;
      var xiaCategory = XIA_CATEGORY_TEXT[xiaItem.category] || xiaItem.category || '—';
      var xiaStatus = xiaItem.status === 'offline'
        ? xiaAdmin.xiaAdminTag('下线', 'off')
        : xiaAdmin.xiaAdminTag('在线');
      var xiaTicket = Number(xiaItem.ticketPrice) > 0
        ? xiaUI.xiaFormatPrice(xiaItem.ticketPrice)
        : '免费';
      xiaHtml +=
        '<tr>' +
          '<td class="xia-table-num">#' + xiaItem.id + '</td>' +
          '<td><div class="xia-table-main"><span>' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</span></div></td>' +
          '<td>' + xiaUI.xiaEscapeHtml(xiaItem.islandName || '—') + '</td>' +
          '<td>' + xiaUI.xiaEscapeHtml(xiaCategory) + '</td>' +
          '<td>' + xiaUI.xiaEscapeHtml(xiaTimeText(xiaItem.openTime)) + ' - ' +
            xiaUI.xiaEscapeHtml(xiaTimeText(xiaItem.closeTime)) + '</td>' +
          '<td>' + (Number(xiaItem.durationMin) || 0) + ' 分钟</td>' +
          '<td class="xia-table-num">' + xiaTicket + '</td>' +
          '<td>' + xiaStatus + '</td>' +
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
      islandId: xiaState.islandId,
      page: xiaState.page,
      pageSize: xiaState.pageSize
    };
    xiaGlobal.xiaGet('/admin/spots', xiaQuery).then(function (xiaData) {
      var xiaList = (xiaData && xiaData.list) || [];
      xiaState.total = Number(xiaData && xiaData.total) || 0;
      xiaState.page = Number(xiaData && xiaData.page) || xiaState.page;
      console.log('[xiaAdminSpots] 列表数据', xiaQuery, 'total=', xiaState.total);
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
      xiaAdmin.xiaAdminEmptyRow(xiaEls.tbody, 9, '游玩点数据加载失败，请稍后重试');
    });
  }

  /** 打开新增弹窗 */
  function xiaOpenCreate() {
    xiaState.editingId = null;
    xiaEls.modalTitle.textContent = '新增游玩点';
    xiaAdmin.xiaAdminResetForm(xiaEls.form);
    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaEls.form.elements.category.value = 'lighthouse';
    xiaEls.form.elements.openTime.value = '08:30';
    xiaEls.form.elements.closeTime.value = '17:30';
    xiaEls.form.elements.durationMin.value = '90';
    xiaEls.form.elements.ticketPrice.value = '0';
    xiaEls.form.elements.cover.value = '/images/photos/spot/spot-01.jpg';
    xiaEls.form.elements.status.value = 'online';
    if (xiaIslands.length > 0) {
      xiaEls.form.elements.islandId.value = String(xiaIslands[0].id);
    }
    xiaAdmin.xiaAdminOpenModal(xiaEls.modal);
  }

  /** 打开编辑弹窗 */
  function xiaOpenEdit(xiaItem) {
    xiaState.editingId = xiaItem.id;
    xiaEls.modalTitle.textContent = '编辑游玩点 #' + xiaItem.id;
    xiaAdmin.xiaAdminResetForm(xiaEls.form);
    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaAdmin.xiaAdminFillForm(xiaEls.form, {
      name: xiaItem.name,
      islandId: xiaItem.islandId,
      category: xiaItem.category,
      openTime: xiaTimeText(xiaItem.openTime),
      closeTime: xiaTimeText(xiaItem.closeTime),
      durationMin: xiaItem.durationMin,
      ticketPrice: xiaItem.ticketPrice,
      latitude: xiaItem.latitude,
      longitude: xiaItem.longitude,
      cover: xiaItem.cover,
      status: xiaItem.status,
      description: xiaItem.description
    });
    console.log('[xiaAdminSpots] 编辑游玩点', xiaItem);
    xiaAdmin.xiaAdminOpenModal(xiaEls.modal);
  }

  /** 校验并收集表单 */
  function xiaCollectPayload() {
    var xiaData = xiaAdmin.xiaAdminGetFormData(xiaEls.form);
    if (!xiaData.name) {
      return { xiaError: '请填写游玩点名称' };
    }
    var xiaIslandId = Number(xiaData.islandId);
    if (!Number.isInteger(xiaIslandId) || xiaIslandId < 1) {
      return { xiaError: '请选择所属海岛' };
    }
    if (!XIA_CATEGORY_TEXT[xiaData.category]) {
      return { xiaError: '请选择游玩点分类' };
    }
    if (!/^\d{2}:\d{2}$/.test(xiaData.openTime) || !/^\d{2}:\d{2}$/.test(xiaData.closeTime)) {
      return { xiaError: '请填写开放与关闭时间（HH:mm）' };
    }
    if (xiaData.openTime >= xiaData.closeTime) {
      return { xiaError: '关闭时间需晚于开放时间' };
    }
    var xiaDuration = Number(xiaData.durationMin);
    if (!Number.isInteger(xiaDuration) || xiaDuration < 30 || xiaDuration > 600) {
      return { xiaError: '建议时长需为 30~600 分钟的整数' };
    }
    var xiaTicket = Number(xiaData.ticketPrice);
    if (!isFinite(xiaTicket) || xiaTicket < 0 || xiaTicket > 1000) {
      return { xiaError: '门票需为 0~1000 元的数字' };
    }
    var xiaLat = Number(xiaData.latitude);
    var xiaLng = Number(xiaData.longitude);
    if (!isFinite(xiaLat) || xiaLat < -90 || xiaLat > 90) {
      return { xiaError: '纬度需为 -90~90 的数字' };
    }
    if (!isFinite(xiaLng) || xiaLng < -180 || xiaLng > 180) {
      return { xiaError: '经度需为 -180~180 的数字' };
    }

    return {
      xiaPayload: {
        name: xiaData.name,
        islandId: xiaIslandId,
        category: xiaData.category,
        openTime: xiaData.openTime,
        closeTime: xiaData.closeTime,
        durationMin: xiaDuration,
        ticketPrice: xiaTicket,
        latitude: xiaLat,
        longitude: xiaLng,
        cover: xiaData.cover || '/images/photos/spot/spot-01.jpg',
        status: xiaData.status === 'offline' ? 'offline' : 'online',
        description: xiaData.description
      }
    };
  }

  /** 保存 */
  function xiaSave() {
    var xiaCollected = xiaCollectPayload();
    if (xiaCollected.xiaError) {
      xiaAdmin.xiaAdminShowFormError(xiaEls.formError, xiaCollected.xiaError);
      return;
    }
    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaAdmin.xiaAdminSetLoading(xiaEls.saveBtn, true);

    var xiaRequest;
    if (xiaState.editingId) {
      xiaRequest = xiaGlobal.xiaPut('/admin/spots/' + xiaState.editingId, xiaCollected.xiaPayload);
    } else {
      xiaRequest = xiaGlobal.xiaPost('/admin/spots', xiaCollected.xiaPayload);
    }

    xiaRequest.then(function (xiaData) {
      console.log('[xiaAdminSpots] 保存成功', xiaData);
      xiaUI.xiaToast(xiaState.editingId ? '游玩点已更新' : '游玩点已新增', 'success');
      xiaAdmin.xiaAdminCloseModal(xiaEls.modal);
      if (!xiaState.editingId) {
        xiaState.page = 1;
      }
      xiaLoadList();
    }).catch(function (xiaErr) {
      console.error('[xiaAdminSpots] 保存失败', xiaErr);
      xiaAdmin.xiaAdminShowFormError(xiaEls.formError, (xiaErr && xiaErr.message) || '保存失败');
      xiaUI.xiaToast((xiaErr && xiaErr.message) || '保存失败', 'error');
    }).then(function () {
      xiaAdmin.xiaAdminSetLoading(xiaEls.saveBtn, false);
    });
  }

  /** 删除 */
  function xiaDelete(xiaId) {
    var xiaItem = xiaState.rows[xiaId];
    xiaAdmin.xiaAdminConfirmDelete(xiaItem && xiaItem.name ? xiaItem.name : ('#' + xiaId)).then(function (xiaOk) {
      if (!xiaOk) {
        return;
      }
      xiaGlobal.xiaDelete('/admin/spots/' + xiaId).then(function () {
        console.log('[xiaAdminSpots] 删除成功', xiaId);
        xiaUI.xiaToast('游玩点已删除', 'success');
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
      xiaState.islandId = xiaEls.island.value;
      xiaState.page = 1;
      xiaLoadList();
    });

    xiaEls.keyword.addEventListener('keydown', function (xiaEvent) {
      if (xiaEvent.key === 'Enter') {
        xiaEls.searchBtn.click();
      }
    });

    xiaEls.island.addEventListener('change', function () {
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

    xiaAdmin.xiaAdminLoadIslands().then(function (xiaList) {
      xiaIslands = xiaList;
      xiaAdmin.xiaAdminFillIslandSelect(xiaEls.island, xiaList, '全部海岛');
      xiaAdmin.xiaAdminFillIslandSelect(xiaEls.islandField, xiaList, '');
    }).catch(function () {
      xiaUI.xiaToast('海岛列表加载失败，暂时无法新增游玩点', 'error');
    });

    xiaLoadList();
  }

  if (xiaDoc.readyState === 'loading') {
    xiaDoc.addEventListener('DOMContentLoaded', xiaInit);
  } else {
    xiaInit();
  }
})(window);

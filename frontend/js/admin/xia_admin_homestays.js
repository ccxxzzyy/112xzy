/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/admin/xia_admin_homestays.js
 * 说明：后台民宿管理：列表搜索/海岛筛选/分页、新增与编辑弹窗、删除确认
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
    islandId: '',
    editingId: null,
    rows: {}
  };
  var xiaIslands = [];
  var xiaEls = {};

  /** 取元素 */
  function xiaCacheEls() {
    xiaEls = {
      keyword: xiaDoc.getElementById('xiaHomestayKeyword'),
      island: xiaDoc.getElementById('xiaHomestayIsland'),
      searchBtn: xiaDoc.getElementById('xiaHomestaySearchBtn'),
      addBtn: xiaDoc.getElementById('xiaHomestayAddBtn'),
      tbody: xiaDoc.getElementById('xiaHomestayTbody'),
      pagination: xiaDoc.getElementById('xiaHomestayPagination'),
      modal: 'xiaHomestayModal',
      modalTitle: xiaDoc.getElementById('xiaHomestayModalTitle'),
      form: xiaDoc.getElementById('xiaHomestayForm'),
      formError: xiaDoc.getElementById('xiaHomestayFormError'),
      saveBtn: xiaDoc.getElementById('xiaHomestaySaveBtn'),
      islandField: xiaDoc.getElementById('xiaHomestayIslandField')
    };
  }

  /** 封面地址安全化 */
  function xiaCoverSrc(xiaPath) {
    var xiaP = String(xiaPath || '');
    if (/^\/images\/[A-Za-z0-9_./-]+$/.test(xiaP)) {
      return xiaP;
    }
    return '/images/photos/hs/hs-01.jpg';
  }

  /** 渲染表格 */
  function xiaRenderRows(xiaList) {
    if (!xiaList || xiaList.length === 0) {
      xiaAdmin.xiaAdminEmptyRow(xiaEls.tbody, 9, '暂无民宿数据，试试调整筛选条件');
      return;
    }
    var xiaHtml = '';
    xiaList.forEach(function (xiaItem) {
      xiaState.rows[xiaItem.id] = xiaItem;
      var xiaStatus = xiaItem.status === 'offline'
        ? xiaAdmin.xiaAdminTag('下线', 'off')
        : xiaAdmin.xiaAdminTag('在线');
      xiaHtml +=
        '<tr>' +
          '<td class="xia-table-num">#' + xiaItem.id + '</td>' +
          '<td><div class="xia-table-thumb"><img src="' + xiaUI.xiaEscapeHtml(xiaCoverSrc(xiaItem.cover)) +
            '" alt="' + xiaUI.xiaEscapeHtml(xiaItem.name) + '"></div></td>' +
          '<td><div class="xia-table-main"><span>' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</span></div></td>' +
          '<td>' + xiaUI.xiaEscapeHtml(xiaItem.islandName || '—') + '</td>' +
          '<td class="xia-table-num">' + xiaUI.xiaFormatPrice(xiaItem.price) + '</td>' +
          '<td><span class="xia-table-num">' + (Number(xiaItem.rating) || 0) + '</span>' +
            ' / ' + (Number(xiaItem.reviewCount) || 0) + '</td>' +
          '<td>' + (Number(xiaItem.maxGuests) || 0) + ' 人</td>' +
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
    xiaGlobal.xiaGet('/admin/homestays', xiaQuery).then(function (xiaData) {
      var xiaList = (xiaData && xiaData.list) || [];
      xiaState.total = Number(xiaData && xiaData.total) || 0;
      xiaState.page = Number(xiaData && xiaData.page) || xiaState.page;
      console.log('[xiaAdminHomestays] 列表数据', xiaQuery, 'total=', xiaState.total);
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
      xiaAdmin.xiaAdminEmptyRow(xiaEls.tbody, 9, '民宿数据加载失败，请稍后重试');
    });
  }

  /** 打开新增弹窗 */
  function xiaOpenCreate() {
    xiaState.editingId = null;
    xiaEls.modalTitle.textContent = '新增民宿';
    xiaAdmin.xiaAdminResetForm(xiaEls.form);
    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaEls.form.elements.cover.value = '/images/photos/hs/hs-01.jpg';
    xiaEls.form.elements.maxGuests.value = '2';
    xiaEls.form.elements.bedrooms.value = '1';
    xiaEls.form.elements.beds.value = '1';
    xiaEls.form.elements.status.value = 'online';
    if (xiaIslands.length > 0) {
      xiaEls.form.elements.islandId.value = String(xiaIslands[0].id);
    }
    xiaAdmin.xiaAdminOpenModal(xiaEls.modal);
  }

  /** 打开编辑弹窗 */
  function xiaOpenEdit(xiaItem) {
    xiaState.editingId = xiaItem.id;
    xiaEls.modalTitle.textContent = '编辑民宿 #' + xiaItem.id;
    xiaAdmin.xiaAdminResetForm(xiaEls.form);
    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaAdmin.xiaAdminFillForm(xiaEls.form, {
      name: xiaItem.name,
      islandId: xiaItem.islandId,
      price: xiaItem.price,
      maxGuests: xiaItem.maxGuests,
      bedrooms: xiaItem.bedrooms,
      beds: xiaItem.beds,
      tags: xiaItem.tags,
      address: xiaItem.address,
      cover: xiaItem.cover,
      status: xiaItem.status,
      description: xiaItem.description
    });
    console.log('[xiaAdminHomestays] 编辑民宿', xiaItem);
    xiaAdmin.xiaAdminOpenModal(xiaEls.modal);
  }

  /** 校验并收集表单 */
  function xiaCollectPayload() {
    var xiaData = xiaAdmin.xiaAdminGetFormData(xiaEls.form);
    if (!xiaData.name) {
      return { xiaError: '请填写民宿名称' };
    }
    var xiaIslandId = Number(xiaData.islandId);
    if (!Number.isInteger(xiaIslandId) || xiaIslandId < 1) {
      return { xiaError: '请选择所属海岛' };
    }
    var xiaPrice = Number(xiaData.price);
    if (!isFinite(xiaPrice) || xiaPrice < 0 || xiaPrice > 100000) {
      return { xiaError: '每晚价格需为 0~100000 的数字' };
    }
    var xiaMaxGuests = Number(xiaData.maxGuests);
    if (!Number.isInteger(xiaMaxGuests) || xiaMaxGuests < 1 || xiaMaxGuests > 30) {
      return { xiaError: '可住人数需为 1~30 的整数' };
    }
    var xiaBedrooms = Number(xiaData.bedrooms);
    if (!Number.isInteger(xiaBedrooms) || xiaBedrooms < 1 || xiaBedrooms > 20) {
      return { xiaError: '卧室数需为 1~20 的整数' };
    }
    var xiaBeds = Number(xiaData.beds);
    if (!Number.isInteger(xiaBeds) || xiaBeds < 1 || xiaBeds > 20) {
      return { xiaError: '床位数需为 1~20 的整数' };
    }

    var xiaTags = String(xiaData.tags || '').split(/[,，]/).map(function (xiaTag) {
      return xiaTag.trim();
    }).filter(function (xiaTag) {
      return !!xiaTag;
    });

    return {
      xiaPayload: {
        name: xiaData.name,
        islandId: xiaIslandId,
        price: xiaPrice,
        maxGuests: xiaMaxGuests,
        bedrooms: xiaBedrooms,
        beds: xiaBeds,
        tags: xiaTags,
        address: xiaData.address,
        cover: xiaData.cover || '/images/photos/hs/hs-01.jpg',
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
      xiaRequest = xiaGlobal.xiaPut('/admin/homestays/' + xiaState.editingId, xiaCollected.xiaPayload);
    } else {
      xiaRequest = xiaGlobal.xiaPost('/admin/homestays', xiaCollected.xiaPayload);
    }

    xiaRequest.then(function (xiaData) {
      console.log('[xiaAdminHomestays] 保存成功', xiaData);
      xiaUI.xiaToast(xiaState.editingId ? '民宿已更新' : '民宿已新增', 'success');
      xiaAdmin.xiaAdminCloseModal(xiaEls.modal);
      if (!xiaState.editingId) {
        xiaState.page = 1;
      }
      xiaLoadList();
    }).catch(function (xiaErr) {
      console.error('[xiaAdminHomestays] 保存失败', xiaErr);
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
      xiaGlobal.xiaDelete('/admin/homestays/' + xiaId).then(function () {
        console.log('[xiaAdminHomestays] 删除成功', xiaId);
        xiaUI.xiaToast('民宿已删除', 'success');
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
      xiaUI.xiaToast('海岛列表加载失败，暂时无法新增民宿', 'error');
    });

    xiaLoadList();
  }

  if (xiaDoc.readyState === 'loading') {
    xiaDoc.addEventListener('DOMContentLoaded', xiaInit);
  } else {
    xiaInit();
  }
})(window);

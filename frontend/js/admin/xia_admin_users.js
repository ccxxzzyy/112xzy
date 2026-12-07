/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/admin/xia_admin_users.js
 * 说明：后台用户管理：列表搜索/角色筛选/分页、新增用户、编辑资料（可选重置密码）、删除确认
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
    role: '',
    editingId: null,
    rows: {}
  };
  var xiaEls = {};

  function xiaCacheEls() {
    xiaEls = {
      keyword: xiaDoc.getElementById('xiaUserKeyword'),
      role: xiaDoc.getElementById('xiaUserRole'),
      searchBtn: xiaDoc.getElementById('xiaUserSearchBtn'),
      addBtn: xiaDoc.getElementById('xiaUserAddBtn'),
      tbody: xiaDoc.getElementById('xiaUserTbody'),
      pagination: xiaDoc.getElementById('xiaUserPagination'),
      modal: 'xiaUserModal',
      modalTitle: xiaDoc.getElementById('xiaUserModalTitle'),
      form: xiaDoc.getElementById('xiaUserForm'),
      formError: xiaDoc.getElementById('xiaUserFormError'),
      saveBtn: xiaDoc.getElementById('xiaUserSaveBtn'),
      passwordLabel: xiaDoc.getElementById('xiaUserPasswordLabel'),
      passwordHint: xiaDoc.getElementById('xiaUserPasswordHint')
    };
  }

  /** 头像地址安全化 */
  function xiaAvatarSrc(xiaPath) {
    var xiaP = String(xiaPath || '');
    if (/^\/images\/[A-Za-z0-9_./-]+$/.test(xiaP)) {
      return xiaP;
    }
    return '/images/ui/ui-avatar.svg';
  }

  /** 注册时间显示 */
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
      xiaAdmin.xiaAdminEmptyRow(xiaEls.tbody, 9, '暂无用户数据，试试调整搜索条件');
      return;
    }
    var xiaHtml = '';
    xiaList.forEach(function (xiaItem) {
      xiaState.rows[xiaItem.id] = xiaItem;
      var xiaRoleTag = xiaItem.role === 'admin'
        ? xiaAdmin.xiaAdminTag('管理员', 'info')
        : xiaAdmin.xiaAdminTag('普通用户', 'off');
      var xiaStatusTag = Number(xiaItem.status) === 1
        ? xiaAdmin.xiaAdminTag('正常')
        : xiaAdmin.xiaAdminTag('禁用', 'warn');
      xiaHtml +=
        '<tr>' +
          '<td class="xia-table-num">#' + xiaItem.id + '</td>' +
          '<td><div class="xia-table-thumb"><img src="' + xiaUI.xiaEscapeHtml(xiaAvatarSrc(xiaItem.avatar)) +
            '" alt="' + xiaUI.xiaEscapeHtml(xiaItem.username) + '"></div></td>' +
          '<td><div class="xia-table-main"><span>' + xiaUI.xiaEscapeHtml(xiaItem.username) + '</span></div></td>' +
          '<td>' + xiaUI.xiaEscapeHtml(xiaItem.phone || '—') + '</td>' +
          '<td>' + xiaRoleTag + '</td>' +
          '<td>' + xiaStatusTag + '</td>' +
          '<td class="xia-table-num">' + (Number(xiaItem.orderCount) || 0) + '</td>' +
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

  /** 渲染分页 */
  function xiaRenderPagination() {
    xiaAdmin.xiaAdminRenderPagination(
      xiaEls.pagination, xiaState.page, xiaState.pageSize, xiaState.total,
      function (xiaPage) {
        xiaState.page = xiaPage;
        xiaLoadList();
      }
    );
  }

  /** 加载列表（角色筛选为前端过滤，故拉取较大页容） */
  function xiaLoadList() {
    var xiaFiltering = !!xiaState.role;
    var xiaQuery = {
      keyword: xiaState.keyword,
      page: xiaFiltering ? 1 : xiaState.page,
      pageSize: xiaFiltering ? 50 : xiaState.pageSize
    };
    xiaGlobal.xiaGet('/admin/users', xiaQuery).then(function (xiaData) {
      var xiaList = (xiaData && xiaData.list) || [];
      console.log('[xiaAdminUsers] 列表数据', xiaQuery, '返回', xiaList.length, '条');

      if (xiaFiltering) {
        var xiaFiltered = xiaList.filter(function (xiaItem) {
          return xiaItem.role === xiaState.role;
        });
        xiaState.total = xiaFiltered.length;
        var xiaStart = (xiaState.page - 1) * xiaState.pageSize;
        xiaRenderRows(xiaFiltered.slice(xiaStart, xiaStart + xiaState.pageSize));
      } else {
        xiaState.total = Number(xiaData && xiaData.total) || 0;
        xiaState.page = Number(xiaData && xiaData.page) || xiaState.page;
        xiaRenderRows(xiaList);
      }
      xiaRenderPagination();
    }).catch(function (xiaErr) {
      xiaAdmin.xiaAdminHandleError(xiaErr);
      xiaAdmin.xiaAdminEmptyRow(xiaEls.tbody, 9, '用户数据加载失败，请稍后重试');
    });
  }

  /** 密码字段提示 */
  function xiaTogglePasswordHint(xiaEditing) {
    if (xiaEls.passwordLabel) {
      xiaEls.passwordLabel.className = 'xia-label' + (xiaEditing ? '' : ' xia-label-required');
    }
    if (xiaEls.passwordHint) {
      xiaEls.passwordHint.textContent = xiaEditing
        ? '留空表示不修改密码，填写则重置为 6~20 位新密码'
        : '新增用户时必填，长度 6~20 位';
    }
  }

  /** 打开新增弹窗 */
  function xiaOpenCreate() {
    xiaState.editingId = null;
    xiaEls.modalTitle.textContent = '新增用户';
    xiaAdmin.xiaAdminResetForm(xiaEls.form);
    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaEls.form.elements.username.disabled = false;
    xiaEls.form.elements.role.value = 'user';
    xiaEls.form.elements.status.value = '1';
    xiaTogglePasswordHint(false);
    xiaAdmin.xiaAdminOpenModal(xiaEls.modal);
  }

  /** 打开编辑弹窗 */
  function xiaOpenEdit(xiaItem) {
    xiaState.editingId = xiaItem.id;
    xiaEls.modalTitle.textContent = '编辑用户 ' + xiaItem.username;
    xiaAdmin.xiaAdminResetForm(xiaEls.form);
    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaAdmin.xiaAdminFillForm(xiaEls.form, {
      username: xiaItem.username,
      phone: xiaItem.phone,
      role: xiaItem.role,
      status: String(Number(xiaItem.status) === 1 ? 1 : 0)
    });
    xiaEls.form.elements.username.disabled = true;
    xiaTogglePasswordHint(true);
    console.log('[xiaAdminUsers] 编辑用户', xiaItem);
    xiaAdmin.xiaAdminOpenModal(xiaEls.modal);
  }

  /** 保存 */
  function xiaSave() {
    var xiaData = xiaAdmin.xiaAdminGetFormData(xiaEls.form);
    var xiaIsEdit = !!xiaState.editingId;

    if (!xiaIsEdit && !/^[A-Za-z0-9_]{3,20}$/.test(xiaData.username)) {
      xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '用户名需为 3~20 位字母、数字或下划线');
      return;
    }
    if (!xiaIsEdit && (xiaData.password.length < 6 || xiaData.password.length > 20)) {
      xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '新增用户密码长度需为 6~20 位');
      return;
    }
    if (xiaIsEdit && xiaData.password && (xiaData.password.length < 6 || xiaData.password.length > 20)) {
      xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '新密码长度需为 6~20 位');
      return;
    }
    if (xiaData.phone && !/^1[3-9]\d{9}$/.test(xiaData.phone)) {
      xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '手机号格式不正确');
      return;
    }

    var xiaPayload = {
      phone: xiaData.phone,
      role: xiaData.role,
      status: Number(xiaData.status)
    };

    var xiaRequest;
    if (xiaIsEdit) {
      if (xiaData.password) {
        xiaPayload.password = xiaData.password;
      }
      xiaRequest = xiaGlobal.xiaPut('/admin/users/' + xiaState.editingId, xiaPayload);
    } else {
      xiaPayload.username = xiaData.username;
      xiaPayload.password = xiaData.password;
      xiaRequest = xiaGlobal.xiaPost('/admin/users', xiaPayload);
    }

    xiaAdmin.xiaAdminShowFormError(xiaEls.formError, '');
    xiaAdmin.xiaAdminSetLoading(xiaEls.saveBtn, true);

    xiaRequest.then(function (xiaResult) {
      console.log('[xiaAdminUsers] 保存成功', xiaResult);
      xiaUI.xiaToast(xiaIsEdit ? '用户已更新' : '用户已新增', 'success');
      xiaAdmin.xiaAdminCloseModal(xiaEls.modal);
      if (!xiaIsEdit) {
        xiaState.page = 1;
      }
      xiaLoadList();
    }).catch(function (xiaErr) {
      console.error('[xiaAdminUsers] 保存失败', xiaErr);
      xiaAdmin.xiaAdminShowFormError(xiaEls.formError, (xiaErr && xiaErr.message) || '保存失败');
      xiaUI.xiaToast((xiaErr && xiaErr.message) || '保存失败', 'error');
    }).then(function () {
      xiaAdmin.xiaAdminSetLoading(xiaEls.saveBtn, false);
    });
  }

  /** 删除 */
  function xiaDelete(xiaId) {
    var xiaItem = xiaState.rows[xiaId];
    var xiaName = xiaItem ? xiaItem.username : ('#' + xiaId);
    xiaAdmin.xiaAdminConfirmDelete(xiaName).then(function (xiaOk) {
      if (!xiaOk) {
        return;
      }
      xiaGlobal.xiaDelete('/admin/users/' + xiaId).then(function () {
        console.log('[xiaAdminUsers] 删除成功', xiaId);
        xiaUI.xiaToast('用户已删除', 'success');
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
      xiaState.role = xiaEls.role.value;
      xiaState.page = 1;
      xiaLoadList();
    });

    xiaEls.keyword.addEventListener('keydown', function (xiaEvent) {
      if (xiaEvent.key === 'Enter') {
        xiaEls.searchBtn.click();
      }
    });

    xiaEls.role.addEventListener('change', function () {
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

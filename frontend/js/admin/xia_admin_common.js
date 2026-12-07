/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/admin/xia_admin_common.js
 * 说明：后台通用脚本：管理员守卫、侧边栏高亮、顶栏用户信息、分页组件、
 *       弹窗开关、表单取值/回填、按钮 loading、空态与状态标签、海岛下拉。
 */
(function (xiaGlobal) {
  'use strict';

  var xiaDoc = xiaGlobal.document;
  var xiaCfg = xiaGlobal.xiaConfig || {
    xiaTokenKey: 'xia_token',
    xiaUserKey: 'xia_user'
  };

  /** 读取本地管理员信息 */
  function xiaAdminReadUser() {
    try {
      var xiaRaw = xiaGlobal.localStorage.getItem(xiaCfg.xiaUserKey);
      return xiaRaw ? JSON.parse(xiaRaw) : null;
    } catch (xiaErr) {
      console.error('[xiaAdmin] 读取本地用户信息失败', xiaErr);
      return null;
    }
  }

  /** 读取本地 token */
  function xiaAdminReadToken() {
    try {
      return xiaGlobal.localStorage.getItem(xiaCfg.xiaTokenKey) || '';
    } catch (xiaErr) {
      console.error('[xiaAdmin] 读取本地 token 失败', xiaErr);
      return '';
    }
  }

  /**
   * 管理员守卫：无 token 或非管理员立即跳转登录页
   * @returns {object|null} 管理员信息
   */
  function xiaAdminGuard() {
    var xiaToken = xiaAdminReadToken();
    var xiaUser = xiaAdminReadUser();

    if (!xiaToken || !xiaUser || xiaUser.role !== 'admin') {
      console.warn('[xiaAdmin] 守卫拦截：登录态缺失或非管理员', xiaUser && xiaUser.role);
      xiaGlobal.location.replace('login.html');
      return null;
    }

    xiaDoc.documentElement.style.visibility = '';
    return xiaUser;
  }

  /** 退出登录：清除登录态并回到登录页 */
  function xiaAdminLogout() {
    try {
      xiaGlobal.localStorage.removeItem(xiaCfg.xiaTokenKey);
      xiaGlobal.localStorage.removeItem(xiaCfg.xiaUserKey);
    } catch (xiaErr) {
      console.error('[xiaAdmin] 清除登录态失败', xiaErr);
    }
    if (xiaGlobal.xiaAuth && typeof xiaGlobal.xiaAuth.xiaClearSession === 'function') {
      xiaGlobal.xiaAuth.xiaClearSession();
    }
    console.log('[xiaAdmin] 管理员已退出登录');
    xiaGlobal.location.replace('login.html');
  }

  /** 初始化后台外壳：侧边栏高亮 + 顶栏管理员信息 + 退出按钮 */
  function xiaAdminInitShell() {
    var xiaPage = xiaDoc.body.getAttribute('data-page') || '';
    var xiaItems = xiaDoc.querySelectorAll('.xia-sidebar-item[data-page]');
    Array.prototype.forEach.call(xiaItems, function (xiaItem) {
      xiaItem.classList.toggle(
        'xia-sidebar-item--active',
        xiaItem.getAttribute('data-page') === xiaPage
      );
    });

    var xiaUser = xiaAdminReadUser() || {};
    var xiaNameEl = xiaDoc.getElementById('xiaAdminUserName');
    var xiaHelloEl = xiaDoc.getElementById('xiaAdminHello');
    if (xiaNameEl) {
      xiaNameEl.textContent = xiaUser.username || '管理员';
    }
    if (xiaHelloEl) {
      xiaHelloEl.textContent = '你好，' + (xiaUser.username || '管理员');
    }

    var xiaLogoutBtns = xiaDoc.querySelectorAll('[data-xia-logout]');
    Array.prototype.forEach.call(xiaLogoutBtns, function (xiaBtn) {
      xiaBtn.addEventListener('click', function () {
        xiaAdminLogout();
      });
    });

    xiaDoc.documentElement.style.visibility = '';
  }

  /** 生成页码序列（含省略号） */
  function xiaAdminBuildPageList(xiaCurrent, xiaTotalPages) {
    var xiaList = [];
    var xiaIndex;
    for (xiaIndex = 1; xiaIndex <= xiaTotalPages; xiaIndex += 1) {
      var xiaNear = Math.abs(xiaIndex - xiaCurrent) <= 1;
      var xiaHead = xiaCurrent <= 4 && xiaIndex <= 5;
      var xiaTail = xiaCurrent >= xiaTotalPages - 3 && xiaIndex >= xiaTotalPages - 4;
      if (xiaIndex === 1 || xiaIndex === xiaTotalPages || xiaNear || xiaHead || xiaTail) {
        xiaList.push(xiaIndex);
      } else if (xiaList[xiaList.length - 1] !== '...') {
        xiaList.push('...');
      }
    }
    return xiaList;
  }

  /**
   * 渲染分页组件
   * @param {HTMLElement} xiaContainer 容器
   * @param {number} xiaPage 当前页
   * @param {number} xiaPageSize 每页条数
   * @param {number} xiaTotal 总条数
   * @param {Function} xiaOnChange 页码变化回调
   */
  function xiaAdminRenderPagination(xiaContainer, xiaPage, xiaPageSize, xiaTotal, xiaOnChange) {
    if (!xiaContainer) {
      return;
    }
    var xiaTotalPages = Math.max(1, Math.ceil((Number(xiaTotal) || 0) / (Number(xiaPageSize) || 8)));
    var xiaCurrent = Math.min(Math.max(1, Number(xiaPage) || 1), xiaTotalPages);
    var xiaHtml = '<span class="xia-pagination-info">共 ' + (Number(xiaTotal) || 0) +
      ' 条 · 第 ' + xiaCurrent + ' / ' + xiaTotalPages + ' 页</span>';
    xiaHtml += '<button type="button" class="xia-page-btn" data-xia-page="' + (xiaCurrent - 1) + '"' +
      (xiaCurrent <= 1 ? ' disabled' : '') + '>上一页</button>';

    xiaAdminBuildPageList(xiaCurrent, xiaTotalPages).forEach(function (xiaItem) {
      if (xiaItem === '...') {
        xiaHtml += '<button type="button" class="xia-page-btn" disabled>…</button>';
        return;
      }
      xiaHtml += '<button type="button" class="xia-page-btn' +
        (xiaItem === xiaCurrent ? ' xia-page-btn--active' : '') +
        '" data-xia-page="' + xiaItem + '">' + xiaItem + '</button>';
    });

    xiaHtml += '<button type="button" class="xia-page-btn" data-xia-page="' + (xiaCurrent + 1) + '"' +
      (xiaCurrent >= xiaTotalPages ? ' disabled' : '') + '>下一页</button>';

    xiaContainer.innerHTML = xiaHtml;
    xiaContainer.onclick = function (xiaEvent) {
      var xiaBtn = xiaEvent.target.closest('[data-xia-page]');
      if (!xiaBtn || xiaBtn.disabled) {
        return;
      }
      var xiaTarget = Number(xiaBtn.getAttribute('data-xia-page'));
      if (xiaTarget >= 1 && xiaTarget <= xiaTotalPages && xiaTarget !== xiaCurrent &&
        typeof xiaOnChange === 'function') {
        xiaOnChange(xiaTarget);
      }
    };
  }

  /** 打开弹窗 */
  function xiaAdminOpenModal(xiaId) {
    var xiaMask = xiaDoc.getElementById(xiaId);
    if (!xiaMask) {
      return;
    }
    xiaMask.classList.add('xia-modal-mask--open');
    xiaDoc.body.style.overflow = 'hidden';
  }

  /** 关闭弹窗 */
  function xiaAdminCloseModal(xiaId) {
    var xiaMask = xiaDoc.getElementById(xiaId);
    if (!xiaMask) {
      return;
    }
    xiaMask.classList.remove('xia-modal-mask--open');
    xiaDoc.body.style.overflow = '';
  }

  /** 绑定弹窗关闭：点击遮罩或 [data-xia-close] 关闭 */
  function xiaAdminBindModal(xiaId) {
    var xiaMask = xiaDoc.getElementById(xiaId);
    if (!xiaMask) {
      return;
    }
    xiaMask.addEventListener('click', function (xiaEvent) {
      if (xiaEvent.target === xiaMask || xiaEvent.target.closest('[data-xia-close]')) {
        xiaAdminCloseModal(xiaId);
      }
    });
    xiaDoc.addEventListener('keydown', function (xiaEvent) {
      if (xiaEvent.key === 'Escape' && xiaMask.classList.contains('xia-modal-mask--open')) {
        xiaAdminCloseModal(xiaId);
      }
    });
  }

  /** 收集表单数据（字符串 trim） */
  function xiaAdminGetFormData(xiaForm) {
    var xiaData = {};
    if (!xiaForm) {
      return xiaData;
    }
    Array.prototype.forEach.call(xiaForm.elements, function (xiaEl) {
      if (!xiaEl.name) {
        return;
      }
      if (xiaEl.type === 'checkbox') {
        xiaData[xiaEl.name] = xiaEl.checked;
      } else {
        xiaData[xiaEl.name] = typeof xiaEl.value === 'string' ? xiaEl.value.trim() : xiaEl.value;
      }
    });
    console.log('[xiaAdmin] 表单数据', xiaData);
    return xiaData;
  }

  /** 回填表单数据（数组自动连接为逗号分隔） */
  function xiaAdminFillForm(xiaForm, xiaData) {
    if (!xiaForm || !xiaData) {
      return;
    }
    Object.keys(xiaData).forEach(function (xiaName) {
      var xiaEl = xiaForm.elements[xiaName];
      if (!xiaEl) {
        return;
      }
      var xiaVal = xiaData[xiaName];
      if (Array.isArray(xiaVal)) {
        xiaVal = xiaVal.join(',');
      }
      xiaEl.value = xiaVal === null || xiaVal === undefined ? '' : String(xiaVal);
    });
  }

  /** 重置表单（并清空错误提示） */
  function xiaAdminResetForm(xiaForm) {
    if (xiaForm && typeof xiaForm.reset === 'function') {
      xiaForm.reset();
    }
  }

  /** 按钮 loading（复用 xiaUI） */
  function xiaAdminSetLoading(xiaBtn, xiaLoading) {
    if (xiaGlobal.xiaUI && typeof xiaGlobal.xiaUI.xiaLoading === 'function') {
      xiaGlobal.xiaUI.xiaLoading(xiaBtn, !!xiaLoading);
      return;
    }
    if (xiaBtn) {
      xiaBtn.disabled = !!xiaLoading;
    }
  }

  /** 表格空态行 */
  function xiaAdminEmptyRow(xiaTbody, xiaColSpan, xiaText) {
    if (!xiaTbody) {
      return;
    }
    xiaTbody.innerHTML = '<tr><td colspan="' + xiaColSpan + '">' +
      '<div class="xia-admin-empty">' +
      (xiaGlobal.xiaUI ? xiaGlobal.xiaUI.xiaEscapeHtml(xiaText || '暂无数据') : (xiaText || '暂无数据')) +
      '</div></td></tr>';
  }

  /** 状态标签 */
  function xiaAdminTag(xiaText, xiaKind) {
    return '<span class="xia-table-tag' + (xiaKind ? ' xia-table-tag--' + xiaKind : '') + '">' +
      xiaGlobal.xiaUI.xiaEscapeHtml(xiaText) + '</span>';
  }

  /** 海岛数据缓存 */
  var xiaIslandsPromise = null;

  /** 加载海岛列表（内存缓存） */
  function xiaAdminLoadIslands() {
    if (!xiaIslandsPromise) {
      xiaIslandsPromise = xiaGlobal.xiaGet('/islands').then(function (xiaList) {
        var xiaData = Array.isArray(xiaList) ? xiaList : [];
        console.log('[xiaAdmin] 海岛列表', xiaData.length);
        return xiaData;
      }).catch(function (xiaErr) {
        xiaIslandsPromise = null;
        console.error('[xiaAdmin] 加载海岛失败', xiaErr);
        throw xiaErr;
      });
    }
    return xiaIslandsPromise;
  }

  /**
   * 填充海岛下拉
   * @param {HTMLSelectElement} xiaSelect 目标下拉
   * @param {Array} xiaList 海岛数组
   * @param {string} xiaPlaceholder 首项文案（空则不加）
   */
  function xiaAdminFillIslandSelect(xiaSelect, xiaList, xiaPlaceholder) {
    if (!xiaSelect) {
      return;
    }
    var xiaHtml = xiaPlaceholder ? '<option value="">' + xiaPlaceholder + '</option>' : '';
    (xiaList || []).forEach(function (xiaIsland) {
      xiaHtml += '<option value="' + xiaIsland.id + '">' +
        xiaGlobal.xiaUI.xiaEscapeHtml(xiaIsland.name) + '</option>';
    });
    xiaSelect.innerHTML = xiaHtml;
  }

  /** 删除确认弹窗 */
  function xiaAdminConfirmDelete(xiaName, xiaMsg) {
    var xiaText = xiaMsg || ('确定删除「' + (xiaName || '该记录') + '」吗？删除后不可恢复。');
    if (xiaGlobal.xiaUI && typeof xiaGlobal.xiaUI.xiaConfirm === 'function') {
      return xiaGlobal.xiaUI.xiaConfirm(xiaText, '删除确认');
    }
    return Promise.resolve(xiaGlobal.confirm(xiaText));
  }

  /** 错误统一处理：控制台 + Toast */
  function xiaAdminHandleError(xiaErr) {
    var xiaMsg = (xiaErr && xiaErr.message) || '操作失败，请稍后重试';
    console.error('[xiaAdmin] 操作失败', xiaErr);
    if (xiaGlobal.xiaUI) {
      xiaGlobal.xiaUI.xiaToast(xiaMsg, 'error');
    }
  }

  /** 显示表单错误 */
  function xiaAdminShowFormError(xiaEl, xiaMsg) {
    if (!xiaEl) {
      return;
    }
    xiaEl.textContent = xiaMsg || '';
    xiaEl.style.display = xiaMsg ? 'block' : 'none';
  }

  xiaGlobal.xiaAdmin = {
    xiaAdminGuard: xiaAdminGuard,
    xiaAdminLogout: xiaAdminLogout,
    xiaAdminInitShell: xiaAdminInitShell,
    xiaAdminRenderPagination: xiaAdminRenderPagination,
    xiaAdminOpenModal: xiaAdminOpenModal,
    xiaAdminCloseModal: xiaAdminCloseModal,
    xiaAdminBindModal: xiaAdminBindModal,
    xiaAdminGetFormData: xiaAdminGetFormData,
    xiaAdminFillForm: xiaAdminFillForm,
    xiaAdminResetForm: xiaAdminResetForm,
    xiaAdminSetLoading: xiaAdminSetLoading,
    xiaAdminEmptyRow: xiaAdminEmptyRow,
    xiaAdminTag: xiaAdminTag,
    xiaAdminLoadIslands: xiaAdminLoadIslands,
    xiaAdminFillIslandSelect: xiaAdminFillIslandSelect,
    xiaAdminConfirmDelete: xiaAdminConfirmDelete,
    xiaAdminHandleError: xiaAdminHandleError,
    xiaAdminShowFormError: xiaAdminShowFormError
  };
})(window);

/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-17 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/admin/xia_admin_register.js
 * 说明：后台管理员注册：表单校验、邀请码提交、成功提示并跳转登录页
 */
(function (xiaGlobal) {
  'use strict';

  var xiaDoc = xiaGlobal.document;

  /** 显示行内错误 */
  function xiaShowError(xiaMsg) {
    var xiaEl = xiaDoc.getElementById('xiaRegisterError');
    if (!xiaEl) {
      return;
    }
    xiaEl.textContent = xiaMsg || '';
    xiaEl.style.display = xiaMsg ? 'block' : 'none';
  }

  /** 提交注册 */
  function xiaOnSubmit(xiaEvent) {
    xiaEvent.preventDefault();

    var xiaForm = xiaDoc.getElementById('xiaRegisterForm');
    var xiaBtn = xiaDoc.getElementById('xiaRegisterSubmit');
    var xiaUsername = String(xiaForm.elements.username.value || '').trim();
    var xiaPassword = String(xiaForm.elements.password.value || '');
    var xiaConfirm = String(xiaForm.elements.confirmPassword.value || '');
    var xiaInvite = String(xiaForm.elements.inviteCode.value || '').trim();

    xiaShowError('');

    if (!/^[A-Za-z0-9_]{3,20}$/.test(xiaUsername)) {
      xiaShowError('用户名需为 3-20 位字母、数字或下划线');
      return;
    }
    if (xiaPassword.length < 6 || xiaPassword.length > 20) {
      xiaShowError('密码长度需为 6-20 位');
      return;
    }
    if (xiaPassword !== xiaConfirm) {
      xiaShowError('两次输入的密码不一致');
      return;
    }
    if (!xiaInvite) {
      xiaShowError('请输入管理员邀请码');
      return;
    }

    xiaGlobal.xiaAdmin.xiaAdminSetLoading(xiaBtn, true);

    xiaGlobal.xiaPost('/admin/register', {
      username: xiaUsername,
      password: xiaPassword,
      confirmPassword: xiaConfirm,
      inviteCode: xiaInvite
    }, { needToken: false }).then(function (xiaData) {
      console.log('[xiaAdminRegister] 注册成功', xiaData);
      xiaGlobal.xiaUI.xiaToast('注册成功，请使用新账号登录', 'success');
      xiaGlobal.setTimeout(function () {
        xiaGlobal.location.href = 'login.html';
      }, 900);
    }).catch(function (xiaErr) {
      console.error('[xiaAdminRegister] 注册失败', xiaErr);
      xiaShowError((xiaErr && xiaErr.message) || '注册失败，请重试');
      xiaGlobal.xiaAdmin.xiaAdminSetLoading(xiaBtn, false);
    });
  }

  /** 初始化 */
  function xiaInit() {
    var xiaForm = xiaDoc.getElementById('xiaRegisterForm');
    if (xiaForm) {
      xiaForm.addEventListener('submit', xiaOnSubmit);
    }
  }

  if (xiaDoc.readyState === 'loading') {
    xiaDoc.addEventListener('DOMContentLoaded', xiaInit);
  } else {
    xiaInit();
  }
})(window);

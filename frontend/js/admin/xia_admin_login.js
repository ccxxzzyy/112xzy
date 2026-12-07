/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/admin/xia_admin_login.js
 * 说明：后台登录：SVG 图形验证码加载与刷新、管理员登录、登录态保存与跳转仪表盘
 */
(function (xiaGlobal) {
  'use strict';

  var xiaDoc = xiaGlobal.document;
  var xiaCaptchaId = '';

  /** 渲染验证码 */
  function xiaLoadCaptcha() {
    var xiaBox = xiaDoc.getElementById('xiaCaptchaBox');
    if (!xiaBox) {
      return;
    }
    xiaBox.disabled = true;
    xiaBox.textContent = '加载中…';

    xiaGlobal.xiaGet('/captcha', null, { needToken: false }).then(function (xiaData) {
      xiaCaptchaId = xiaData && xiaData.captchaId ? xiaData.captchaId : '';
      xiaBox.innerHTML = xiaData && xiaData.svg ? xiaData.svg : '点击重试';
      xiaBox.disabled = false;
      console.log('[xiaAdminLogin] 验证码已加载', xiaCaptchaId);
    }).catch(function (xiaErr) {
      xiaBox.textContent = '点击重试';
      xiaBox.disabled = false;
      console.error('[xiaAdminLogin] 验证码加载失败', xiaErr);
      xiaGlobal.xiaUI.xiaToast((xiaErr && xiaErr.message) || '验证码加载失败', 'error');
    });
  }

  /** 校验回跳地址，避免跳转到站外 */
  function xiaSafeRedirect() {
    var xiaTarget = xiaGlobal.xiaUI.xiaGetQuery('redirect');
    if (xiaTarget && /^[A-Za-z0-9_-]+\.html(\?[^#]*)?$/.test(xiaTarget)) {
      return xiaTarget;
    }
    return 'dashboard.html';
  }

  /** 显示行内错误 */
  function xiaShowError(xiaMsg) {
    var xiaEl = xiaDoc.getElementById('xiaLoginError');
    if (!xiaEl) {
      return;
    }
    xiaEl.textContent = xiaMsg || '';
    xiaEl.style.display = xiaMsg ? 'block' : 'none';
  }

  /** 提交登录 */
  function xiaOnSubmit(xiaEvent) {
    xiaEvent.preventDefault();

    var xiaForm = xiaDoc.getElementById('xiaLoginForm');
    var xiaBtn = xiaDoc.getElementById('xiaLoginSubmit');
    var xiaUsername = String(xiaForm.elements.username.value || '').trim();
    var xiaPassword = String(xiaForm.elements.password.value || '');
    var xiaCaptchaText = String(xiaForm.elements.captchaText.value || '').trim();

    xiaShowError('');

    if (!xiaUsername) {
      xiaShowError('请输入管理员用户名');
      return;
    }
    if (!xiaPassword) {
      xiaShowError('请输入登录密码');
      return;
    }
    if (!xiaCaptchaText) {
      xiaShowError('请输入图形验证码');
      return;
    }
    if (!xiaCaptchaId) {
      xiaShowError('验证码尚未加载完成，请点击验证码刷新');
      xiaLoadCaptcha();
      return;
    }

    xiaGlobal.xiaAdmin.xiaAdminSetLoading(xiaBtn, true);

    xiaGlobal.xiaPost('/admin/login', {
      username: xiaUsername,
      password: xiaPassword,
      captchaId: xiaCaptchaId,
      captchaText: xiaCaptchaText
    }, { needToken: false }).then(function (xiaData) {
      if (!xiaData || !xiaData.token || !xiaData.user) {
        throw new Error('登录响应缺少令牌');
      }
      if (xiaData.user.role !== 'admin') {
        xiaShowError('该账号无管理员权限');
        xiaGlobal.xiaAdmin.xiaAdminSetLoading(xiaBtn, false);
        xiaLoadCaptcha();
        return;
      }
      xiaGlobal.xiaAuth.xiaSaveSession(xiaData.token, xiaData.user);
      console.log('[xiaAdminLogin] 登录成功', xiaData.user.username, xiaData.user.role);
      xiaGlobal.location.replace(xiaSafeRedirect());
    }).catch(function (xiaErr) {
      console.error('[xiaAdminLogin] 登录失败', xiaErr);
      var xiaMsg = (xiaErr && xiaErr.message) || '登录失败，请重试';
      if (xiaErr && Number(xiaErr.code) === 403) {
        xiaMsg = '该账号无管理员权限';
      }
      xiaShowError(xiaMsg);
      xiaGlobal.xiaAdmin.xiaAdminSetLoading(xiaBtn, false);
      xiaLoadCaptcha();
      xiaDoc.getElementById('xiaLoginCaptcha').value = '';
    });
  }

  /** 初始化 */
  function xiaInit() {
    /* 已登录管理员直接进入仪表盘 */
    var xiaUser = xiaGlobal.xiaAuth.xiaGetUser();
    if (xiaGlobal.xiaAuth.xiaIsLogin() && xiaUser && xiaUser.role === 'admin') {
      console.log('[xiaAdminLogin] 已存在管理员登录态，跳转仪表盘');
      xiaGlobal.location.replace('dashboard.html');
      return;
    }

    xiaLoadCaptcha();

    var xiaBox = xiaDoc.getElementById('xiaCaptchaBox');
    if (xiaBox) {
      xiaBox.addEventListener('click', xiaLoadCaptcha);
    }

    var xiaForm = xiaDoc.getElementById('xiaLoginForm');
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

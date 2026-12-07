/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_login.js
 * 说明：登录页：图形验证码加载与刷新、密码可见切换、字段校验、
 *       登录成功后保存登录态并按 ?redirect= 回跳
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;
  var xiaAuth = window.xiaAuth;

  var xiaUsernameReg = /^[A-Za-z0-9_]{3,20}$/;
  var xiaCaptchaId = '';
  var xiaCaptchaLoading = false;

  function xiaById(xiaId) {
    return xiaDoc.getElementById(xiaId);
  }

  var xiaEl = {
    form: xiaById('xiaLoginForm'),
    username: xiaById('xiaLoginUsername'),
    password: xiaById('xiaLoginPassword'),
    captcha: xiaById('xiaLoginCaptcha'),
    captchaBox: xiaById('xiaLoginCaptchaBox'),
    captchaRefresh: xiaById('xiaLoginCaptchaRefresh'),
    eye: xiaById('xiaLoginEye'),
    eyeIcon: xiaById('xiaLoginEyeIcon'),
    submit: xiaById('xiaLoginSubmit')
  };

  var xiaFieldIds = {
    username: { field: 'xiaLoginUsernameField', err: 'xiaLoginUsernameErr' },
    password: { field: 'xiaLoginPasswordField', err: 'xiaLoginPasswordErr' },
    captcha: { field: 'xiaLoginCaptchaField', err: 'xiaLoginCaptchaErr' }
  };

  /** 显示字段错误 */
  function xiaShowError(xiaKey, xiaMsg) {
    var xiaMap = xiaFieldIds[xiaKey];
    if (!xiaMap) {
      return;
    }
    var xiaField = xiaById(xiaMap.field);
    var xiaErr = xiaById(xiaMap.err);
    if (xiaField) {
      xiaField.classList.add('xia-field--error');
    }
    if (xiaErr) {
      xiaErr.textContent = xiaMsg;
      xiaErr.classList.remove('xia-hidden');
    }
  }

  /** 清除字段错误 */
  function xiaClearError(xiaKey) {
    var xiaMap = xiaFieldIds[xiaKey];
    if (!xiaMap) {
      return;
    }
    var xiaField = xiaById(xiaMap.field);
    var xiaErr = xiaById(xiaMap.err);
    if (xiaField) {
      xiaField.classList.remove('xia-field--error');
    }
    if (xiaErr) {
      xiaErr.textContent = '';
      xiaErr.classList.add('xia-hidden');
    }
  }

  function xiaClearAllErrors() {
    Object.keys(xiaFieldIds).forEach(xiaClearError);
  }

  /* ========================================================================
     01. 图形验证码
     ===================================================================== */
  function xiaLoadCaptcha() {
    if (xiaCaptchaLoading || !xiaEl.captchaBox) {
      return;
    }
    xiaCaptchaLoading = true;
    xiaEl.captchaBox.innerHTML = '<span class="xia-hint">加载中…</span>';
    xiaGet('/captcha', null, { needToken: false }).then(function (xiaData) {
      console.log('[xiaLogin] 验证码数据：', xiaData);
      xiaCaptchaId = (xiaData && xiaData.captchaId) || '';
      xiaEl.captchaBox.innerHTML = (xiaData && xiaData.svg) || '';
      xiaCaptchaLoading = false;
    }).catch(function (xiaErr) {
      console.error('[xiaLogin] 验证码加载失败：', xiaErr);
      xiaCaptchaLoading = false;
      xiaCaptchaId = '';
      xiaEl.captchaBox.innerHTML = '<span class="xia-hint">点击重试</span>';
    });
  }

  if (xiaEl.captchaBox) {
    xiaEl.captchaBox.addEventListener('click', xiaLoadCaptcha);
  }
  if (xiaEl.captchaRefresh) {
    xiaEl.captchaRefresh.addEventListener('click', xiaLoadCaptcha);
  }

  /* ========================================================================
     02. 密码可见切换
     ===================================================================== */
  if (xiaEl.eye) {
    xiaEl.eye.addEventListener('click', function () {
      var xiaVisible = xiaEl.password.type === 'text';
      xiaEl.password.type = xiaVisible ? 'password' : 'text';
      xiaEl.eye.setAttribute('aria-pressed', xiaVisible ? 'false' : 'true');
      xiaEl.eye.setAttribute('aria-label', xiaVisible ? '显示密码' : '隐藏密码');
      if (xiaEl.eyeIcon) {
        xiaEl.eyeIcon.classList.toggle('xia-icon-eye', xiaVisible);
        xiaEl.eyeIcon.classList.toggle('xia-icon-eye-off', !xiaVisible);
      }
    });
  }

  /* ========================================================================
     03. 校验与提交
     ===================================================================== */
  function xiaValidate() {
    xiaClearAllErrors();
    var xiaUsername = xiaEl.username.value.trim();
    var xiaPassword = xiaEl.password.value;
    var xiaCaptcha = xiaEl.captcha.value.trim();
    var xiaOk = true;

    if (!xiaUsername) {
      xiaShowError('username', '请输入用户名');
      xiaOk = false;
    } else if (!xiaUsernameReg.test(xiaUsername)) {
      xiaShowError('username', '用户名需为 3~20 位字母、数字或下划线');
      xiaOk = false;
    }

    if (!xiaPassword) {
      xiaShowError('password', '请输入密码');
      xiaOk = false;
    } else if (xiaPassword.length < 6 || xiaPassword.length > 20) {
      xiaShowError('password', '密码长度需为 6~20 位');
      xiaOk = false;
    }

    if (!xiaCaptcha) {
      xiaShowError('captcha', '请输入图形验证码');
      xiaOk = false;
    } else if (!/^[A-Za-z0-9]{4}$/.test(xiaCaptcha)) {
      xiaShowError('captcha', '验证码为 4 位字符');
      xiaOk = false;
    }
    return xiaOk;
  }

  /** 回跳地址：仅允许站内相对路径 */
  function xiaSafeRedirect(xiaRaw) {
    if (!xiaRaw) {
      return './index.html';
    }
    var xiaVal = String(xiaRaw);
    if (/^[a-z][a-z0-9+.-]*:/i.test(xiaVal) || xiaVal.indexOf('//') === 0) {
      return './index.html';
    }
    return xiaVal;
  }

  function xiaSubmitLogin(xiaEvent) {
    xiaEvent.preventDefault();
    if (!xiaValidate()) {
      return;
    }
    if (!xiaCaptchaId) {
      xiaUI.xiaToast('验证码已失效，请点击刷新');
      xiaLoadCaptcha();
      return;
    }

    var xiaBody = {
      username: xiaEl.username.value.trim(),
      password: xiaEl.password.value,
      captchaId: xiaCaptchaId,
      captchaText: xiaEl.captcha.value.trim()
    };

    xiaUI.xiaLoading(xiaEl.submit, true);
    xiaPost('/auth/login', xiaBody, { needToken: false }).then(function (xiaData) {
      console.log('[xiaLogin] 登录成功数据：', xiaData);
      xiaAuth.xiaSaveSession(xiaData.token, xiaData.user);
      xiaUI.xiaToast('登录成功', 'success');
      var xiaTarget = xiaSafeRedirect(xiaUI.xiaGetQuery('redirect'));
      setTimeout(function () {
        window.location.replace(xiaTarget);
      }, 520);
    }).catch(function (xiaErr) {
      console.error('[xiaLogin] 登录失败：', xiaErr);
      xiaUI.xiaLoading(xiaEl.submit, false);
      xiaUI.xiaToast(xiaErr && xiaErr.message ? xiaErr.message : '登录失败，请稍后重试', 'error');
      xiaEl.captcha.value = '';
      xiaCaptchaId = '';
      xiaLoadCaptcha();
    });
  }

  if (xiaEl.form) {
    xiaEl.form.addEventListener('submit', xiaSubmitLogin);
  }

  /* 输入即清除对应错误 */
  ['username', 'password', 'captcha'].forEach(function (xiaKey) {
    var xiaInput = xiaById('xiaLogin' + xiaKey.charAt(0).toUpperCase() + xiaKey.slice(1));
    if (xiaInput) {
      xiaInput.addEventListener('input', function () {
        xiaClearError(xiaKey);
      });
    }
  });

  xiaLoadCaptcha();
})();

/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_register.js
 * 说明：注册页：用户名 / 手机号 / 密码 / 确认密码 / 验证码正则校验、
 *       密码强度三档提示、验证码刷新、注册成功后自动登录并回首页
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;
  var xiaAuth = window.xiaAuth;

  var xiaUsernameReg = /^[A-Za-z0-9_]{3,20}$/;
  var xiaPhoneReg = /^1[3-9]\d{9}$/;
  var xiaCaptchaId = '';
  var xiaCaptchaLoading = false;

  function xiaById(xiaId) {
    return xiaDoc.getElementById(xiaId);
  }

  var xiaEl = {
    form: xiaById('xiaRegisterForm'),
    username: xiaById('xiaRegUsername'),
    phone: xiaById('xiaRegPhone'),
    password: xiaById('xiaRegPassword'),
    confirm: xiaById('xiaRegConfirm'),
    captcha: xiaById('xiaRegCaptcha'),
    captchaBox: xiaById('xiaRegCaptchaBox'),
    captchaRefresh: xiaById('xiaRegCaptchaRefresh'),
    eye: xiaById('xiaRegEye'),
    eyeIcon: xiaById('xiaRegEyeIcon'),
    strength: xiaById('xiaRegStrength'),
    strengthText: xiaById('xiaRegStrengthText'),
    submit: xiaById('xiaRegSubmit')
  };

  var xiaFieldIds = {
    username: { field: 'xiaRegUsernameField', err: 'xiaRegUsernameErr' },
    phone: { field: 'xiaRegPhoneField', err: 'xiaRegPhoneErr' },
    password: { field: 'xiaRegPasswordField', err: 'xiaRegPasswordErr' },
    confirm: { field: 'xiaRegConfirmField', err: 'xiaRegConfirmErr' },
    captcha: { field: 'xiaRegCaptchaField', err: 'xiaRegCaptchaErr' }
  };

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
      console.log('[xiaRegister] 验证码数据：', xiaData);
      xiaCaptchaId = (xiaData && xiaData.captchaId) || '';
      xiaEl.captchaBox.innerHTML = (xiaData && xiaData.svg) || '';
      xiaCaptchaLoading = false;
    }).catch(function (xiaErr) {
      console.error('[xiaRegister] 验证码加载失败：', xiaErr);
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
     02. 密码可见切换与强度条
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

  /** 强度计算：0 未输入，1 弱，2 中，3 强 */
  function xiaStrengthLevel(xiaPassword) {
    if (!xiaPassword) {
      return 0;
    }
    var xiaScore = 0;
    if (xiaPassword.length >= 6) {
      xiaScore += 1;
    }
    if (xiaPassword.length >= 10) {
      xiaScore += 1;
    }
    if (/[A-Za-z]/.test(xiaPassword) && /\d/.test(xiaPassword)) {
      xiaScore += 1;
    }
    if (/[^A-Za-z0-9]/.test(xiaPassword)) {
      xiaScore += 1;
    }
    if (xiaScore <= 1) {
      return 1;
    }
    if (xiaScore <= 2) {
      return 2;
    }
    return 3;
  }

  function xiaSyncStrength() {
    if (!xiaEl.strength || !xiaEl.strengthText) {
      return;
    }
    var xiaLevel = xiaStrengthLevel(xiaEl.password.value);
    var xiaTexts = {
      0: '密码强度：待输入',
      1: '密码强度：弱 · 建议 8 位以上并混合符号',
      2: '密码强度：中 · 可再加入符号或增加长度',
      3: '密码强度：强 · 安全性良好'
    };
    xiaEl.strength.setAttribute('data-xia-level', String(xiaLevel));
    xiaEl.strengthText.textContent = xiaTexts[xiaLevel];
  }

  if (xiaEl.password) {
    xiaEl.password.addEventListener('input', xiaSyncStrength);
  }

  /* ========================================================================
     03. 校验与提交
     ===================================================================== */
  function xiaValidate() {
    xiaClearAllErrors();
    var xiaUsername = xiaEl.username.value.trim();
    var xiaPhone = xiaEl.phone.value.trim();
    var xiaPassword = xiaEl.password.value;
    var xiaConfirm = xiaEl.confirm.value;
    var xiaCaptcha = xiaEl.captcha.value.trim();
    var xiaOk = true;

    if (!xiaUsername) {
      xiaShowError('username', '请输入用户名');
      xiaOk = false;
    } else if (!xiaUsernameReg.test(xiaUsername)) {
      xiaShowError('username', '用户名需为 3~20 位字母、数字或下划线');
      xiaOk = false;
    }

    if (!xiaPhone) {
      xiaShowError('phone', '请输入手机号');
      xiaOk = false;
    } else if (!xiaPhoneReg.test(xiaPhone)) {
      xiaShowError('phone', '请输入正确的 11 位手机号');
      xiaOk = false;
    }

    if (!xiaPassword) {
      xiaShowError('password', '请输入密码');
      xiaOk = false;
    } else if (xiaPassword.length < 6 || xiaPassword.length > 20) {
      xiaShowError('password', '密码长度需为 6~20 位');
      xiaOk = false;
    } else if (!/[A-Za-z]/.test(xiaPassword) || !/\d/.test(xiaPassword)) {
      xiaShowError('password', '密码需同时包含字母和数字');
      xiaOk = false;
    }

    if (!xiaConfirm) {
      xiaShowError('confirm', '请再次输入密码');
      xiaOk = false;
    } else if (xiaConfirm !== xiaPassword) {
      xiaShowError('confirm', '两次输入的密码不一致');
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

  function xiaSubmitRegister(xiaEvent) {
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
      phone: xiaEl.phone.value.trim(),
      password: xiaEl.password.value,
      captchaId: xiaCaptchaId,
      captchaText: xiaEl.captcha.value.trim()
    };

    xiaUI.xiaLoading(xiaEl.submit, true);
    xiaPost('/auth/register', xiaBody, { needToken: false }).then(function (xiaData) {
      console.log('[xiaRegister] 注册成功数据：', xiaData);
      xiaAuth.xiaSaveSession(xiaData.token, xiaData.user);
      xiaUI.xiaToast('注册成功，正在进入屿宿', 'success');
      setTimeout(function () {
        window.location.replace('./index.html');
      }, 720);
    }).catch(function (xiaErr) {
      console.error('[xiaRegister] 注册失败：', xiaErr);
      xiaUI.xiaLoading(xiaEl.submit, false);
      xiaUI.xiaToast(xiaErr && xiaErr.message ? xiaErr.message : '注册失败，请稍后重试', 'error');
      xiaEl.captcha.value = '';
      xiaCaptchaId = '';
      xiaLoadCaptcha();
    });
  }

  if (xiaEl.form) {
    xiaEl.form.addEventListener('submit', xiaSubmitRegister);
  }

  /* 输入即清除对应错误 */
  [
    { key: 'username', id: 'xiaRegUsername' },
    { key: 'phone', id: 'xiaRegPhone' },
    { key: 'password', id: 'xiaRegPassword' },
    { key: 'confirm', id: 'xiaRegConfirm' },
    { key: 'captcha', id: 'xiaRegCaptcha' }
  ].forEach(function (xiaItem) {
    var xiaInput = xiaById(xiaItem.id);
    if (xiaInput) {
      xiaInput.addEventListener('input', function () {
        xiaClearError(xiaItem.key);
      });
    }
  });

  xiaSyncStrength();
  xiaLoadCaptcha();
})();

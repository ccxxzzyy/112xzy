/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 鉴权控制器：图形验证码、注册、登录、当前用户信息。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaHashPassword, xiaVerifyPassword } = require('../utils/xiaPassword');
const { xiaSignToken } = require('../utils/xiaJwt');
const { xiaCreateCaptcha, xiaVerifyCaptcha } = require('../services/xiaCaptchaService');

const XIA_USERNAME_REG = /^[A-Za-z0-9_]{3,20}$/;
const XIA_PHONE_REG = /^1[3-9]\d{9}$/;
const XIA_DEFAULT_AVATAR = '/images/ui/ui-avatar.svg';

/** 组装返回给前端的用户信息（不含密码） */
function xiaBuildProfile(xiaRow) {
  return {
    id: xiaRow.id,
    username: xiaRow.username,
    phone: xiaRow.phone || '',
    avatar: xiaRow.avatar || XIA_DEFAULT_AVATAR,
    role: xiaRow.role
  };
}

/** GET /api/captcha 生成图形验证码 */
async function xiaGetCaptcha(xiaReq, xiaRes, xiaNext) {
  try {
    const xiaResult = xiaCreateCaptcha();
    console.log('[xia] 生成验证码：', xiaResult.captchaId);
    return xiaOk(xiaRes, '验证码获取成功', xiaResult);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** POST /api/auth/register 注册 */
async function xiaRegister(xiaReq, xiaRes, xiaNext) {
  const xiaBody = xiaReq.body || {};
  const xiaUsername = String(xiaBody.username || '').trim();
  const xiaPassword = String(xiaBody.password || '');
  const xiaPhone = String(xiaBody.phone || '').trim();
  const xiaCaptchaId = String(xiaBody.captchaId || '').trim();
  const xiaCaptchaText = String(xiaBody.captchaText || '').trim();

  try {
    if (!xiaVerifyCaptcha(xiaCaptchaId, xiaCaptchaText)) {
      return xiaFail(xiaRes, 400, 400, '验证码错误或已过期，请刷新后重试', null);
    }
    if (!XIA_USERNAME_REG.test(xiaUsername)) {
      return xiaFail(xiaRes, 400, 400, '用户名需为 3~20 位字母、数字或下划线', null);
    }
    if (xiaPassword.length < 6 || xiaPassword.length > 20) {
      return xiaFail(xiaRes, 400, 400, '密码长度需为 6~20 位', null);
    }
    if (!XIA_PHONE_REG.test(xiaPhone)) {
      return xiaFail(xiaRes, 400, 400, '请输入正确的 11 位手机号', null);
    }

    const [xiaExistsRows] = await xiaPool.query(
      'SELECT id FROM xia_user WHERE username = :username LIMIT 1',
      { username: xiaUsername }
    );
    if (xiaExistsRows.length > 0) {
      return xiaFail(xiaRes, 400, 400, '用户名已被占用，请更换后重试', null);
    }

    const xiaPasswordHash = xiaHashPassword(xiaPassword);
    const [xiaResult] = await xiaPool.query(
      `INSERT INTO xia_user (username, password, phone, avatar, role, status)
       VALUES (:username, :password, :phone, :avatar, 'user', 1)`,
      {
        username: xiaUsername,
        password: xiaPasswordHash,
        phone: xiaPhone,
        avatar: XIA_DEFAULT_AVATAR
      }
    );

    const xiaUser = {
      id: xiaResult.insertId,
      username: xiaUsername,
      phone: xiaPhone,
      avatar: XIA_DEFAULT_AVATAR,
      role: 'user'
    };
    const xiaToken = xiaSignToken(xiaUser);
    console.log('[xia] 注册成功：', xiaUsername, 'id=', xiaUser.id);
    return xiaOk(xiaRes, '注册成功', { token: xiaToken, user: xiaUser });
  } catch (xiaErr) {
    if (xiaErr && xiaErr.code === 'ER_DUP_ENTRY') {
      return xiaFail(xiaRes, 400, 400, '用户名已被占用，请更换后重试', null);
    }
    return xiaNext(xiaErr);
  }
}

/** POST /api/auth/login 登录 */
async function xiaLogin(xiaReq, xiaRes, xiaNext) {
  const xiaBody = xiaReq.body || {};
  const xiaUsername = String(xiaBody.username || '').trim();
  const xiaPassword = String(xiaBody.password || '');
  const xiaCaptchaId = String(xiaBody.captchaId || '').trim();
  const xiaCaptchaText = String(xiaBody.captchaText || '').trim();

  try {
    if (!xiaVerifyCaptcha(xiaCaptchaId, xiaCaptchaText)) {
      return xiaFail(xiaRes, 400, 400, '验证码错误或已过期，请刷新后重试', null);
    }
    if (!xiaUsername || !xiaPassword) {
      return xiaFail(xiaRes, 400, 400, '请输入用户名和密码', null);
    }

    const [xiaRows] = await xiaPool.query(
      `SELECT id, username, password, phone, avatar, role, status
       FROM xia_user
       WHERE username = :username AND deleted = 0
       LIMIT 1`,
      { username: xiaUsername }
    );

    if (xiaRows.length === 0 || xiaRows[0].status !== 1) {
      console.warn('[xia] 登录失败：账号不存在或已禁用', xiaUsername);
      return xiaFail(xiaRes, 400, 400, '账号或密码错误', null);
    }

    const xiaRow = xiaRows[0];
    if (!xiaVerifyPassword(xiaPassword, xiaRow.password)) {
      console.warn('[xia] 登录失败：密码错误', xiaUsername);
      return xiaFail(xiaRes, 400, 400, '账号或密码错误', null);
    }

    const xiaUser = xiaBuildProfile(xiaRow);
    const xiaToken = xiaSignToken(xiaUser);
    console.log('[xia] 登录成功：', xiaUsername, 'role=', xiaUser.role);
    return xiaOk(xiaRes, '登录成功', { token: xiaToken, user: xiaUser });
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** GET /api/auth/me 获取当前登录用户 */
async function xiaGetMe(xiaReq, xiaRes, xiaNext) {
  try {
    const [xiaRows] = await xiaPool.query(
      `SELECT id, username, phone, avatar, role, status, created_at
       FROM xia_user
       WHERE id = :id AND deleted = 0
       LIMIT 1`,
      { id: xiaReq.xiaUser.id }
    );

    if (xiaRows.length === 0) {
      return xiaFail(xiaRes, 401, 401, '登录状态已失效，请重新登录', null);
    }

    const xiaProfile = xiaBuildProfile(xiaRows[0]);
    console.log('[xia] 获取当前用户：', xiaProfile.username);
    return xiaOk(xiaRes, '获取成功', xiaProfile);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaGetCaptcha, xiaRegister, xiaLogin, xiaGetMe };

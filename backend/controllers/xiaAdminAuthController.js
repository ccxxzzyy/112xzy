/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台登录控制器：复用 SVG 验证码与 scrypt 密码校验，仅允许 role=admin 登录，
 * 成功后签发 7 天有效的 JWT。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaVerifyPassword, xiaHashPassword } = require('../utils/xiaPassword');
const { xiaSignToken } = require('../utils/xiaJwt');
const { xiaVerifyCaptcha } = require('../services/xiaCaptchaService');

const XIA_DEFAULT_AVATAR = '/images/ui/ui-avatar.svg';
const XIA_ADMIN_INVITE = String(process.env.ADMIN_INVITE_CODE || 'xia-admin-2026');

/** POST /api/admin/login 管理员登录 */
async function xiaAdminLogin(xiaReq, xiaRes, xiaNext) {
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
      return xiaFail(xiaRes, 400, 400, '请输入管理员账号和密码', null);
    }

    const [xiaRows] = await xiaPool.query(
      `SELECT id, username, password, phone, avatar, role, status
       FROM xia_user
       WHERE username = :username AND deleted = 0
       LIMIT 1`,
      { username: xiaUsername }
    );

    if (xiaRows.length === 0) {
      console.warn('[xia] 管理员登录失败：账号不存在', xiaUsername);
      return xiaFail(xiaRes, 400, 400, '账号或密码错误', null);
    }

    const xiaRow = xiaRows[0];
    if (!xiaVerifyPassword(xiaPassword, xiaRow.password)) {
      console.warn('[xia] 管理员登录失败：密码错误', xiaUsername);
      return xiaFail(xiaRes, 400, 400, '账号或密码错误', null);
    }

    if (xiaRow.status !== 1) {
      return xiaFail(xiaRes, 403, 403, '该账号已被禁用', null);
    }
    if (xiaRow.role !== 'admin') {
      console.warn('[xia] 管理员登录失败：非管理员账号', xiaUsername);
      return xiaFail(xiaRes, 403, 403, '该账号无管理员权限', null);
    }

    const xiaUser = {
      id: xiaRow.id,
      username: xiaRow.username,
      phone: xiaRow.phone || '',
      avatar: xiaRow.avatar || XIA_DEFAULT_AVATAR,
      role: xiaRow.role
    };
    const xiaToken = xiaSignToken(xiaUser);

    console.log('[xia] 管理员登录成功：', xiaUsername, 'id=', xiaUser.id);
    return xiaOk(xiaRes, '登录成功', { token: xiaToken, user: xiaUser });
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** POST /api/admin/register 管理员注册（需邀请码，注册即为 admin 角色） */
async function xiaAdminRegister(xiaReq, xiaRes, xiaNext) {
  const xiaBody = xiaReq.body || {};
  const xiaUsername = String(xiaBody.username || '').trim();
  const xiaPassword = String(xiaBody.password || '');
  const xiaConfirm = String(xiaBody.confirmPassword || '');
  const xiaInvite = String(xiaBody.inviteCode || '').trim();

  try {
    if (xiaInvite !== XIA_ADMIN_INVITE) {
      return xiaFail(xiaRes, 400, 400, '管理员邀请码不正确', null);
    }
    if (!/^[A-Za-z0-9_]{3,20}$/.test(xiaUsername)) {
      return xiaFail(xiaRes, 400, 400, '用户名需为 3-20 位字母、数字或下划线', null);
    }
    if (xiaPassword.length < 6 || xiaPassword.length > 20) {
      return xiaFail(xiaRes, 400, 400, '密码长度需为 6-20 位', null);
    }
    if (xiaPassword !== xiaConfirm) {
      return xiaFail(xiaRes, 400, 400, '两次输入的密码不一致', null);
    }

    const [xiaExists] = await xiaPool.query(
      'SELECT id FROM xia_user WHERE username = :username AND deleted = 0 LIMIT 1',
      { username: xiaUsername }
    );
    if (xiaExists.length > 0) {
      return xiaFail(xiaRes, 409, 409, '该用户名已被占用', null);
    }

    const [xiaResult] = await xiaPool.query(
      `INSERT INTO xia_user (username, password, phone, avatar, role, status)
       VALUES (:username, :password, NULL, :avatar, 'admin', 1)`,
      { username: xiaUsername, password: xiaHashPassword(xiaPassword), avatar: XIA_DEFAULT_AVATAR }
    );

    console.log('[xia] 管理员注册成功：', xiaUsername, 'id=', xiaResult.insertId);
    return xiaOk(xiaRes, '管理员账号注册成功，请登录', { id: xiaResult.insertId, username: xiaUsername });
  } catch (xiaErr) {
    if (xiaErr && xiaErr.code === 'ER_DUP_ENTRY') {
      return xiaFail(xiaRes, 409, 409, '该用户名已被占用', null);
    }
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaAdminLogin, xiaAdminRegister };

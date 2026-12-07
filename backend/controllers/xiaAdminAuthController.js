/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台登录控制器：复用 SVG 验证码与 scrypt 密码校验，仅允许 role=admin 登录，
 * 成功后签发 7 天有效的 JWT。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaVerifyPassword } = require('../utils/xiaPassword');
const { xiaSignToken } = require('../utils/xiaJwt');
const { xiaVerifyCaptcha } = require('../services/xiaCaptchaService');

const XIA_DEFAULT_AVATAR = '/images/ui/ui-avatar.svg';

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

module.exports = { xiaAdminLogin };

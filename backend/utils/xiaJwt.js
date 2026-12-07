/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * JWT 工具：签发与校验登录令牌（HS256，有效期 7 天）。
 */
const xiaJsonwebtoken = require('jsonwebtoken');

const XIA_JWT_EXPIRES_IN = '7d';

/** 读取密钥：优先使用 backend/.env 中的 JWT_SECRET */
function xiaGetSecret() {
  return process.env.JWT_SECRET || 'xia_island_stay_jwt_fallback_secret';
}

/**
 * 签发令牌
 * @param {object} xiaUser 用户记录（至少包含 id、username、role）
 * @returns {string} JWT 字符串
 */
function xiaSignToken(xiaUser) {
  const xiaPayload = {
    id: xiaUser.id,
    username: xiaUser.username,
    role: xiaUser.role
  };
  return xiaJsonwebtoken.sign(xiaPayload, xiaGetSecret(), { expiresIn: XIA_JWT_EXPIRES_IN });
}

/**
 * 校验令牌
 * @param {string} xiaToken JWT 字符串
 * @returns {object|null} 解析成功返回 payload，失败返回 null
 */
function xiaVerifyToken(xiaToken) {
  if (!xiaToken || typeof xiaToken !== 'string') {
    return null;
  }
  try {
    return xiaJsonwebtoken.verify(xiaToken, xiaGetSecret());
  } catch (xiaErr) {
    console.warn('[xia] 令牌校验失败：', xiaErr.message);
    return null;
  }
}

module.exports = { xiaSignToken, xiaVerifyToken };

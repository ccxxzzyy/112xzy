/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 密码工具：scrypt 加盐哈希，存储格式为 `salt:hash`，校验使用 timingSafeEqual 防时序攻击。
 */
const xiaCrypto = require('crypto');

const XIA_SALT_BYTES = 16;
const XIA_HASH_BYTES = 64;

/**
 * 生成加盐哈希
 * @param {string} xiaPlain 明文密码
 * @returns {string} `salt:hash`（均为 hex）
 */
function xiaHashPassword(xiaPlain) {
  const xiaSalt = xiaCrypto.randomBytes(XIA_SALT_BYTES).toString('hex');
  const xiaHash = xiaCrypto.scryptSync(String(xiaPlain), xiaSalt, XIA_HASH_BYTES).toString('hex');
  return xiaSalt + ':' + xiaHash;
}

/**
 * 校验密码
 * @param {string} xiaPlain 明文密码
 * @param {string} xiaStored 数据库中的 `salt:hash`
 * @returns {boolean} 是否匹配；格式非法一律返回 false
 */
function xiaVerifyPassword(xiaPlain, xiaStored) {
  if (typeof xiaStored !== 'string' || typeof xiaPlain !== 'string') {
    return false;
  }

  const xiaParts = xiaStored.split(':');
  if (xiaParts.length !== 2 || !xiaParts[0] || !xiaParts[1]) {
    return false;
  }

  const xiaSalt = xiaParts[0];
  const xiaExpected = Buffer.from(xiaParts[1], 'hex');
  if (xiaExpected.length !== XIA_HASH_BYTES) {
    return false;
  }

  let xiaComputed;
  try {
    xiaComputed = xiaCrypto.scryptSync(xiaPlain, xiaSalt, XIA_HASH_BYTES);
  } catch (xiaErr) {
    console.error('[xia] 密码校验失败：', xiaErr.message);
    return false;
  }

  return xiaCrypto.timingSafeEqual(xiaComputed, xiaExpected);
}

module.exports = { xiaHashPassword, xiaVerifyPassword };

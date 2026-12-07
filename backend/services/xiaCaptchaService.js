/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 图形验证码服务：内存 Map 存储，4 位字符（剔除 0/O/1/I 等易混字符），120 秒过期，
 * 输出 SVG（随机旋转、颜色与干扰线，字符仅以 <text> 呈现，不包含脚本）。
 */
const xiaCrypto = require('crypto');

/** 去除 0 O 1 I 等易混字符 */
const XIA_CAPTCHA_CHARSET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const XIA_CAPTCHA_LENGTH = 4;
const XIA_CAPTCHA_TTL = 120 * 1000;
const XIA_CAPTCHA_MAX = 2000;

/** captchaId -> { text, expiresAt } */
const xiaCaptchaStore = new Map();

/** 随机整数 [min, max] */
function xiaRandomInt(xiaMin, xiaMax) {
  return Math.floor(Math.random() * (xiaMax - xiaMin + 1)) + xiaMin;
}

/** 清理已过期验证码 */
function xiaCleanupExpired() {
  const xiaNow = Date.now();
  for (const [xiaId, xiaItem] of xiaCaptchaStore) {
    if (xiaItem.expiresAt <= xiaNow) {
      xiaCaptchaStore.delete(xiaId);
    }
  }
}

/** 随机颜色（海洋色系偏深，保证白色背景可辨识） */
function xiaRandomColor() {
  return 'rgb(' + xiaRandomInt(20, 90) + ',' + xiaRandomInt(70, 140) + ',' + xiaRandomInt(120, 190) + ')';
}

/**
 * 生成验证码
 * @returns {{captchaId: string, svg: string}}
 */
function xiaCreateCaptcha() {
  xiaCleanupExpired();

  let xiaText = '';
  for (let xiaI = 0; xiaI < XIA_CAPTCHA_LENGTH; xiaI += 1) {
    xiaText += XIA_CAPTCHA_CHARSET.charAt(xiaCrypto.randomInt(0, XIA_CAPTCHA_CHARSET.length));
  }

  const xiaWidth = 120;
  const xiaHeight = 44;

  let xiaLines = '';
  for (let xiaI = 0; xiaI < 3; xiaI += 1) {
    xiaLines +=
      '<line x1="' + xiaRandomInt(0, xiaWidth) + '" y1="' + xiaRandomInt(0, xiaHeight) +
      '" x2="' + xiaRandomInt(0, xiaWidth) + '" y2="' + xiaRandomInt(0, xiaHeight) +
      '" stroke="' + xiaRandomColor() + '" stroke-width="1" opacity="0.45"/>';
  }

  let xiaChars = '';
  for (let xiaI = 0; xiaI < XIA_CAPTCHA_LENGTH; xiaI += 1) {
    const xiaX = 16 + xiaI * 26;
    const xiaY = 31 + xiaRandomInt(-4, 4);
    const xiaRotate = xiaRandomInt(-22, 22);
    const xiaFontSize = xiaRandomInt(22, 27);
    xiaChars +=
      '<text x="' + xiaX + '" y="' + xiaY + '" font-family="Arial,Helvetica,sans-serif" ' +
      'font-size="' + xiaFontSize + '" font-weight="700" fill="' + xiaRandomColor() +
      '" transform="rotate(' + xiaRotate + ' ' + xiaX + ' ' + xiaY + ')">' +
      xiaText.charAt(xiaI) + '</text>';
  }

  const xiaSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + xiaWidth + '" height="' + xiaHeight +
    '" viewBox="0 0 ' + xiaWidth + ' ' + xiaHeight + '" role="img" aria-label="图形验证码">' +
    '<rect width="100%" height="100%" fill="#f4f9fc"/>' +
    xiaLines + xiaChars + '</svg>';

  const xiaCaptchaId = xiaCrypto.randomBytes(12).toString('hex');
  xiaCaptchaStore.set(xiaCaptchaId, {
    text: xiaText,
    expiresAt: Date.now() + XIA_CAPTCHA_TTL
  });

  // 防御性上限：超出后移除最早写入的条目
  if (xiaCaptchaStore.size > XIA_CAPTCHA_MAX) {
    const xiaOldestId = xiaCaptchaStore.keys().next().value;
    if (xiaOldestId) {
      xiaCaptchaStore.delete(xiaOldestId);
    }
  }

  return { captchaId: xiaCaptchaId, svg: xiaSvg };
}

/**
 * 校验验证码：大小写不敏感、一次性使用、过期返回 false
 * @param {string} xiaCaptchaId 验证码 id
 * @param {string} xiaInput 用户输入
 * @returns {boolean}
 */
function xiaVerifyCaptcha(xiaCaptchaId, xiaInput) {
  if (!xiaCaptchaId || !xiaInput) {
    return false;
  }

  const xiaItem = xiaCaptchaStore.get(xiaCaptchaId);
  if (!xiaItem) {
    return false;
  }

  // 一次性使用：无论成败均移除
  xiaCaptchaStore.delete(xiaCaptchaId);

  if (xiaItem.expiresAt <= Date.now()) {
    return false;
  }

  return xiaItem.text.toUpperCase() === String(xiaInput).trim().toUpperCase();
}

module.exports = { xiaCreateCaptcha, xiaVerifyCaptcha };

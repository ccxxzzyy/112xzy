/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台管理公共工具：分页解析（page 默认 1、pageSize 默认 8、最大 50）、
 * 关键字 LIKE、数组/JSON 字段互转、数值校验。
 */

/** 解析分页参数 */
function xiaReadPaging(xiaQuery) {
  const xiaSource = xiaQuery || {};
  let xiaPage = parseInt(xiaSource.page, 10);
  let xiaPageSize = parseInt(xiaSource.pageSize, 10);

  if (!Number.isFinite(xiaPage) || xiaPage < 1) {
    xiaPage = 1;
  }
  if (!Number.isFinite(xiaPageSize) || xiaPageSize < 1) {
    xiaPageSize = 8;
  }
  if (xiaPageSize > 50) {
    xiaPageSize = 50;
  }

  return { page: xiaPage, pageSize: xiaPageSize, offset: (xiaPage - 1) * xiaPageSize };
}

/** 关键字转 LIKE 参数 */
function xiaLikeText(xiaValue) {
  return '%' + String(xiaValue || '').trim() + '%';
}

/** 数组或字符串转 JSON 字符串；undefined 返回 undefined */
function xiaToJsonField(xiaValue) {
  if (xiaValue === undefined) {
    return undefined;
  }
  if (Array.isArray(xiaValue)) {
    return JSON.stringify(xiaValue);
  }
  if (typeof xiaValue === 'string') {
    const xiaText = xiaValue.trim();
    return xiaText || '[]';
  }
  return '[]';
}

/** 数组或字符串转逗号分隔文本；undefined 返回 undefined */
function xiaToListField(xiaValue) {
  if (xiaValue === undefined) {
    return undefined;
  }
  if (Array.isArray(xiaValue)) {
    return xiaValue
      .map(function (xiaItem) {
        return String(xiaItem || '').trim();
      })
      .filter(Boolean)
      .join(',');
  }
  return String(xiaValue === null ? '' : xiaValue).trim();
}

/** 转有限数字，非法返回 fallback */
function xiaToFiniteNumber(xiaValue, xiaFallback) {
  const xiaNum = Number(xiaValue);
  return Number.isFinite(xiaNum) ? xiaNum : xiaFallback;
}

/** 校验 HH:mm 时间字符串 */
function xiaIsTimeText(xiaValue) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(xiaValue || '').trim());
}

/** 校验 YYYY-MM-DD 且为真实日期 */
function xiaIsDateText(xiaValue) {
  const xiaText = String(xiaValue || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(xiaText)) {
    return false;
  }
  const xiaDate = new Date(xiaText + 'T00:00:00Z');
  if (Number.isNaN(xiaDate.getTime())) {
    return false;
  }
  return xiaDate.toISOString().slice(0, 10) === xiaText;
}

/** 两日期相差天数 */
function xiaDiffDays(xiaCheckIn, xiaCheckOut) {
  const xiaIn = new Date(xiaCheckIn + 'T00:00:00Z').getTime();
  const xiaOut = new Date(xiaCheckOut + 'T00:00:00Z').getTime();
  return Math.round((xiaOut - xiaIn) / 86400000);
}

module.exports = {
  xiaReadPaging,
  xiaLikeText,
  xiaToJsonField,
  xiaToListField,
  xiaToFiniteNumber,
  xiaIsTimeText,
  xiaIsDateText,
  xiaDiffDays
};

/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 统一响应工具：所有接口返回 { code, msg, data }，code=0 表示成功。
 */

/**
 * 成功响应
 * @param {object} xiaRes Express 响应对象
 * @param {string} xiaMsg 提示信息
 * @param {*} xiaData 业务数据
 */
function xiaOk(xiaRes, xiaMsg, xiaData) {
  return xiaRes.json({
    code: 0,
    msg: xiaMsg || '操作成功',
    data: xiaData === undefined ? null : xiaData
  });
}

/**
 * 失败响应：HTTP 状态码与业务 code 保持一致
 * @param {object} xiaRes Express 响应对象
 * @param {number} xiaHttpStatus HTTP 状态码（400/401/403/404/500）
 * @param {number} xiaCode 业务错误码
 * @param {string} xiaMsg 提示信息
 * @param {*} xiaData 附加数据
 */
function xiaFail(xiaRes, xiaHttpStatus, xiaCode, xiaMsg, xiaData) {
  return xiaRes.status(xiaHttpStatus).json({
    code: xiaCode,
    msg: xiaMsg || '请求失败',
    data: xiaData === undefined ? null : xiaData
  });
}

module.exports = { xiaOk, xiaFail };

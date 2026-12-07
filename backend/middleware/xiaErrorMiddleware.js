/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 全局错误中间件：404 兜底与 500 异常统一返回 JSON。
 */

/** 未匹配到任何路由时返回 404 JSON */
function xiaNotFound(xiaReq, xiaRes) {
  console.error('[xia] 接口不存在：', xiaReq.method, xiaReq.originalUrl);
  return xiaRes.status(404).json({
    code: 404,
    msg: '接口不存在',
    data: null
  });
}

/** 捕获全局异常并返回 500 JSON，同时记录完整堆栈 */
function xiaErrorHandler(xiaErr, xiaReq, xiaRes, xiaNext) {
  console.error('[xia] 服务异常：', xiaReq.method, xiaReq.originalUrl);
  console.error(xiaErr && xiaErr.stack ? xiaErr.stack : xiaErr);

  if (xiaRes.headersSent) {
    return xiaNext(xiaErr);
  }

  return xiaRes.status(500).json({
    code: 500,
    msg: '服务器内部错误',
    data: null
  });
}

module.exports = { xiaNotFound, xiaErrorHandler };

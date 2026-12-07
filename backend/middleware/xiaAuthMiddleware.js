/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 鉴权中间件：解析 Authorization: Bearer <token>，并校验管理员角色。
 */
const { xiaVerifyToken } = require('../utils/xiaJwt');
const { xiaFail } = require('../utils/xiaResponse');

/** 从请求头中提取 Bearer 令牌 */
function xiaReadBearerToken(xiaReq) {
  const xiaHeader = xiaReq.headers.authorization || xiaReq.headers.Authorization || '';
  const xiaMatched = /^Bearer\s+(.+)$/i.exec(String(xiaHeader).trim());
  return xiaMatched ? xiaMatched[1].trim() : '';
}

/** 登录校验：失败返回 HTTP 401 */
function xiaAuthMiddleware(xiaReq, xiaRes, xiaNext) {
  const xiaToken = xiaReadBearerToken(xiaReq);
  const xiaPayload = xiaVerifyToken(xiaToken);

  if (!xiaPayload || !xiaPayload.id) {
    console.warn('[xia] 鉴权失败：未登录或令牌无效', xiaReq.method, xiaReq.originalUrl);
    return xiaFail(xiaRes, 401, 401, '请先登录', null);
  }

  xiaReq.xiaUser = xiaPayload;
  return xiaNext();
}

/** 管理员校验：先登录（401），再校验 role（403） */
function xiaAdminMiddleware(xiaReq, xiaRes, xiaNext) {
  return xiaAuthMiddleware(xiaReq, xiaRes, function () {
    if (!xiaReq.xiaUser || xiaReq.xiaUser.role !== 'admin') {
      console.warn('[xia] 管理员鉴权失败：', xiaReq.xiaUser && xiaReq.xiaUser.username);
      return xiaFail(xiaRes, 403, 403, '无管理员权限', null);
    }
    return xiaNext();
  });
}

module.exports = { xiaAuthMiddleware, xiaAdminMiddleware };

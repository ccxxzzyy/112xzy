/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * AI 行程控制器：POST /api/ai/trip，参数校验、限流透传与降级结果返回。
 * 未登录也可使用（课程演示）；LLM 异常由服务层自动降级，不返回 500。
 */
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaGenerateTrip } = require('../services/ai');

const XIA_MESSAGE_MIN = 2;
const XIA_MESSAGE_MAX = 200;

/** 读取并校验可选的整数参数，未传返回 undefined */
function xiaReadRangeInt(xiaValue, xiaMin, xiaMax) {
  if (xiaValue === undefined || xiaValue === null || String(xiaValue).trim() === '') {
    return { ok: true, value: undefined };
  }
  const xiaNum = Number(xiaValue);
  if (!Number.isInteger(xiaNum) || xiaNum < xiaMin || xiaNum > xiaMax) {
    return { ok: false, value: null };
  }
  return { ok: true, value: xiaNum };
}

/** POST /api/ai/trip 生成 AI 行程 */
async function xiaPostTrip(xiaReq, xiaRes) {
  const xiaBody = xiaReq.body || {};
  const xiaMessage = String(xiaBody.message || '').trim();

  if (xiaMessage.length < XIA_MESSAGE_MIN || xiaMessage.length > XIA_MESSAGE_MAX) {
    return xiaFail(xiaRes, 400, 400, '请输入 2~200 字的行程需求', null);
  }

  const xiaDays = xiaReadRangeInt(xiaBody.days, 1, 7);
  if (!xiaDays.ok) {
    return xiaFail(xiaRes, 400, 400, 'days 需为 1~7 的整数', null);
  }

  const xiaPeople = xiaReadRangeInt(xiaBody.people, 1, 8);
  if (!xiaPeople.ok) {
    return xiaFail(xiaRes, 400, 400, 'people 需为 1~8 的整数', null);
  }

  const xiaBudget = xiaReadRangeInt(xiaBody.budget, 500, 50000);
  if (!xiaBudget.ok) {
    return xiaFail(xiaRes, 400, 400, 'budget 需为 500~50000 的整数', null);
  }

  try {
    const xiaData = await xiaGenerateTrip({
      message: xiaMessage,
      days: xiaDays.value,
      people: xiaPeople.value,
      budget: xiaBudget.value,
      ip: xiaReq.ip
    });

    console.log(
      '[xia] POST /api/ai/trip 完成：source=' + xiaData.source +
      ' cached=' + xiaData.cached + ' days=' + xiaData.days.length + ' ip=' + xiaReq.ip
    );
    return xiaOk(xiaRes, xiaData.offline ? '已生成离线行程' : '行程生成成功', xiaData);
  } catch (xiaErr) {
    if (xiaErr && (xiaErr.xiaCode === 429 || xiaErr.xiaHttpStatus === 429)) {
      console.warn('[xia] AI 行程限流：ip=' + xiaReq.ip);
      return xiaFail(xiaRes, 429, 429, xiaErr.message || '请求过于频繁，请稍后再试', null);
    }
    console.error('[xia] AI 行程生成异常：', xiaErr && xiaErr.message);
    return xiaFail(xiaRes, 500, 500, '行程服务暂时不可用，请稍后重试', null);
  }
}

module.exports = { xiaPostTrip };

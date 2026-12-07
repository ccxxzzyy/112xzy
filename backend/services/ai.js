/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * AI 行程管家服务：调用硅基流动 chat/completions 解析用户偏好（JSON 模式），
 * 结合行程算法生成逐日路线；支持指纹缓存、IP 限流与规则引擎降级。
 * 密钥仅从 backend/.env 读取，任何响应与日志都不输出完整密钥。
 */
const xiaCrypto = require('crypto');

const xiaPool = require('../config/xia_db');
const xiaPlanRoute = require('./route').xiaPlanRoute;
const xiaTimeToMinutes = require('./route').xiaTimeToMinutes;
const XIA_ROUTE_CONFIG = require('./route.config');
const { xiaSplitTags, xiaToNumber, xiaBayesScore } = require('../utils/xiaMapper');

const XIA_LLM_TIMEOUT_MS = 20000;
const XIA_LLM_MAX_TOKENS = 1400;
const XIA_RATE_LIMIT_MAX = 5;
const XIA_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const XIA_DEFAULT_LLM_URL = 'https://api.siliconflow.cn/v1/chat/completions';
const XIA_DEFAULT_LLM_MODEL = 'deepseek-ai/DeepSeek-V4-Flash';

const XIA_PREFERENCE_SYSTEM_PROMPT = [
  '你是「屿宿」海岛民宿平台的中文行程规划助手。',
  '请把用户的一段自然语言需求解析为 JSON，只输出 JSON，不要输出解释、注释或 Markdown 代码块。',
  'JSON 结构：{"days":3,"people":2,"budget":3000,"tags":[],"avoid":[],"islandSlug":"","summary":"","tips":[]}',
  '规则：',
  '1. days 为 1~7 的整数；people 为 1~8 的整数；budget 为 500~50000 的整数（单位元）。',
  '2. tags 与 avoid 只能从「日出、海景、浮潜、亲子、安静、美食、摄影、徒步、人文」中选择，不能出现其他词。',
  '3. 用户明确不喜欢或要求避开的内容放入 avoid；未提及则给空数组。',
  '4. islandSlug 只能取 huaniao（花鸟岛）、dongji（东极岛）、meizhou（湄洲岛）、gulangyu（鼓浪屿）、weizhou（涠洲岛）、shengsi（嵊泗列岛）之一，无法判断时给空字符串。',
  '5. summary 用不超过 60 字概括用户需求；tips 给 1~3 条中文出行建议。',
  '6. 未提及的数值使用默认值：days=3、people=2、budget=3000。'
].join('\n');

/** IP -> { count, resetAt } 内存限流表 */
const xiaRateStore = new Map();

/** 规则引擎：关键词 -> 标签 */
const XIA_TAG_WORDS = {
  日出: ['日出', '看太阳', '朝霞'],
  海景: ['海景', '看海', '海天', '大海', '海边'],
  浮潜: ['浮潜', '潜水', '珊瑚'],
  亲子: ['亲子', '孩子', '带娃', '小朋友', '小孩'],
  安静: ['安静', '清静', '清净', '别太吵', '不吵', '人少'],
  美食: ['美食', '海鲜', '小吃', '夜市', '好吃', '吃'],
  摄影: ['摄影', '拍照', '出片', '剪影'],
  徒步: ['徒步', '爬山', '栈道', '登山', '步道'],
  人文: ['人文', '历史', '文化', '渔村', '古建', '博物馆', '祖庙', '教堂']
};

/** 规则引擎：避让表达 */
const XIA_AVOID_RULES = [
  { tag: '徒步', pattern: /不(?:想|要|去|喜欢)?(?:徒步|爬山|登山)/ },
  { tag: '浮潜', pattern: /不(?:想|要|去|喜欢)?(?:浮潜|潜水)/ },
  { tag: '美食', pattern: /不(?:想|要|吃)?(?:海鲜|美食)/ },
  { tag: '日出', pattern: /不(?:想|看|要)?(?:日出|早起)/ },
  { tag: '亲子', pattern: /不带(?:孩子|娃)/ }
];

/** 按钮/文本中的岛屿关键字 */
const XIA_ISLAND_WORDS = [
  { slug: 'huaniao', words: ['花鸟'] },
  { slug: 'dongji', words: ['东极'] },
  { slug: 'meizhou', words: ['湄洲'] },
  { slug: 'gulangyu', words: ['鼓浪屿'] },
  { slug: 'weizhou', words: ['涠洲'] },
  { slug: 'shengsi', words: ['嵊泗'] }
];

const XIA_CN_DIGITS = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };

/** 限制整数范围 */
function xiaClampInt(xiaValue, xiaMin, xiaMax, xiaFallback) {
  const xiaNum = parseInt(xiaValue, 10);
  if (!Number.isFinite(xiaNum)) {
    return xiaFallback;
  }
  return Math.min(xiaMax, Math.max(xiaMin, xiaNum));
}

/** 中文字符数字转阿拉伯数字（支持 1~99） */
function xiaConvertChineseNumber(xiaText) {
  const xiaStr = String(xiaText || '');
  if (!xiaStr) {
    return NaN;
  }
  if (xiaStr === '十') {
    return 10;
  }
  if (xiaStr.charAt(0) === '十' && xiaStr.length === 2) {
    return 10 + (XIA_CN_DIGITS[xiaStr.charAt(1)] || 0);
  }
  if (xiaStr.charAt(1) === '十') {
    const xiaTens = XIA_CN_DIGITS[xiaStr.charAt(0)] || 0;
    const xiaRest = xiaStr.length >= 3 ? XIA_CN_DIGITS[xiaStr.charAt(2)] || 0 : 0;
    return xiaTens * 10 + xiaRest;
  }
  if (xiaStr.length === 1 && Object.prototype.hasOwnProperty.call(XIA_CN_DIGITS, xiaStr)) {
    return XIA_CN_DIGITS[xiaStr];
  }
  return NaN;
}

/** 仅保留允许的兴趣标签 */
function xiaFilterTags(xiaList) {
  if (!Array.isArray(xiaList)) {
    return [];
  }
  const xiaOut = [];
  xiaList.forEach(function (xiaTag) {
    const xiaText = String(xiaTag || '').trim();
    if (XIA_ROUTE_CONFIG.allowedTags.indexOf(xiaText) !== -1 && xiaOut.indexOf(xiaText) === -1) {
      xiaOut.push(xiaText);
    }
  });
  return xiaOut;
}

/** IP 限流：每分钟最多 5 次，超限抛 429 错误 */
function xiaCheckRateLimit(xiaIp) {
  const xiaKey = String(xiaIp || 'unknown');
  const xiaNow = Date.now();
  let xiaRecord = xiaRateStore.get(xiaKey);

  if (!xiaRecord || xiaRecord.resetAt <= xiaNow) {
    xiaRecord = { count: 0, resetAt: xiaNow + XIA_RATE_LIMIT_WINDOW_MS };
    xiaRateStore.set(xiaKey, xiaRecord);
  }

  xiaRecord.count += 1;

  if (xiaRateStore.size > 5000) {
    xiaRateStore.forEach(function (xiaItem, xiaId) {
      if (xiaItem.resetAt <= xiaNow) {
        xiaRateStore.delete(xiaId);
      }
    });
  }

  if (xiaRecord.count > XIA_RATE_LIMIT_MAX) {
    const xiaErr = new Error('请求过于频繁，请 1 分钟后再试');
    xiaErr.xiaHttpStatus = 429;
    xiaErr.xiaCode = 429;
    throw xiaErr;
  }
}

/** 测试辅助：清空限流表 */
function xiaResetRateLimit() {
  xiaRateStore.clear();
}

/** 从 LLM 文本中提取 JSON（兼容 Markdown 代码块包裹） */
function xiaExtractJson(xiaText) {
  let xiaStr = String(xiaText || '').trim();
  xiaStr = xiaStr.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const xiaStart = xiaStr.indexOf('{');
  const xiaEnd = xiaStr.lastIndexOf('}');
  if (xiaStart === -1 || xiaEnd === -1 || xiaEnd <= xiaStart) {
    throw new Error('LLM 返回内容不是合法 JSON');
  }
  return JSON.parse(xiaStr.slice(xiaStart, xiaEnd + 1));
}

/**
 * 调用大模型（OpenAI 兼容 chat/completions），20 秒超时，失败重试 1 次
 * @param {Array<object>} xiaMessages 消息数组
 * @returns {Promise<string>} 模型返回的文本内容
 */
async function xiaCallLlm(xiaMessages) {
  const xiaApiKey = String(process.env.LLM_API_KEY || '').trim();
  if (!xiaApiKey) {
    throw new Error('未配置 LLM_API_KEY');
  }

  const xiaUrl = String(process.env.LLM_API_URL || XIA_DEFAULT_LLM_URL).trim();
  const xiaModel = String(process.env.LLM_MODEL || XIA_DEFAULT_LLM_MODEL).trim();
  const xiaBody = {
    model: xiaModel,
    messages: xiaMessages,
    temperature: 0.6,
    max_tokens: XIA_LLM_MAX_TOKENS,
    response_format: { type: 'json_object' }
  };

  let xiaLastErr = null;
  for (let xiaAttempt = 0; xiaAttempt < 2; xiaAttempt += 1) {
    const xiaController = new AbortController();
    const xiaTimer = setTimeout(function () {
      xiaController.abort();
    }, XIA_LLM_TIMEOUT_MS);

    try {
      const xiaResp = await fetch(xiaUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + xiaApiKey
        },
        body: JSON.stringify(xiaBody),
        signal: xiaController.signal
      });
      clearTimeout(xiaTimer);

      if (!xiaResp.ok) {
        throw new Error('LLM 服务返回 HTTP ' + xiaResp.status);
      }

      const xiaJson = await xiaResp.json();
      const xiaContent =
        xiaJson && xiaJson.choices && xiaJson.choices[0] && xiaJson.choices[0].message
          ? xiaJson.choices[0].message.content
          : '';
      if (!xiaContent) {
        throw new Error('LLM 返回内容为空');
      }

      console.log('[xia] LLM 调用成功：model=' + xiaModel + ' 尝试=' + (xiaAttempt + 1));
      return String(xiaContent);
    } catch (xiaErr) {
      clearTimeout(xiaTimer);
      xiaLastErr = xiaErr;
      const xiaAborted = xiaErr && (xiaErr.name === 'AbortError' || xiaErr.code === 'ABORT_ERR');
      console.warn(
        '[xia] LLM 调用失败（第 ' + (xiaAttempt + 1) + ' 次）：',
        xiaAborted ? '请求超时' : xiaErr.message
      );
    }
  }

  throw xiaLastErr || new Error('LLM 调用失败');
}

/**
 * 解析用户偏好：调用 LLM 输出 JSON 并归一化
 * @param {string} xiaMessage 用户需求
 * @returns {Promise<object>} 归一化后的偏好
 */
async function xiaParsePreference(xiaMessage) {
  const xiaContent = await xiaCallLlm([
    { role: 'system', content: XIA_PREFERENCE_SYSTEM_PROMPT },
    { role: 'user', content: '用户需求：' + xiaMessage + '\n请输出 JSON。' }
  ]);
  const xiaRaw = xiaExtractJson(xiaContent);
  console.log('[xia] LLM 偏好解析结果：', JSON.stringify(xiaRaw));
  return xiaRaw;
}

/**
 * 规则解析偏好：正则提取天数/人数/预算，关键词匹配标签与避让标签
 * @param {string} xiaMessage 用户需求
 * @param {object} xiaFallback 默认值
 * @returns {object} 偏好
 */
function xiaRuleParsePreference(xiaMessage, xiaFallback) {
  const xiaText = String(xiaMessage || '');
  const xiaDefault = xiaFallback || {};

  let xiaDays = NaN;
  let xiaMatched = /(\d+)\s*(?:天|日)/.exec(xiaText);
  if (xiaMatched) {
    xiaDays = Number(xiaMatched[1]);
  } else {
    xiaMatched = /([一二两三四五六七])\s*天/.exec(xiaText);
    if (xiaMatched) {
      xiaDays = xiaConvertChineseNumber(xiaMatched[1]);
    }
  }

  let xiaPeople = NaN;
  xiaMatched = /(\d+)\s*(?:人|位|个人|口)/.exec(xiaText);
  if (xiaMatched) {
    xiaPeople = Number(xiaMatched[1]);
  } else if (/双人|情侣/.test(xiaText)) {
    xiaPeople = 2;
  } else {
    xiaMatched = /([一二两三四五六七八])\s*(?:人|位|个人|口)/.exec(xiaText);
    if (xiaMatched) {
      xiaPeople = xiaConvertChineseNumber(xiaMatched[1]);
    }
  }

  let xiaBudget = NaN;
  xiaMatched = /预算[^\d一二两三四五六七八九十]{0,4}(\d+(?:\.\d+)?)\s*(千|万)?/.exec(xiaText);
  if (xiaMatched) {
    xiaBudget = Number(xiaMatched[1]) * (xiaMatched[2] === '万' ? 10000 : xiaMatched[2] === '千' ? 1000 : 1);
  }
  if (!Number.isFinite(xiaBudget)) {
    xiaMatched = /(\d+(?:\.\d+)?)\s*(千|万)\s*(?:元|块)?/.exec(xiaText);
    if (xiaMatched) {
      xiaBudget = Number(xiaMatched[1]) * (xiaMatched[2] === '万' ? 10000 : 1000);
    }
  }
  if (!Number.isFinite(xiaBudget)) {
    xiaMatched = /([一二两三四五六七八九十]+)\s*千/.exec(xiaText);
    if (xiaMatched) {
      xiaBudget = xiaConvertChineseNumber(xiaMatched[1]) * 1000;
    }
  }
  if (!Number.isFinite(xiaBudget)) {
    xiaMatched = /(\d+)\s*(?:元|块)/.exec(xiaText);
    if (xiaMatched) {
      xiaBudget = Number(xiaMatched[1]);
    }
  }

  const xiaTags = [];
  Object.keys(XIA_TAG_WORDS).forEach(function (xiaTag) {
    const xiaHit = XIA_TAG_WORDS[xiaTag].some(function (xiaWord) {
      return xiaText.indexOf(xiaWord) !== -1;
    });
    if (xiaHit && xiaTags.indexOf(xiaTag) === -1) {
      xiaTags.push(xiaTag);
    }
  });

  const xiaAvoid = [];
  XIA_AVOID_RULES.forEach(function (xiaRule) {
    if (xiaRule.pattern.test(xiaText) && xiaAvoid.indexOf(xiaRule.tag) === -1) {
      xiaAvoid.push(xiaRule.tag);
    }
  });
  let xiaIslandSlug = '';
  XIA_ISLAND_WORDS.forEach(function (xiaIsland) {
    if (!xiaIslandSlug && xiaIsland.words.some(function (xiaWord) {
      return xiaText.indexOf(xiaWord) !== -1;
    })) {
      xiaIslandSlug = xiaIsland.slug;
    }
  });

  const xiaPreference = {
    days: xiaClampInt(xiaDays, 1, 7, xiaDefault.days || 3),
    people: xiaClampInt(xiaPeople, 1, 8, xiaDefault.people || 2),
    budget: xiaClampInt(xiaBudget, 500, 50000, xiaDefault.budget || 3000),
    tags: xiaTags,
    avoid: xiaAvoid,
    islandSlug: xiaIslandSlug,
    summary: xiaText.slice(0, 60),
    tips: []
  };

  console.log('[xia] 规则引擎解析偏好：', JSON.stringify(xiaPreference));
  return xiaPreference;
}

/**
 * 归一化偏好结构，保证字段类型与取值范围合法
 * @param {object} xiaRaw 原始偏好
 * @param {object} xiaFallback 默认值
 * @returns {object} 归一化偏好
 */
function xiaNormalizePreference(xiaRaw, xiaFallback) {
  const xiaInput = xiaRaw || {};
  const xiaDefault = xiaFallback || {};
  const xiaTips = Array.isArray(xiaInput.tips)
    ? xiaInput.tips
        .filter(function (xiaTip) {
          return typeof xiaTip === 'string' && xiaTip.trim();
        })
        .map(function (xiaTip) {
          return String(xiaTip).trim().slice(0, 80);
        })
        .slice(0, 4)
    : [];

  const xiaSlug = String(xiaInput.islandSlug || '').trim();
  const xiaAvoid = xiaFilterTags(xiaInput.avoid);
  const xiaTags = xiaFilterTags(xiaInput.tags).filter(function (xiaTag) {
    return xiaAvoid.indexOf(xiaTag) === -1;
  });

  return {
    days: xiaClampInt(xiaInput.days, 1, 7, xiaDefault.days || 3),
    people: xiaClampInt(xiaInput.people, 1, 8, xiaDefault.people || 2),
    budget: xiaClampInt(xiaInput.budget, 500, 50000, xiaDefault.budget || 3000),
    tags: xiaTags,
    avoid: xiaAvoid,
    islandSlug: XIA_ROUTE_CONFIG.islandSlugs.indexOf(xiaSlug) !== -1 ? xiaSlug : '',
    summary: String(xiaInput.summary || '').trim().slice(0, 120),
    tips: xiaTips
  };
}

/** 计算缓存指纹：sha256(规范化 message|days|people|budget) */
function xiaFingerprint(xiaMessage, xiaDays, xiaPeople, xiaBudget) {
  const xiaNormalized = String(xiaMessage || '')
    .trim()
    .replace(/\s+/g, ' ');
  const xiaSource = xiaNormalized + '|' + (xiaDays || '') + '|' + (xiaPeople || '') + '|' + (xiaBudget || '');
  return xiaCrypto.createHash('sha256').update(xiaSource, 'utf8').digest('hex');
}

/** 读取缓存（命中则 hit_count+1） */
async function xiaReadCache(xiaFingerprintValue) {
  const [xiaRows] = await xiaPool.query(
    'SELECT id, response_json, source FROM xia_ai_cache WHERE fingerprint = :fingerprint LIMIT 1',
    { fingerprint: xiaFingerprintValue }
  );

  if (xiaRows.length === 0) {
    return null;
  }

  let xiaData = null;
  try {
    xiaData = JSON.parse(xiaRows[0].response_json);
  } catch (xiaErr) {
    console.warn('[xia] 缓存 JSON 解析失败，忽略该缓存：', xiaErr.message);
    return null;
  }
  if (!xiaData || !Array.isArray(xiaData.days)) {
    return null;
  }

  await xiaPool.query('UPDATE xia_ai_cache SET hit_count = hit_count + 1 WHERE id = :id', {
    id: xiaRows[0].id
  });
  console.log('[xia] AI 行程缓存命中：fingerprint=' + xiaFingerprintValue.slice(0, 12) + '...');
  return xiaData;
}

/** 写入或更新缓存 */
async function xiaWriteCache(xiaFingerprintValue, xiaMessage, xiaData, xiaSource) {
  try {
    await xiaPool.query(
      `INSERT INTO xia_ai_cache (fingerprint, prompt_text, response_json, source, hit_count)
       VALUES (:fingerprint, :promptText, :responseJson, :source, 1)
       ON DUPLICATE KEY UPDATE response_json = VALUES(response_json),
                               source = VALUES(source),
                               updated_at = CURRENT_TIMESTAMP`,
      {
        fingerprint: xiaFingerprintValue,
        promptText: String(xiaMessage || '').slice(0, 500),
        responseJson: JSON.stringify(xiaData),
        source: xiaSource
      }
    );
  } catch (xiaErr) {
    console.error('[xia] 写入 AI 缓存失败：', xiaErr.message);
  }
}

/** 查询海岛（slug 不存在时回退默认岛屿或排序第一的岛屿） */
async function xiaLoadIsland(xiaSlug) {
  const xiaSlugText = String(xiaSlug || '').trim();
  if (xiaSlugText) {
    const [xiaRows] = await xiaPool.query(
      'SELECT id, slug, name, cover FROM xia_island WHERE slug = :slug AND deleted = 0 LIMIT 1',
      { slug: xiaSlugText }
    );
    if (xiaRows.length > 0) {
      return xiaRows[0];
    }
  }

  const [xiaDefaultRows] = await xiaPool.query(
    'SELECT id, slug, name, cover FROM xia_island WHERE slug = :slug AND deleted = 0 LIMIT 1',
    { slug: XIA_ROUTE_CONFIG.defaultIslandSlug }
  );
  if (xiaDefaultRows.length > 0) {
    return xiaDefaultRows[0];
  }

  const [xiaFallbackRows] = await xiaPool.query(
    'SELECT id, slug, name, cover FROM xia_island WHERE deleted = 0 ORDER BY sort_order ASC, id ASC LIMIT 1'
  );
  return xiaFallbackRows[0] || null;
}

/** 查询海岛在线游玩点 */
async function xiaLoadSpots(xiaIslandId) {
  const [xiaRows] = await xiaPool.query(
    `SELECT s.*, i.name AS island_name
     FROM xia_spot s
     JOIN xia_island i ON i.id = s.island_id
     WHERE s.island_id = :islandId AND s.deleted = 0 AND s.status = 'online'
     ORDER BY s.id ASC`,
    { islandId: xiaIslandId }
  );
  return xiaRows;
}

/** 查询海岛在线民宿 */
async function xiaLoadHomestays(xiaIslandId) {
  const [xiaRows] = await xiaPool.query(
    `SELECT h.*, i.name AS island_name
     FROM xia_homestay h
     JOIN xia_island i ON i.id = h.island_id
     WHERE h.island_id = :islandId AND h.deleted = 0 AND h.status = 'online'
     ORDER BY h.id ASC`,
    { islandId: xiaIslandId }
  );
  return xiaRows;
}

/** 取贝叶斯平均分最高的 3 家民宿作为推荐卡片 */
function xiaBuildHomestayCards(xiaRows) {
  const xiaSorted = xiaRows.slice().sort(function (xiaA, xiaB) {
    return (
      xiaBayesScore(xiaB.rating, xiaB.review_count) - xiaBayesScore(xiaA.rating, xiaA.review_count) ||
      Number(xiaB.review_count) - Number(xiaA.review_count)
    );
  });

  return xiaSorted.slice(0, 3).map(function (xiaRow) {
    return {
      id: xiaRow.id,
      name: xiaRow.name,
      cover: xiaRow.cover,
      price: xiaToNumber(xiaRow.price),
      maxGuests: xiaToNumber(xiaRow.max_guests),
      rating: xiaToNumber(xiaRow.rating),
      reviewCount: xiaToNumber(xiaRow.review_count),
      tags: xiaSplitTags(xiaRow.tags),
      islandName: xiaRow.island_name || ''
    };
  });
}

/**
 * 校验算法输出：spotId 白名单、开放时间窗、跨天去重；非法点剔除并计入 adjusted
 * @param {object} xiaPlan 算法结果
 * @param {object} xiaSpotMap id -> 游玩点行
 * @returns {{days:Array, adjusted:number}}
 */
function xiaValidatePlan(xiaPlan, xiaSpotMap) {
  let xiaAdjusted = 0;
  const xiaSeen = new Set();

  const xiaDays = xiaPlan.days.map(function (xiaDay) {
    const xiaItems = [];
    xiaDay.items.forEach(function (xiaItem) {
      const xiaSpot = xiaSpotMap[xiaItem.spotId];
      if (!xiaSpot) {
        xiaAdjusted += 1;
        return;
      }
      if (xiaSeen.has(xiaItem.spotId)) {
        xiaAdjusted += 1;
        return;
      }

      const xiaOpen = xiaTimeToMinutes(xiaSpot.open_time || xiaSpot.openTime);
      const xiaClose = xiaTimeToMinutes(xiaSpot.close_time || xiaSpot.closeTime);
      const xiaStart = xiaTimeToMinutes(xiaItem.startTime);
      const xiaEnd = xiaTimeToMinutes(xiaItem.endTime);
      if (xiaStart < xiaOpen || xiaEnd > xiaClose) {
        xiaAdjusted += 1;
        return;
      }

      xiaSeen.add(xiaItem.spotId);
      xiaItems.push(xiaItem);
    });

    return {
      day: xiaDay.day,
      theme: xiaItems.length > 0 ? xiaDay.theme : '自由活动',
      startTime: xiaDay.startTime,
      endTime: xiaDay.endTime,
      totalDuration: xiaDay.totalDuration,
      distanceKm: xiaDay.distanceKm,
      items: xiaItems
    };
  });

  return { days: xiaDays, adjusted: xiaAdjusted };
}

/** 组装出行建议 */
function xiaBuildTips(xiaPreference) {
  const xiaTips = (xiaPreference.tips || []).slice();
  if (xiaTips.length === 0) {
    xiaTips.push('已自动避开 12:00-13:00 午餐时段，每天最多安排 5 个游玩点');
    xiaTips.push('门票总花费不超过预算的 40%，可结合当天体力灵活删减');
    xiaTips.push('海岛天气多变，出发前请确认航班与船班时刻');
  }
  return xiaTips.slice(0, 4);
}

/**
 * 生成 AI 行程（主流程）
 * @param {object} xiaOptions
 * @param {string} xiaOptions.message 用户需求
 * @param {number} [xiaOptions.days] 天数（显式传入优先）
 * @param {number} [xiaOptions.people] 人数
 * @param {number} [xiaOptions.budget] 预算
 * @param {string} [xiaOptions.ip] 客户端 IP（限流用）
 * @returns {Promise<object>} 行程结果
 */
async function xiaGenerateTrip(xiaOptions) {
  const xiaOpts = xiaOptions || {};
  const xiaMessage = String(xiaOpts.message || '').trim();

  const xiaFingerprintValue = xiaFingerprint(xiaMessage, xiaOpts.days, xiaOpts.people, xiaOpts.budget);
  const xiaCached = await xiaReadCache(xiaFingerprintValue);
  if (xiaCached) {
    return Object.assign({}, xiaCached, {
      cached: true,
      offline: xiaCached.source === 'rule+algo'
    });
  }

  xiaCheckRateLimit(xiaOpts.ip);

  const xiaFallback = {
    days: xiaClampInt(xiaOpts.days, 1, 7, 3),
    people: xiaClampInt(xiaOpts.people, 1, 8, 2),
    budget: xiaClampInt(xiaOpts.budget, 500, 50000, 3000)
  };

  let xiaSource = 'llm';
  let xiaRawPreference = null;

  if (String(process.env.LLM_API_KEY || '').trim()) {
    try {
      xiaRawPreference = await xiaParsePreference(xiaMessage);
    } catch (xiaErr) {
      console.warn('[xia] LLM 偏好解析失败，降级规则引擎：', xiaErr.message);
      xiaRawPreference = null;
    }
  } else {
    console.log('[xia] 未配置 LLM_API_KEY，直接使用规则引擎');
  }

  if (!xiaRawPreference) {
    xiaSource = 'rule';
    xiaRawPreference = xiaRuleParsePreference(xiaMessage, xiaFallback);
  }

  const xiaPreference = xiaNormalizePreference(xiaRawPreference, xiaFallback);

  // 显式请求参数优先于解析结果
  if (xiaOpts.days !== undefined && xiaOpts.days !== null) {
    xiaPreference.days = xiaClampInt(xiaOpts.days, 1, 7, xiaPreference.days);
  }
  if (xiaOpts.people !== undefined && xiaOpts.people !== null) {
    xiaPreference.people = xiaClampInt(xiaOpts.people, 1, 8, xiaPreference.people);
  }
  if (xiaOpts.budget !== undefined && xiaOpts.budget !== null) {
    xiaPreference.budget = xiaClampInt(xiaOpts.budget, 500, 50000, xiaPreference.budget);
  }

  const xiaIsland = await xiaLoadIsland(xiaPreference.islandSlug);
  if (!xiaIsland) {
    throw new Error('暂无可用的海岛数据');
  }

  const xiaSpotRows = await xiaLoadSpots(xiaIsland.id);
  const xiaHomestayRows = await xiaLoadHomestays(xiaIsland.id);
  const xiaStart = xiaHomestayRows.length > 0 ? xiaHomestayRows[0] : null;

  const xiaPlan = xiaPlanRoute({
    spots: xiaSpotRows,
    days: xiaPreference.days,
    people: xiaPreference.people,
    budget: xiaPreference.budget,
    tags: xiaPreference.tags,
    avoid: xiaPreference.avoid,
    startLat: xiaStart ? xiaToNumber(xiaStart.latitude) : null,
    startLng: xiaStart ? xiaToNumber(xiaStart.longitude) : null,
    homestay: xiaStart
  });

  const xiaSpotMap = {};
  xiaSpotRows.forEach(function (xiaRow) {
    xiaSpotMap[xiaRow.id] = xiaRow;
  });
  const xiaValidated = xiaValidatePlan(xiaPlan, xiaSpotMap);

  const xiaSourceText = xiaSource + '+algo';
  const xiaResult = {
    preference: xiaPreference,
    days: xiaValidated.days,
    homestays: xiaBuildHomestayCards(xiaHomestayRows),
    source: xiaSourceText,
    adjusted: xiaValidated.adjusted,
    tips: xiaBuildTips(xiaPreference),
    offline: xiaSource === 'rule',
    cached: false
  };

  await xiaWriteCache(xiaFingerprintValue, xiaMessage, xiaResult, xiaSource);

  console.log(
    '[xia] AI 行程生成完成：island=' + xiaIsland.name + ' source=' + xiaSourceText +
    ' days=' + xiaPreference.days + ' adjusted=' + xiaValidated.adjusted
  );

  return xiaResult;
}

module.exports = {
  xiaCallLlm,
  xiaParsePreference,
  xiaRuleParsePreference,
  xiaNormalizePreference,
  xiaGenerateTrip,
  xiaCheckRateLimit,
  xiaResetRateLimit,
  xiaExtractJson,
  xiaFingerprint
};

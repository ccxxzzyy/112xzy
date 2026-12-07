/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 字段映射工具：把数据库 snake_case 行记录转换为前端约定的 camelCase 结构，
 * 并负责 JSON 字符串、逗号标签、DECIMAL 字符串等类型转换。
 */

/** 解析 JSON 数组字符串，非法内容返回空数组 */
function xiaParseJsonArray(xiaText) {
  if (!xiaText) {
    return [];
  }
  if (Array.isArray(xiaText)) {
    return xiaText;
  }
  try {
    const xiaParsed = JSON.parse(xiaText);
    return Array.isArray(xiaParsed) ? xiaParsed : [];
  } catch (xiaErr) {
    return [];
  }
}

/** 拆分逗号分隔的标签字符串 */
function xiaSplitTags(xiaText) {
  if (!xiaText) {
    return [];
  }
  if (Array.isArray(xiaText)) {
    return xiaText;
  }
  return String(xiaText)
    .split(',')
    .map(function (xiaItem) {
      return xiaItem.trim();
    })
    .filter(Boolean);
}

/** 安全转数字（mysql2 的 DECIMAL 默认返回字符串） */
function xiaToNumber(xiaValue, xiaFallback) {
  const xiaNum = Number(xiaValue);
  if (Number.isFinite(xiaNum)) {
    return xiaNum;
  }
  return xiaFallback === undefined ? 0 : xiaFallback;
}

/** TIME 字段裁剪为 HH:mm */
function xiaSliceTime(xiaValue) {
  if (!xiaValue) {
    return '';
  }
  return String(xiaValue).slice(0, 5);
}

/** 贝叶斯平均分：(RC/(RC+10))*rating + (10/(RC+10))*4.3 */
function xiaBayesScore(xiaRating, xiaReviewCount) {
  const xiaRatingNum = xiaToNumber(xiaRating);
  const xiaCountNum = xiaToNumber(xiaReviewCount);
  const xiaScore = (xiaCountNum / (xiaCountNum + 10)) * xiaRatingNum + (10 / (xiaCountNum + 10)) * 4.3;
  return Number(xiaScore.toFixed(3));
}

/** 民宿列表卡片 */
function xiaMapHomestayCard(xiaRow) {
  return {
    id: xiaRow.id,
    name: xiaRow.name,
    cover: xiaRow.cover,
    islandId: xiaRow.island_id,
    islandName: xiaRow.island_name || null,
    price: xiaToNumber(xiaRow.price),
    maxGuests: xiaToNumber(xiaRow.max_guests),
    bedrooms: xiaToNumber(xiaRow.bedrooms),
    beds: xiaToNumber(xiaRow.beds),
    rating: xiaToNumber(xiaRow.rating),
    reviewCount: xiaToNumber(xiaRow.review_count),
    bayesScore: xiaBayesScore(xiaRow.rating, xiaRow.review_count),
    tags: xiaSplitTags(xiaRow.tags),
    facilities: xiaParseJsonArray(xiaRow.facilities),
    address: xiaRow.address
  };
}

/** 游玩点 */
function xiaMapSpot(xiaRow) {
  return {
    id: xiaRow.id,
    name: xiaRow.name,
    islandId: xiaRow.island_id,
    islandName: xiaRow.island_name || null,
    category: xiaRow.category,
    cover: xiaRow.cover,
    openTime: xiaSliceTime(xiaRow.open_time),
    closeTime: xiaSliceTime(xiaRow.close_time),
    durationMin: xiaToNumber(xiaRow.duration_min),
    ticketPrice: xiaToNumber(xiaRow.ticket_price),
    latitude: xiaToNumber(xiaRow.latitude),
    longitude: xiaToNumber(xiaRow.longitude),
    description: xiaRow.description
  };
}

/** 评价 */
function xiaMapReview(xiaRow) {
  return {
    id: xiaRow.id,
    rating: xiaToNumber(xiaRow.rating),
    content: xiaRow.content,
    createdAt: xiaRow.created_at,
    username: xiaRow.username || '匿名用户',
    avatar: xiaRow.avatar || '/images/ui/ui-avatar.svg'
  };
}

module.exports = {
  xiaParseJsonArray,
  xiaSplitTags,
  xiaToNumber,
  xiaSliceTime,
  xiaBayesScore,
  xiaMapHomestayCard,
  xiaMapSpot,
  xiaMapReview
};

/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 行程算法配置：每日时间窗、每日上限、移动速度与缓冲、门票预算比例、
 * 标签体系、游玩点分类到兴趣标签的映射、关键词到标签的映射与排序权重。
 */
const XIA_ROUTE_CONFIG = {
  // 每日时间窗（HH:mm）
  dayStart: '08:30',
  lunchStart: '12:00',
  lunchEnd: '13:00',
  dayEnd: '18:30',

  // 每日约束
  maxDayMinutes: 630,
  maxSpotsPerDay: 5,

  // 默认岛屿（无法识别用户意图时使用）
  defaultIslandSlug: 'huaniao',
  islandSlugs: ['huaniao', 'dongji', 'meizhou', 'gulangyu', 'weizhou', 'shengsi'],

  // 移动时间估算：距离 / 25km/h * 60 + 15 分钟缓冲
  speedKmh: 25,
  travelBufferMinutes: 15,

  // 门票预算上限：不超过总预算的 40%
  budgetTicketRatio: 0.4,

  // 参数范围
  maxDays: 7,
  maxPeople: 8,
  minBudget: 500,
  maxBudget: 50000,

  // 排序权重：标签匹配权重 / (游玩时长 + 移动时间)
  weights: {
    base: 1,
    tagMatch: 3
  },

  // 允许的兴趣标签（与前端约定的 9 个标签保持一致）
  allowedTags: ['日出', '海景', '浮潜', '亲子', '安静', '美食', '摄影', '徒步', '人文'],

  // 游玩点分类 -> 兴趣标签
  categoryTags: {
    lighthouse: ['摄影', '人文'],
    beach: ['亲子', '海景'],
    snorkel: ['浮潜', '海景'],
    viewpoint: ['日出', '摄影', '海景'],
    village: ['人文', '美食'],
    museum: ['人文', '安静'],
    pier: ['美食', '人文'],
    market: ['美食', '人文'],
    church: ['人文', '摄影', '安静'],
    temple: ['人文', '安静', '摄影']
  },

  // 分类中文名（用于推荐理由）
  categoryNames: {
    lighthouse: '灯塔',
    beach: '沙滩',
    snorkel: '浮潜点',
    viewpoint: '观景平台',
    village: '渔村',
    museum: '博物馆',
    pier: '码头',
    market: '市集',
    church: '教堂',
    temple: '庙宇'
  },

  // 名称/简介关键词 -> 兴趣标签（补充分类映射）
  tagKeywords: [
    { tag: '日出', words: ['日出', '朝霞', '看太阳'] },
    { tag: '海景', words: ['海景', '观海', '海天一线'] },
    { tag: '浮潜', words: ['浮潜', '潜水', '珊瑚', '礁石滩'] },
    { tag: '亲子', words: ['亲子', '戏水', '儿童', '沙滩'] },
    { tag: '安静', words: ['安静', '清静', '清净', '禅'] },
    { tag: '美食', words: ['美食', '海鲜', '渔获', '小吃', '市场', '夜市', '面'] },
    { tag: '摄影', words: ['摄影', '拍照', '剪影', '日落', '观景', '灯塔', '绝壁'] },
    { tag: '徒步', words: ['徒步', '栈道', '古道', '登山', '步道', '山路'] },
    { tag: '人文', words: ['人文', '历史', '文化', '渔村', '石屋', '祖庙', '教堂', '博物馆'] }
  ]
};

module.exports = XIA_ROUTE_CONFIG;

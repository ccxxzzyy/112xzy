﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿﻿/*
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 数据库初始化与种子数据脚本（幂等，可重复执行）
 *   1) 连接 MySQL（不带 database），创建 xia_island_stay（utf8mb4 / utf8mb4_unicode_ci）
 *   2) 再连接该库，DROP 后重建 7 张 xia_ 前缀表（课程演示库，允许重建）
 *   3) 写入种子数据：6 海岛 / 48 民宿 / 60 游玩点 / 12 用户 / 120 订单 / 200 评价 / 8 AI 缓存
 *   4) 校验各表行数，并生成 backend/xia_database.md（可独立重建数据库的完整 SQL）
 *
 * 运行方式：cd backend && node seed/xia_seed.js
 */
const xiaFs = require('fs');
const xiaPath = require('path');
const xiaCrypto = require('crypto');
const xiaDotenv = require('dotenv');
const xiaMysql = require('mysql2/promise');

xiaDotenv.config({ path: xiaPath.join(__dirname, '..', '.env') });

const xiaDbName = process.env.DB_NAME || 'xia_island_stay';
const xiaDocPath = xiaPath.join(__dirname, '..', 'xia_database.md');

/* ============================ 通用工具函数 ============================ */

// 固定种子的伪随机数（mulberry32），保证每次运行生成同一批演示数据
let xiaRandState = 20261207;
function xiaRand() {
  xiaRandState |= 0;
  xiaRandState = (xiaRandState + 0x6d2b79f5) | 0;
  let xiaT = Math.imul(xiaRandState ^ (xiaRandState >>> 15), 1 | xiaRandState);
  xiaT = (xiaT + Math.imul(xiaT ^ (xiaT >>> 7), 61 | xiaT)) ^ xiaT;
  return ((xiaT ^ (xiaT >>> 14)) >>> 0) / 4294967296;
}

function xiaRandInt(xiaMin, xiaMax) {
  return xiaMin + Math.floor(xiaRand() * (xiaMax - xiaMin + 1));
}

function xiaPick(xiaArr) {
  return xiaArr[xiaRandInt(0, xiaArr.length - 1)];
}

function xiaPad2(xiaNum) {
  return String(xiaNum).padStart(2, '0');
}

function xiaFmtDate(xiaDate) {
  return `${xiaDate.getFullYear()}-${xiaPad2(xiaDate.getMonth() + 1)}-${xiaPad2(xiaDate.getDate())}`;
}

function xiaFmtDateTime(xiaDate) {
  return `${xiaFmtDate(xiaDate)} ${xiaPad2(xiaDate.getHours())}:${xiaPad2(xiaDate.getMinutes())}:${xiaPad2(xiaDate.getSeconds())}`;
}

function xiaAddDays(xiaDate, xiaDays) {
  const xiaNext = new Date(xiaDate.getTime());
  xiaNext.setDate(xiaNext.getDate() + xiaDays);
  return xiaNext;
}

// SQL 字面量转义：字符串统一单引号包裹，反斜杠与引号转义，null/undefined 输出 NULL
function xiaSqlValue(xiaValue) {
  if (xiaValue === null || xiaValue === undefined) return 'NULL';
  if (typeof xiaValue === 'number') return String(xiaValue);
  return `'${String(xiaValue)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "''")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')}'`;
}

// 批量 INSERT 语句（多行 VALUES，便于阅读与导入）
function xiaBuildInsert(xiaTable, xiaColumns, xiaRows) {
  const xiaLines = xiaRows.map((xiaRow) => `  (${xiaRow.map(xiaSqlValue).join(', ')})`);
  return `INSERT INTO ${xiaTable} (${xiaColumns.join(', ')}) VALUES\n${xiaLines.join(',\n')};`;
}

/**
 * 生成密码哈希，格式 `salt:hash`
 * salt：16 字节随机数的 hex（32 字符）
 * hash：scryptSync(password, salt, 64) 的 hex（128 字符），与后端鉴权实现保持一致
 */
function xiaHashPassword(xiaPlain) {
  const xiaSalt = xiaCrypto.randomBytes(16).toString('hex');
  const xiaHash = xiaCrypto.scryptSync(xiaPlain, xiaSalt, 64).toString('hex');
  return `${xiaSalt}:${xiaHash}`;
}

/* ============================ 静态业务数据 ============================ */

// 海岛基础数据（经纬度仅用于推导民宿/游玩点坐标，不入库）
const xiaIslands = [
  {
    slug: 'huaniao',
    name: '花鸟岛',
    summary: '舟山最东端的灯塔海岛，蓝白渔村与荧光海闻名',
    description:
      '花鸟岛位于舟山群岛最东端，因形似展翅的海鸟而得名。岛上百年灯塔、蓝白渔村与夏季荧光海是三大招牌，环岛公路适合骑行看日出，渔家海鲜面是本地人推荐的早餐。',
    cover: '/images/photos/island/island-huaniao.jpg',
    tags: '灯塔,荧光海,蓝白渔村,日出',
    season: '5-10月',
    lat: 30.86,
    lng: 122.67,
    villages: ['南岙村', '北岙村', '前坑湾']
  },
  {
    slug: 'dongji',
    name: '东极岛',
    summary: '大陆最东端住人岛群，看中国最早的海上日出',
    description:
      '东极岛由庙子湖、青浜、东福山等岛屿组成，是中国大陆最东端的住人岛群。渔村石屋依山而建，海上日出与海钓体验吸引大量年轻游客，夏夜还能看到满天星河。',
    cover: '/images/photos/island/island-dongji.jpg',
    tags: '海上日出,渔村,海钓,石屋',
    season: '4-11月',
    lat: 30.12,
    lng: 122.68,
    villages: ['庙子湖村', '青浜村', '东福山村']
  },
  {
    slug: 'meizhou',
    name: '湄洲岛',
    summary: '妈祖文化发源地，沙滩与祈福之旅兼具',
    description:
      '湄洲岛是妈祖文化的发源地，祖庙香火终年鼎盛。黄金沙滩、鹅尾神石园与莲池澳海湾组成完整的海岛度假动线，春秋两季气候温和，适合带长辈一起祈福出游。',
    cover: '/images/photos/island/island-meizhou.jpg',
    tags: '妈祖文化,沙滩,亲子,祈福',
    season: '3-11月',
    lat: 25.04,
    lng: 119.11,
    villages: ['宫下村', '莲池村', '鹅尾村']
  },
  {
    slug: 'gulangyu',
    name: '鼓浪屿',
    summary: '世界文化遗产小岛，万国建筑与钢琴之乡',
    description:
      '鼓浪屿是世界文化遗产岛屿，万国建筑与钢琴文化交织。小巷、老别墅与港仔后沙滩步行即可串联，全天禁止机动车通行，适合慢节奏漫游与拍照。',
    cover: '/images/photos/island/island-gulangyu.jpg',
    tags: '世界遗产,老别墅,钢琴,漫步',
    season: '全年',
    lat: 24.45,
    lng: 118.06,
    villages: ['龙头路', '内厝澳', '港仔后']
  },
  {
    slug: 'weizhou',
    name: '涠洲岛',
    summary: '中国最年轻的火山岛，潜水与日落胜地',
    description:
      '涠洲岛是中国最年轻的火山岛，鳄鱼山火山口、滴水丹屏与五彩滩构成独特地貌。海水能见度高，浮潜与出海看日落是必体验项目，岛上香蕉与海鲜价格实在。',
    cover: '/images/photos/island/island-weizhou.jpg',
    tags: '火山地貌,潜水,日落,珊瑚',
    season: '4-11月',
    lat: 21.04,
    lng: 109.12,
    villages: ['南湾村', '滴水村', '石螺口']
  },
  {
    slug: 'shengsi',
    name: '嵊泗列岛',
    summary: '沙滩与贻贝养殖群岛，渔港烟火气浓',
    description:
      '嵊泗列岛由泗礁、枸杞、嵊山等岛屿组成，基湖沙滩沙质细腻。贻贝养殖、渔港夜景与东崖绝壁日出是标志性体验，从上海坐船约两小时即可抵达。',
    cover: '/images/photos/island/island-shengsi.jpg',
    tags: '沙滩,贻贝,渔港,绝壁',
    season: '6-9月',
    lat: 30.73,
    lng: 122.45,
    villages: ['基湖村', '泗礁山', '南长涂']
  }
];

// 每岛 8 家民宿名称
const xiaHomestayNames = {
  huaniao: [
    '花鸟·灯塔海景民宿',
    '花鸟·蓝白渔家小院',
    '花鸟·荧光海星空民宿',
    '花鸟·礁石听涛民宿',
    '花鸟·灯塔咖啡民宿',
    '花鸟·南岙渔家乐',
    '花鸟·海雾山居民宿',
    '花鸟·灯塔日落海宿'
  ],
  dongji: [
    '东极·日出渔村民宿',
    '东极·庙子湖海景小筑',
    '东极·青浜岛礁民宿',
    '东极·渔火星空民宿',
    '东极·海钓主题民宿',
    '东极·后沙洋沙滩民宿',
    '东极·极地日出观景房',
    '东极·渔港晚风民宿'
  ],
  meizhou: [
    '湄洲·妈祖庙前民宿',
    '湄洲·莲池澳海景民宿',
    '湄洲·黄金沙滩小筑',
    '湄洲·鹅尾神石民宿',
    '湄洲·渔村时光民宿',
    '湄洲·潮音洞边民宿',
    '湄洲·海岛亲子民宿',
    '湄洲·海祭广场民宿'
  ],
  gulangyu: [
    '鼓浪屿·日光岩下老别墅',
    '鼓浪屿·菽庄花园民宿',
    '鼓浪屿·钢琴博物馆小筑',
    '鼓浪屿·龙头路海景民宿',
    '鼓浪屿·皓月园听涛房',
    '鼓浪屿·万国建筑民宿',
    '鼓浪屿·港仔后沙滩民宿',
    '鼓浪屿·内厝澳文艺小院'
  ],
  weizhou: [
    '涠洲·鳄鱼山火山民宿',
    '涠洲·滴水丹屏海景房',
    '涠洲·五彩滩日出民宿',
    '涠洲·石螺口潜水民宿',
    '涠洲·天主教堂老宅民宿',
    '涠洲·贝壳沙滩小筑',
    '涠洲·暮崖日落民宿',
    '涠洲·南湾渔港民宿'
  ],
  shengsi: [
    '嵊泗·基湖沙滩民宿',
    '嵊泗·枸杞岛贻贝小屋',
    '嵊泗·嵊山岛渔家民宿',
    '嵊泗·南长涂沙滩房',
    '嵊泗·六井潭灯塔民宿',
    '嵊泗·东崖绝壁观景房',
    '嵊泗·黄龙岛石头房',
    '嵊泗·泗礁山顶海景民宿'
  ]
};

// 民宿标签池与设施池
const xiaHomestayTagPool = ['海景', '日出', '亲子', '浮潜', '安静', '近沙滩', '宠物友好', '渔村体验', '露台', '日落', '海钓', '拍照'];
const xiaFacilityPool = ['独立卫浴', '空调', 'WiFi', '海景露台', '早餐', '24小时热水', '吹风机', '投影仪', '公用厨房', '免费停车'];
const xiaHomestayPricePool = [268, 328, 388, 428, 468, 528, 588, 668, 728, 828, 888, 968, 1088, 1188, 1288];
const xiaHomestayReviewPool = [3, 4, 6, 9, 13, 18, 25, 33, 42, 55, 68, 82, 96, 110, 128];
const xiaHomestayDescTpl = [
  '与海滩步行 5 分钟可达，房间带独立海景露台，清晨在阳台就能看到日出。',
  '由老渔家石屋改造，保留木梁与藤编家具，院内可烧烤，老板会带客人赶海。',
  '位于渔村高处，视野开阔无遮挡，夜里能看到整片渔火，适合安静度假。',
  '主打亲子房型，配儿童洗漱用品与小帐篷，早餐是现做的海鲜面。',
  '紧邻码头，出行方便，房间隔音做了加强，浅色原木风格，适合短期停留。',
  '带海景露台与公共客厅，可预约浮潜与出海项目，管家会推荐当日渔获。'
];

// 每岛 10 个游玩点（名称 + 分类）
const xiaSpotNames = {
  huaniao: [
    ['花鸟灯塔', 'lighthouse'],
    ['南岙沙滩', 'beach'],
    ['荧光海观景台', 'viewpoint'],
    ['花鸟渔村', 'village'],
    ['灯塔博物馆', 'museum'],
    ['北岙礁石滩', 'snorkel'],
    ['前坑湾浮潜点', 'snorkel'],
    ['花鸟日出平台', 'viewpoint'],
    ['渔民码头', 'pier'],
    ['海岛海鲜市集', 'market']
  ],
  dongji: [
    ['庙子湖灯塔', 'lighthouse'],
    ['东极日出观景台', 'viewpoint'],
    ['青浜岛沙滩', 'beach'],
    ['后沙洋海滩', 'beach'],
    ['东极渔村', 'village'],
    ['海钓码头', 'pier'],
    ['青浜浮潜点', 'snorkel'],
    ['东福山岛', 'village'],
    ['极地海上市集', 'market'],
    ['东海渔场海鲜街', 'market']
  ],
  meizhou: [
    ['妈祖祖庙', 'temple'],
    ['黄金沙滩', 'beach'],
    ['鹅尾神石园', 'viewpoint'],
    ['莲池澳沙滩', 'beach'],
    ['潮音洞', 'viewpoint'],
    ['妈祖文化园', 'museum'],
    ['湄洲渔村', 'village'],
    ['湄洲浮潜区', 'snorkel'],
    ['宫下码头', 'pier'],
    ['湄洲海鲜市场', 'market']
  ],
  gulangyu: [
    ['日光岩', 'viewpoint'],
    ['菽庄花园', 'viewpoint'],
    ['钢琴博物馆', 'museum'],
    ['皓月园', 'viewpoint'],
    ['港仔后沙滩', 'beach'],
    ['龙头路商业街', 'market'],
    ['内厝澳老别墅群', 'village'],
    ['鼓浪石码头', 'pier'],
    ['郑成功雕像', 'viewpoint'],
    ['大德记沙滩', 'beach']
  ],
  weizhou: [
    ['鳄鱼山火山公园', 'viewpoint'],
    ['滴水丹屏', 'viewpoint'],
    ['五彩滩', 'beach'],
    ['石螺口海滩', 'beach'],
    ['涠洲天主教堂', 'church'],
    ['贝壳沙滩', 'beach'],
    ['南湾渔港', 'pier'],
    ['暮崖日落点', 'viewpoint'],
    ['涠洲渔村', 'village'],
    ['猪仔岭浮潜区', 'snorkel']
  ],
  shengsi: [
    ['基湖沙滩', 'beach'],
    ['六井潭灯塔', 'lighthouse'],
    ['东崖绝壁', 'viewpoint'],
    ['枸杞贻贝养殖区', 'village'],
    ['嵊山中心渔港', 'pier'],
    ['南长涂沙滩', 'beach'],
    ['黄龙岛石屋群', 'village'],
    ['泗礁山观景台', 'viewpoint'],
    ['泗礁浮潜点', 'snorkel'],
    ['嵊泗海鲜市场', 'market']
  ]
};

// 游玩点分类 → 开放时间、建议时长、门票与描述尾句
const xiaSpotMeta = {
  lighthouse: { open: '06:00:00', close: '18:00:00', duration: 75, ticket: 30, suffix: '：白色塔身矗立在礁岩之上，是看日落、拍剪影的必到之处，登塔需沿石阶步行约十分钟。' },
  beach: { open: '08:00:00', close: '18:00:00', duration: 150, ticket: 0, suffix: '：沙质细软、坡度平缓，适合赤脚漫步与亲子戏水，退潮后能在礁缝里捡到完整贝壳。' },
  viewpoint: { open: '05:30:00', close: '19:00:00', duration: 90, ticket: 45, suffix: '：视野开阔无遮挡，海天一线尽收眼底，日出与日落时段最值得停留，风大注意保暖。' },
  village: { open: '08:00:00', close: '17:30:00', duration: 120, ticket: 0, suffix: '：保留原生态渔家石屋与晾晒渔网的生活场景，巷子里的小馆子能吃到刚上岸的海鲜。' },
  museum: { open: '09:00:00', close: '17:00:00', duration: 75, ticket: 30, suffix: '：用图文与实物讲述岛屿历史与海洋文化，室内展陈适合避开正午日晒，讲解需提前预约。' },
  snorkel: { open: '08:00:00', close: '16:30:00', duration: 150, ticket: 98, suffix: '：水清浪稳、能见度高，浮潜可见礁石间的鱼群与小片珊瑚，装备建议自备或现场租用。' },
  pier: { open: '06:00:00', close: '20:00:00', duration: 60, ticket: 0, suffix: '：渔船与客船往来频繁，清晨能看渔获上岸，傍晚坐在防波堤上吹海风很舒服。' },
  market: { open: '10:00:00', close: '22:00:00', duration: 90, ticket: 0, suffix: '：聚集本地海鲜排档与干货摊，现买现做价格实在，入夜后烟火气最浓，记得先问价。' },
  temple: { open: '07:00:00', close: '17:30:00', duration: 90, ticket: 65, suffix: '：香火鼎盛、建筑精美，是岛上最重要的信仰中心，参观时注意着装与礼节，保持安静。' },
  church: { open: '08:30:00', close: '17:00:00', duration: 60, ticket: 20, suffix: '：由珊瑚石砌成的百年教堂，哥特式尖顶与海岛背景相映，是热门拍照点，内部禁用闪光灯。' }
};

// 12 个用户：1 管理员 + 11 普通用户
const xiaUsers = [
  ['admin', 'admin123', '13800000001', 'admin'],
  ['xiaoyu', '123456', '13800000002', 'user'],
  ['haifeng', '123456', '13900000003', 'user'],
  ['lanyu', '123456', '13700000004', 'user'],
  ['chenxi', '123456', '13600000005', 'user'],
  ['munan', '123456', '13500000006', 'user'],
  ['qingzhou', '123456', '13400000007', 'user'],
  ['shiyu', '123456', '13300000008', 'user'],
  ['wannan', '123456', '13200000009', 'user'],
  ['guyu', '123456', '13100000010', 'user'],
  ['linxi', '123456', '13000000011', 'user'],
  ['beike', '123456', '13800000012', 'user']
];

const xiaContactNames = ['林小雨', '周海峰', '陈岚', '许晨曦', '吴木南', '郑轻舟', '沈时雨', '苏晚晴', '顾屿', '何林溪', '白可', '唐清和'];
const xiaContactPhones = ['13812345678', '13923456789', '13734567890', '13645678901', '13556789012', '13467890123', '13378901234', '13289012345', '13190123456', '13001234567', '13813579246', '13924681357'];
const xiaBookingRemarks = ['需要安静楼层', '希望安排高层海景房', '带一名儿童，需要加床', '预计晚上八点到达', '需要提前寄存行李', '同行有老人，尽量少爬楼梯'];

// 20 条真实中文住客评价文案
const xiaReviewContents = [
  '房间比照片还干净，推开窗就是海，早上五点多就被日出叫醒了，值回票价。',
  '老板人特别好，帮我们把行李从码头一路提到民宿，还推荐了本地人吃的海鲜面馆。',
  '位置离沙滩很近，走三分钟就到，带孩子玩水非常方便，晚上也很安静。',
  '海景露台是最大亮点，傍晚坐在外面吹风喝酒，感觉整趟旅行都慢下来了。',
  '早餐是现做的，海鲜粥和煎蛋都很新鲜，分量对女生来说刚刚好。',
  '订的是亲子房，小帐篷和儿童洗漱用品都准备好了，孩子特别喜欢。',
  '房间隔音一般，隔壁说话能听见一点，不过整体卫生和服务都在线。',
  '老板带我们去赶海，捡了半桶小螃蟹，回来还帮忙加工，体验感拉满。',
  '民宿在老村子里面，石屋很有味道，就是巷子有点窄，拉箱子稍微费劲。',
  '价格在同位置里算实惠的，房间不大但该有的都有，适合预算有限的学生党。',
  '空调制冷很快，洗澡水压也足，玩了一天回来洗个热水澡特别舒服。',
  '晚上院子里能看星星，老板还泡了茶跟我们聊天，像住在朋友家一样。',
  '离码头步行十分钟，第二天赶早船很方便，老板还提前帮我们叫了车。',
  '装修是原木风，拍照很好看，露台上还有吊椅，女朋友拍了一下午。',
  '海景房确实能看到海，但中间隔了一条马路，稍微有点影响视野。',
  '有一定年份的房子了，设施不算新，不过打扫得很干净，性价比可以。',
  '老板推荐的浮潜点人少水清，还借了装备给我们，省了一笔租装备的钱。',
  '入住时房间已经开好空调，细节做得很到位，夏天这点特别加分。',
  '院子里可以烧烤，我们几个朋友买到海鲜自己烤，老板还提供了炭火。',
  '整体很满意，唯一的小遗憾是旺季停车位紧张，建议提前跟老板说一声。'
];

// 8 条 AI 行程缓存记录（真实中文需求 + 简化行程 JSON）
const xiaAiCacheSeeds = [
  { prompt: '两个人玩三天，预算三千，想看日出和浮潜，别太吵', island: 'huaniao', days: 3, hit: 6 },
  { prompt: '带爸妈去海岛玩两天，不想太累，想看看渔村和吃海鲜', island: 'dongji', days: 2, hit: 4 },
  { prompt: '周末亲子游，孩子六岁，想玩沙子和看灯塔，预算两千以内', island: 'shengsi', days: 2, hit: 5 },
  { prompt: '情侣三天两晚，想拍老别墅和日落，节奏慢一点', island: 'gulangyu', days: 3, hit: 3 },
  { prompt: '一个人玩四天，想浮潜和徒步，预算四千，住得干净就行', island: 'weizhou', days: 4, hit: 2 },
  { prompt: '和朋友三天两晚，想去妈祖庙祈福，再找个沙滩躺一天', island: 'meizhou', days: 3, hit: 3 },
  { prompt: '五天四晚深度游，想把岛上景点都走一遍，预算五千', island: 'weizhou', days: 4, hit: 1 },
  { prompt: '两天一夜看日出，凌晨出发也可以，越安静越好', island: 'dongji', days: 2, hit: 4 }
];

/* ============================ 数据构造 ============================ */

function xiaBuildData() {
  const xiaNow = new Date(2026, 11, 7, 10, 20, 0); // 2026-12-07 10:20:00

  // 用户
  const xiaUserRows = xiaUsers.map((xiaItem, xiaIdx) => {
    const xiaCreated = xiaAddDays(new Date(2026, 7, 1, 9, 0, 0), xiaIdx * 7);
    return [
      xiaItem[0],
      xiaHashPassword(xiaItem[1]),
      xiaItem[2],
      '/images/ui/ui-avatar.svg',
      xiaItem[3],
      1,
      xiaFmtDateTime(xiaCreated),
      xiaFmtDateTime(xiaCreated)
    ];
  });

  // 海岛
  const xiaIslandRows = xiaIslands.map((xiaIsland, xiaIdx) => [
    xiaIsland.slug,
    xiaIsland.name,
    xiaIsland.summary,
    xiaIsland.description,
    xiaIsland.cover,
    xiaIsland.tags,
    xiaIsland.season,
    xiaIdx + 1,
    xiaFmtDateTime(xiaAddDays(new Date(2026, 7, 1, 9, 0, 0), xiaIdx * 2))
  ]);

  // 民宿：6 岛 × 8 家
  const xiaHomestayRows = [];
  const xiaHomestays = [];
  xiaIslands.forEach((xiaIsland, xiaIslandIdx) => {
    const xiaNames = xiaHomestayNames[xiaIsland.slug];
    xiaNames.forEach((xiaName, xiaLocalIdx) => {
      const xiaGlobalIdx = xiaIslandIdx * 8 + xiaLocalIdx;
      const xiaCover = `/images/photos/hs/hs-${xiaPad2((xiaGlobalIdx % 12) + 1)}.jpg`;
      const xiaImages = [
        xiaCover,
        `/images/photos/hs/hs-${xiaPad2(((xiaGlobalIdx + 1) % 12) + 1)}.jpg`,
        `/images/photos/hs/hs-${xiaPad2(((xiaGlobalIdx + 2) % 12) + 1)}.jpg`
      ];
      const xiaFacilities = ['独立卫浴', '空调', 'WiFi'].concat(
        xiaPick([['海景露台', '早餐'], ['早餐', '24小时热水'], ['海景露台', '投影仪'], ['公用厨房', '免费停车'], ['吹风机', '24小时热水']])
      );
      const xiaTags = [xiaPick(xiaHomestayTagPool), xiaPick(xiaHomestayTagPool), xiaPick(xiaHomestayTagPool)];
      const xiaUniqueTags = Array.from(new Set(xiaTags));
      const xiaPrice = xiaHomestayPricePool[(xiaGlobalIdx * 5 + xiaIslandIdx) % xiaHomestayPricePool.length];
      const xiaMaxGuests = 2 + (xiaGlobalIdx % 5);
      const xiaBedrooms = 1 + (xiaGlobalIdx % 3);
      const xiaBeds = xiaBedrooms + (xiaGlobalIdx % 2);
      const xiaRating = Math.min(5.0, Number((4.2 + xiaRand() * 0.8).toFixed(1)));
      const xiaReviewCount = xiaHomestayReviewPool[(xiaGlobalIdx * 7 + 3) % xiaHomestayReviewPool.length];
      const xiaLat = Number((xiaIsland.lat + (xiaRand() - 0.5) * 0.02).toFixed(6));
      const xiaLng = Number((xiaIsland.lng + (xiaRand() - 0.5) * 0.02).toFixed(6));
      const xiaAddress = `${xiaIsland.name}${xiaPick(xiaIsland.villages)}${xiaPick(['灯塔路', '海堤路', '沙滩路', '渔港路', '环岛路'])}${xiaRandInt(8, 168)}号`;
      const xiaStatus = [6, 21, 39].indexOf(xiaGlobalIdx) >= 0 ? 'offline' : 'online';
      const xiaCreated = xiaAddDays(new Date(2026, 7, 5, 10, 0, 0), xiaGlobalIdx);
      const xiaRow = [
        xiaIslandIdx + 1,
        xiaName,
        xiaCover,
        JSON.stringify(xiaImages),
        xiaPrice,
        xiaMaxGuests,
        xiaBedrooms,
        xiaBeds,
        xiaUniqueTags.join(','),
        JSON.stringify(xiaFacilities),
        xiaAddress,
        xiaLat,
        xiaLng,
        xiaRating,
        xiaReviewCount,
        `${xiaName.split('·')[1] || xiaName}${xiaHomestayDescTpl[xiaGlobalIdx % xiaHomestayDescTpl.length]}`,
        xiaStatus,
        xiaFmtDateTime(xiaCreated),
        xiaFmtDateTime(xiaCreated)
      ];
      xiaHomestayRows.push(xiaRow);
      xiaHomestays.push({
        id: xiaGlobalIdx + 1,
        islandId: xiaIslandIdx + 1,
        name: xiaName,
        price: xiaPrice
      });
    });
  });

  // 游玩点：6 岛 × 10 个
  // 游玩点封面：按分类映射到真实照片（spot-01 ~ spot-18）
  const xiaSpotPhotoMap = {
    lighthouse: [1, 2, 3],
    beach: [4, 5, 6],
    snorkel: [7, 8],
    village: [9, 10],
    market: [11],
    pier: [12],
    viewpoint: [13, 14, 15],
    museum: [16],
    church: [17],
    temple: [18]
  };
  const xiaSpotRows = [];
  const xiaSpots = [];
  xiaIslands.forEach((xiaIsland, xiaIslandIdx) => {
    xiaSpotNames[xiaIsland.slug].forEach((xiaSpot, xiaLocalIdx) => {
      const xiaGlobalIdx = xiaIslandIdx * 10 + xiaLocalIdx;
      const xiaMeta = xiaSpotMeta[xiaSpot[1]];
      const xiaDuration = Math.max(60, Math.min(180, xiaMeta.duration + (xiaLocalIdx % 3 - 1) * 15));
      const xiaTicket = xiaMeta.ticket > 0 ? Math.min(120, xiaMeta.ticket + (xiaLocalIdx % 2) * 10) : 0;
      const xiaLat = Number((xiaIsland.lat + (xiaRand() - 0.5) * 0.03).toFixed(6));
      const xiaLng = Number((xiaIsland.lng + (xiaRand() - 0.5) * 0.03).toFixed(6));
      const xiaPhotoPool = xiaSpotPhotoMap[xiaSpot[1]] || xiaSpotPhotoMap.viewpoint;
      const xiaSpotCover = `/images/photos/spot/spot-${xiaPad2(xiaPhotoPool[xiaGlobalIdx % xiaPhotoPool.length])}.jpg`;
      const xiaRow = [
        xiaIslandIdx + 1,
        xiaSpot[0],
        xiaSpot[1],
        xiaSpotCover,
        xiaMeta.open,
        xiaMeta.close,
        xiaDuration,
        xiaTicket,
        xiaLat,
        xiaLng,
        `${xiaSpot[0]}${xiaMeta.suffix}`,
        'online',
        xiaFmtDateTime(xiaAddDays(new Date(2026, 7, 5, 10, 0, 0), xiaGlobalIdx))
      ];
      xiaSpotRows.push(xiaRow);
      xiaSpots.push({ id: xiaGlobalIdx + 1, islandId: xiaIslandIdx + 1, name: xiaSpot[0], category: xiaSpot[1] });
    });
  });

  // 订单：120 条，均匀分布到 11 个普通用户与 48 家民宿
  const xiaBookingRows = [];
  const xiaBookings = [];
  for (let xiaIdx = 0; xiaIdx < 120; xiaIdx += 1) {
    const xiaUserId = 2 + (xiaIdx % 11);
    const xiaHomestay = xiaHomestays[xiaIdx % 48];
    const xiaCheckIn = xiaAddDays(new Date(2026, 10, 1, 0, 0, 0), xiaIdx);
    const xiaNights = 1 + (xiaIdx % 4);
    const xiaGuests = Math.min(5, 1 + (xiaIdx % 5));
    const xiaCheckOut = xiaAddDays(xiaCheckIn, xiaNights);
    const xiaTotal = Number((xiaHomestay.price * xiaNights + (xiaIdx % 3 === 0 ? 30 : 0)).toFixed(2));
    const xiaStatusIdx = xiaIdx % 20;
    const xiaStatus = xiaStatusIdx < 5 ? 'pending' : xiaStatusIdx < 12 ? 'confirmed' : xiaStatusIdx < 18 ? 'completed' : 'cancelled';
    const xiaCreated = xiaAddDays(xiaCheckIn, -(3 + (xiaIdx % 10)));
    xiaCreated.setHours(10 + (xiaIdx % 10), (xiaIdx * 7) % 60, 0, 0);
    const xiaRow = [
      `XS20261207${String(xiaIdx + 1).padStart(3, '0')}`,
      xiaUserId,
      xiaHomestay.id,
      xiaFmtDate(xiaCheckIn),
      xiaFmtDate(xiaCheckOut),
      xiaGuests,
      xiaNights,
      xiaTotal,
      xiaContactNames[xiaIdx % xiaContactNames.length],
      xiaContactPhones[xiaIdx % xiaContactPhones.length],
      xiaStatus,
      xiaIdx % 4 === 0 ? xiaPick(xiaBookingRemarks) : null,
      xiaFmtDateTime(xiaCreated),
      xiaFmtDateTime(xiaCreated)
    ];
    xiaBookingRows.push(xiaRow);
    xiaBookings.push({ id: xiaIdx + 1, userId: xiaUserId, homestayId: xiaHomestay.id, status: xiaStatus });
  }

  // 评价：200 条，按（民宿, 用户）组合去重
  const xiaReviewRows = [];
  const xiaReviewKeys = new Set();
  const xiaReviewCreated = () => {
    const xiaCreated = xiaAddDays(new Date(2026, 11, 7, 20, 0, 0), -xiaRandInt(1, 180));
    xiaCreated.setHours(xiaRandInt(8, 22), xiaRandInt(0, 59), 0, 0);
    return xiaCreated;
  };
  const xiaReviewRating = () => {
    const xiaRoll = xiaRand();
    return xiaRoll < 0.55 ? 5 : xiaRoll < 0.85 ? 4 : 3;
  };

  // 先把已完成订单对应的真实入住评价写入（带 booking_id）
  xiaBookings
    .filter((xiaBk) => xiaBk.status === 'completed')
    .forEach((xiaBk) => {
      const xiaKey = `${xiaBk.homestayId}-${xiaBk.userId}`;
      if (xiaReviewKeys.has(xiaKey)) return;
      xiaReviewKeys.add(xiaKey);
      xiaReviewRows.push([
        xiaBk.homestayId,
        xiaBk.userId,
        xiaBk.id,
        xiaReviewRating(),
        xiaReviewContents[xiaReviewRows.length % xiaReviewContents.length],
        xiaFmtDateTime(xiaReviewCreated())
      ]);
    });

  // 其余评价随机组合补齐到 200 条
  let xiaGuard = 0;
  while (xiaReviewRows.length < 200 && xiaGuard < 20000) {
    xiaGuard += 1;
    const xiaHomestayId = xiaRandInt(1, 48);
    const xiaUserId = xiaRandInt(2, 12);
    const xiaKey = `${xiaHomestayId}-${xiaUserId}`;
    if (xiaReviewKeys.has(xiaKey)) continue;
    xiaReviewKeys.add(xiaKey);
    xiaReviewRows.push([
      xiaHomestayId,
      xiaUserId,
      null,
      xiaReviewRating(),
      xiaReviewContents[xiaReviewRows.length % xiaReviewContents.length],
      xiaFmtDateTime(xiaReviewCreated())
    ]);
  }

  // AI 缓存：8 条
  const xiaAiCacheRows = xiaAiCacheSeeds.map((xiaSeed, xiaIdx) => {
    const xiaIslandIdx = xiaIslands.findIndex((xiaIsland) => xiaIsland.slug === xiaSeed.island);
    const xiaIslandSpots = xiaSpots.filter((xiaSpot) => xiaSpot.islandId === xiaIslandIdx + 1).slice(0, 4);
    const xiaDays = [];
    for (let xiaDay = 1; xiaDay <= xiaSeed.days; xiaDay += 1) {
      const xiaStartIdx = (xiaDay - 1) % xiaIslandSpots.length;
      const xiaDaySpots = [xiaIslandSpots[xiaStartIdx], xiaIslandSpots[(xiaStartIdx + 1) % xiaIslandSpots.length]];
      xiaDays.push({
        day: xiaDay,
        items: xiaDaySpots.map((xiaSpot, xiaItemIdx) => ({
          spotId: xiaSpot.id,
          name: xiaSpot.name,
          start: xiaItemIdx === 0 ? '09:00' : '14:30',
          end: xiaItemIdx === 0 ? '11:00' : '16:30'
        }))
      });
    }
    const xiaResponse = {
      days: xiaDays,
      summary: `${xiaIslands[xiaIslandIdx].name}${xiaSeed.days}日行程，已按开放时间窗与往返路程排序`,
      source: 'llm'
    };
    const xiaCreated = xiaAddDays(new Date(2026, 11, 7, 9, 0, 0), -xiaIdx * 2);
    return [
      xiaCrypto.createHash('sha256').update(xiaSeed.prompt).digest('hex'),
      xiaSeed.prompt,
      JSON.stringify(xiaResponse),
      'llm',
      xiaSeed.hit,
      xiaFmtDateTime(xiaCreated),
      xiaFmtDateTime(xiaCreated)
    ];
  });

  return {
    userRows: xiaUserRows,
    islandRows: xiaIslandRows,
    homestayRows: xiaHomestayRows,
    spotRows: xiaSpotRows,
    bookingRows: xiaBookingRows,
    reviewRows: xiaReviewRows,
    aiCacheRows: xiaAiCacheRows
  };
}

/* ============================ 建表 SQL ============================ */

const xiaCreateTableSql = {
  xia_user: `CREATE TABLE xia_user (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户主键',
  username VARCHAR(40) NOT NULL COMMENT '登录名，唯一',
  password VARCHAR(255) NOT NULL COMMENT 'scrypt 加盐哈希，格式 salt:hash，禁止明文',
  phone VARCHAR(20) DEFAULT NULL COMMENT '手机号',
  avatar VARCHAR(255) DEFAULT NULL COMMENT '头像本地路径',
  role ENUM('user','admin') NOT NULL DEFAULT 'user' COMMENT '角色：user 普通用户 / admin 管理员',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '状态：1 正常 / 0 禁用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除：0 未删除 / 1 已删除',
  PRIMARY KEY (id),
  UNIQUE KEY idx_xia_user_username (username),
  KEY idx_xia_user_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表'`,
  xia_island: `CREATE TABLE xia_island (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '海岛主键',
  slug VARCHAR(40) NOT NULL COMMENT '英文标识，如 huaniao',
  name VARCHAR(60) NOT NULL COMMENT '海岛名称',
  summary VARCHAR(255) DEFAULT NULL COMMENT '一句话简介',
  description TEXT COMMENT '详细描述',
  cover VARCHAR(255) DEFAULT NULL COMMENT '封面图路径',
  tags VARCHAR(255) DEFAULT NULL COMMENT '标签，逗号分隔',
  season VARCHAR(60) DEFAULT NULL COMMENT '最佳游玩季节',
  sort_order INT NOT NULL DEFAULT 0 COMMENT '排序权重，越小越靠前',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除：0 未删除 / 1 已删除',
  PRIMARY KEY (id),
  UNIQUE KEY idx_xia_island_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='海岛表'`,
  xia_homestay: `CREATE TABLE xia_homestay (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '民宿主键',
  island_id INT UNSIGNED NOT NULL COMMENT '所属海岛 id',
  name VARCHAR(100) NOT NULL COMMENT '民宿名称',
  cover VARCHAR(255) DEFAULT NULL COMMENT '封面图路径',
  images TEXT COMMENT '图集，JSON 数组字符串',
  price DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '每晚价格（元）',
  max_guests INT NOT NULL DEFAULT 2 COMMENT '最多可住人数',
  bedrooms INT NOT NULL DEFAULT 1 COMMENT '卧室数',
  beds INT NOT NULL DEFAULT 1 COMMENT '床位数',
  tags VARCHAR(255) DEFAULT NULL COMMENT '标签，逗号分隔',
  facilities TEXT COMMENT '设施，JSON 数组字符串',
  address VARCHAR(255) DEFAULT NULL COMMENT '地址',
  latitude DECIMAL(10,6) DEFAULT NULL COMMENT '纬度',
  longitude DECIMAL(10,6) DEFAULT NULL COMMENT '经度',
  rating DECIMAL(2,1) NOT NULL DEFAULT 0.0 COMMENT '评分均值 0.0-5.0',
  review_count INT NOT NULL DEFAULT 0 COMMENT '评价数，用于贝叶斯平均排序',
  description TEXT COMMENT '民宿介绍',
  status ENUM('online','offline') NOT NULL DEFAULT 'online' COMMENT '状态：online 上架 / offline 下架',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除：0 未删除 / 1 已删除',
  PRIMARY KEY (id),
  KEY idx_xia_homestay_island (island_id, status),
  KEY idx_xia_homestay_price (price),
  KEY idx_xia_homestay_rating (rating),
  CONSTRAINT fk_xia_homestay_island FOREIGN KEY (island_id) REFERENCES xia_island (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='民宿表'`,
  xia_spot: `CREATE TABLE xia_spot (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '游玩点主键',
  island_id INT UNSIGNED NOT NULL COMMENT '所属海岛 id',
  name VARCHAR(100) NOT NULL COMMENT '游玩点名称',
  category VARCHAR(40) NOT NULL COMMENT '分类：lighthouse/beach/temple/village/snorkel/viewpoint/museum/pier/market/church',
  cover VARCHAR(255) DEFAULT NULL COMMENT '封面图路径',
  open_time TIME NOT NULL COMMENT '开放时间',
  close_time TIME NOT NULL COMMENT '关闭时间',
  duration_min INT NOT NULL DEFAULT 60 COMMENT '建议游玩时长（分钟）',
  ticket_price DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '门票价格（元）',
  latitude DECIMAL(10,6) DEFAULT NULL COMMENT '纬度',
  longitude DECIMAL(10,6) DEFAULT NULL COMMENT '经度',
  description TEXT COMMENT '景点介绍',
  status ENUM('online','offline') NOT NULL DEFAULT 'online' COMMENT '状态：online 可编排 / offline 停用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除：0 未删除 / 1 已删除',
  PRIMARY KEY (id),
  KEY idx_xia_spot_island (island_id, status),
  KEY idx_xia_spot_category (category),
  CONSTRAINT fk_xia_spot_island FOREIGN KEY (island_id) REFERENCES xia_island (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游玩点表'`,
  xia_booking: `CREATE TABLE xia_booking (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '订单主键',
  order_no VARCHAR(40) NOT NULL COMMENT '订单号，如 XS20261207001',
  user_id INT UNSIGNED NOT NULL COMMENT '下单用户 id',
  homestay_id INT UNSIGNED NOT NULL COMMENT '民宿 id',
  check_in DATE NOT NULL COMMENT '入住日期',
  check_out DATE NOT NULL COMMENT '离店日期',
  guests INT NOT NULL DEFAULT 1 COMMENT '入住人数',
  nights INT NOT NULL DEFAULT 1 COMMENT '入住晚数',
  total_price DECIMAL(10,2) NOT NULL DEFAULT 0.00 COMMENT '订单总价（元）',
  contact_name VARCHAR(40) DEFAULT NULL COMMENT '联系人姓名',
  contact_phone VARCHAR(20) DEFAULT NULL COMMENT '联系人手机号',
  status ENUM('pending','confirmed','completed','cancelled') NOT NULL DEFAULT 'pending' COMMENT '订单状态：待确认/已确认/已完成/已取消',
  remark VARCHAR(255) DEFAULT NULL COMMENT '备注',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '下单时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY idx_xia_booking_order_no (order_no),
  KEY idx_xia_booking_user (user_id, status),
  KEY idx_xia_booking_homestay (homestay_id),
  CONSTRAINT fk_xia_booking_user FOREIGN KEY (user_id) REFERENCES xia_user (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_xia_booking_homestay FOREIGN KEY (homestay_id) REFERENCES xia_homestay (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='订单表'`,
  xia_review: `CREATE TABLE xia_review (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '评价主键',
  homestay_id INT UNSIGNED NOT NULL COMMENT '民宿 id',
  user_id INT UNSIGNED NOT NULL COMMENT '评价用户 id',
  booking_id INT UNSIGNED DEFAULT NULL COMMENT '关联订单 id，可为空',
  rating TINYINT NOT NULL DEFAULT 5 COMMENT '评分 1-5',
  content VARCHAR(500) NOT NULL COMMENT '评价内容',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '评价时间',
  deleted TINYINT NOT NULL DEFAULT 0 COMMENT '逻辑删除：0 未删除 / 1 已删除',
  PRIMARY KEY (id),
  KEY idx_xia_review_homestay (homestay_id, created_at),
  KEY idx_xia_review_user (user_id),
  CONSTRAINT fk_xia_review_homestay FOREIGN KEY (homestay_id) REFERENCES xia_homestay (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_xia_review_user FOREIGN KEY (user_id) REFERENCES xia_user (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='评价表'`,
  xia_ai_cache: `CREATE TABLE xia_ai_cache (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '缓存主键',
  fingerprint VARCHAR(64) NOT NULL COMMENT '偏好指纹 sha256（64 位 hex）',
  prompt_text VARCHAR(500) NOT NULL COMMENT '用户原始需求文本',
  response_json LONGTEXT COMMENT 'LLM 返回的行程 JSON',
  source VARCHAR(20) NOT NULL DEFAULT 'llm' COMMENT '结果来源：llm / rule',
  hit_count INT NOT NULL DEFAULT 1 COMMENT '命中次数',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY idx_xia_ai_cache_fingerprint (fingerprint)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI 行程缓存表'`
};

const xiaTableOrder = ['xia_user', 'xia_island', 'xia_homestay', 'xia_spot', 'xia_booking', 'xia_review', 'xia_ai_cache'];

/* ============================ SQL 语句组装 ============================ */

function xiaBuildStatements(xiaData) {
  const xiaCreates = xiaTableOrder.map((xiaTable) => xiaCreateTableSql[xiaTable]);

  const xiaInsertUser = xiaBuildInsert(
    'xia_user',
    ['username', 'password', 'phone', 'avatar', 'role', 'status', 'created_at', 'updated_at'],
    xiaData.userRows
  );
  const xiaInsertIsland = xiaBuildInsert(
    'xia_island',
    ['slug', 'name', 'summary', 'description', 'cover', 'tags', 'season', 'sort_order', 'created_at'],
    xiaData.islandRows
  );
  const xiaInsertHomestay = xiaBuildInsert(
    'xia_homestay',
    [
      'island_id', 'name', 'cover', 'images', 'price', 'max_guests', 'bedrooms', 'beds', 'tags',
      'facilities', 'address', 'latitude', 'longitude', 'rating', 'review_count', 'description',
      'status', 'created_at', 'updated_at'
    ],
    xiaData.homestayRows
  );
  const xiaInsertSpot = xiaBuildInsert(
    'xia_spot',
    [
      'island_id', 'name', 'category', 'cover', 'open_time', 'close_time', 'duration_min',
      'ticket_price', 'latitude', 'longitude', 'description', 'status', 'created_at'
    ],
    xiaData.spotRows
  );
  const xiaInsertBooking = xiaBuildInsert(
    'xia_booking',
    [
      'order_no', 'user_id', 'homestay_id', 'check_in', 'check_out', 'guests', 'nights',
      'total_price', 'contact_name', 'contact_phone', 'status', 'remark', 'created_at', 'updated_at'
    ],
    xiaData.bookingRows
  );
  const xiaInsertReview = xiaBuildInsert(
    'xia_review',
    ['homestay_id', 'user_id', 'booking_id', 'rating', 'content', 'created_at'],
    xiaData.reviewRows
  );
  const xiaInsertAiCache = xiaBuildInsert(
    'xia_ai_cache',
    ['fingerprint', 'prompt_text', 'response_json', 'source', 'hit_count', 'created_at', 'updated_at'],
    xiaData.aiCacheRows
  );

  const xiaInserts = [
    xiaInsertUser,
    xiaInsertIsland,
    xiaInsertHomestay,
    xiaInsertSpot,
    xiaInsertBooking,
    xiaInsertReview,
    xiaInsertAiCache
  ];

  return {
    drops: xiaTableOrder
      .slice()
      .reverse()
      .map((xiaTable) => `DROP TABLE IF EXISTS ${xiaTable}`),
    creates: xiaCreates,
    inserts: xiaInserts
  };
}

/* ============================ 编写 SQL 文档 ============================ */

function xiaWriteDoc(xiaStatements) {
  const xiaHeader = [
    '/*',
    ' * 姓名：夏志远 | 学号：24001010112 |',
    ' * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash',
    ' *',
    ' * 数据库重建脚本：xia_island_stay（MySQL 8+ / 9.x，utf8mb4，InnoDB）',
    ' * 使用方式：mysql -uroot -p < xia_database.md',
    ' * 本文件全部内容为可直接执行的 SQL（含建库、建表、索引、外键、全部种子数据），按顺序执行即可重建数据库。',
    ' */',
    ''
  ].join('\n');

  const xiaParts = [
    xiaHeader,
    '-- ============================================================',
    '-- 1. 创建数据库（utf8mb4 / utf8mb4_unicode_ci）',
    '-- ============================================================',
    `CREATE DATABASE IF NOT EXISTS \`${xiaDbName}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`,
    `USE \`${xiaDbName}\`;`,
    'SET NAMES utf8mb4;',
    '',
    '-- ============================================================',
    '-- 2. 重建 7 张表（先关闭外键检查，DROP 后按依赖顺序建表）',
    '-- ============================================================',
    'SET FOREIGN_KEY_CHECKS = 0;',
    ...xiaStatements.drops.map((xiaSql) => `${xiaSql};`),
    '',
    ...xiaStatements.creates.map((xiaSql) => `${xiaSql};`),
    '',
    'SET FOREIGN_KEY_CHECKS = 1;',
    '',
    '-- ============================================================',
    '-- 3. 种子数据（INSERT 顺序：用户 → 海岛 → 民宿 → 游玩点 → 订单 → 评价 → AI 缓存）',
    '-- ============================================================'
  ];

  xiaStatements.inserts.forEach((xiaSql, xiaIdx) => {
    xiaParts.push('');
    xiaParts.push(`-- 3.${xiaIdx + 1} ${['用户（12 条）', '海岛（6 条）', '民宿（48 条）', '游玩点（60 条）', '订单（120 条）', '评价（200 条）', 'AI 行程缓存（8 条）'][xiaIdx]}`);
    xiaParts.push(xiaSql);
  });

  xiaParts.push('');
  xiaParts.push('-- ============================================================');
  xiaParts.push('-- 4. 校验（可选执行）');
  xiaParts.push('-- ============================================================');
  xiaParts.push('-- SELECT COUNT(*) FROM xia_user;        -- 12');
  xiaParts.push('-- SELECT COUNT(*) FROM xia_island;      -- 6');
  xiaParts.push('-- SELECT COUNT(*) FROM xia_homestay;    -- 48');
  xiaParts.push('-- SELECT COUNT(*) FROM xia_spot;        -- 60');
  xiaParts.push('-- SELECT COUNT(*) FROM xia_booking;     -- 120');
  xiaParts.push('-- SELECT COUNT(*) FROM xia_review;      -- 200');
  xiaParts.push('-- SELECT COUNT(*) FROM xia_ai_cache;    -- 8');
  xiaParts.push('');

  xiaFs.writeFileSync(xiaDocPath, xiaParts.join('\n'), 'utf8');
  console.log(`[seed] 已生成 SQL 文档：${xiaDocPath}`);
}

/* ============================ 主流程 ============================ */

async function xiaMain() {
  const xiaData = xiaBuildData();
  const xiaStatements = xiaBuildStatements(xiaData);

  const xiaBaseConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
  };

  // 第一步：连接不带 database 的服务，创建数据库
  const xiaRootConn = await xiaMysql.createConnection(xiaBaseConfig);
  try {
    await xiaRootConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${xiaDbName}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log(`[seed] 数据库就绪：${xiaDbName}`);
  } finally {
    await xiaRootConn.end();
  }

  // 第二步：连接目标库，执行 DROP / CREATE / INSERT
  const xiaConn = await xiaMysql.createConnection({ ...xiaBaseConfig, database: xiaDbName, multipleStatements: false });
  try {
    await xiaConn.query('SET NAMES utf8mb4');
    await xiaConn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const xiaSql of xiaStatements.drops) {
      await xiaConn.query(xiaSql);
    }
    for (const xiaSql of xiaStatements.creates) {
      await xiaConn.query(xiaSql);
    }
    await xiaConn.query('SET FOREIGN_KEY_CHECKS = 1');

    for (const xiaSql of xiaStatements.inserts) {
      await xiaConn.query(xiaSql);
    }
    console.log('[seed] 表结构与种子数据写入完成');

    // 第三步：校验各表行数
    const xiaExpect = {
      xia_user: 12,
      xia_island: 6,
      xia_homestay: 48,
      xia_spot: 60,
      xia_booking: 120,
      xia_review: 200,
      xia_ai_cache: 8
    };
    let xiaAllPass = true;
    for (const xiaTable of xiaTableOrder) {
      const [xiaRows] = await xiaConn.query(`SELECT COUNT(*) AS xiaTotal FROM ${xiaTable}`);
      const xiaCount = xiaRows[0].xiaTotal;
      const xiaOk = xiaCount === xiaExpect[xiaTable];
      if (!xiaOk) xiaAllPass = false;
      console.log(`[check] ${xiaTable.padEnd(14, ' ')} ${String(xiaCount).padStart(4, ' ')} 条  ${xiaOk ? 'OK' : `期望 ${xiaExpect[xiaTable]} 条，不一致`}`);
    }
    if (!xiaAllPass) throw new Error('行数校验未通过');
    console.log('[seed] 全部行数校验通过：6 / 48 / 60 / 12 / 120 / 200 / 8');
  } finally {
    await xiaConn.end();
  }

  // 第四步：生成可独立重建数据库的 SQL 文档
  xiaWriteDoc(xiaStatements);
}

xiaMain().catch((xiaErr) => {
  console.error('[seed] 执行失败：', xiaErr);
  process.exit(1);
});

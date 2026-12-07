/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台统计控制器：概览指标与近 7 天趋势（订单量、营收、海岛占比、价格分布）。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk } = require('../utils/xiaResponse');
const { xiaToNumber } = require('../utils/xiaMapper');

/** 格式化 YYYY-MM-DD */
function xiaFormatDate(xiaDate) {
  const xiaYear = xiaDate.getFullYear();
  const xiaMonth = String(xiaDate.getMonth() + 1).padStart(2, '0');
  const xiaDay = String(xiaDate.getDate()).padStart(2, '0');
  return xiaYear + '-' + xiaMonth + '-' + xiaDay;
}

/** GET /api/admin/stat/overview 概览统计 */
async function xiaAdminStatOverview(xiaReq, xiaRes, xiaNext) {
  try {
    const [xiaUserRows] = await xiaPool.query('SELECT COUNT(*) AS total FROM xia_user WHERE deleted = 0');
    const [xiaHomestayRows] = await xiaPool.query('SELECT COUNT(*) AS total FROM xia_homestay WHERE deleted = 0');
    const [xiaOrderRows] = await xiaPool.query('SELECT COUNT(*) AS total FROM xia_booking');
    const [xiaRevenueRows] = await xiaPool.query(
      "SELECT COALESCE(SUM(total_price), 0) AS total FROM xia_booking WHERE status <> 'cancelled'"
    );
    const [xiaTodayRows] = await xiaPool.query(
      'SELECT COUNT(*) AS total FROM xia_booking WHERE DATE(created_at) = CURDATE()'
    );
    const [xiaPendingRows] = await xiaPool.query(
      "SELECT COUNT(*) AS total FROM xia_booking WHERE status = 'pending'"
    );
    const [xiaOnlineRows] = await xiaPool.query(
      "SELECT COUNT(*) AS total FROM xia_homestay WHERE deleted = 0 AND status = 'online'"
    );
    const [xiaRatingRows] = await xiaPool.query(
      "SELECT AVG(rating) AS average FROM xia_homestay WHERE deleted = 0 AND status = 'online'"
    );

    const xiaData = {
      userCount: Number(xiaUserRows[0].total) || 0,
      homestayCount: Number(xiaHomestayRows[0].total) || 0,
      orderCount: Number(xiaOrderRows[0].total) || 0,
      totalRevenue: Number(xiaToNumber(xiaRevenueRows[0].total).toFixed(2)),
      todayOrders: Number(xiaTodayRows[0].total) || 0,
      pendingOrders: Number(xiaPendingRows[0].total) || 0,
      onlineHomestays: Number(xiaOnlineRows[0].total) || 0,
      avgRating: Number((xiaToNumber(xiaRatingRows[0].average) || 0).toFixed(2))
    };

    console.log('[xia] GET /api/admin/stat/overview 完成');
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** GET /api/admin/stat/trend 近 7 天趋势 */
async function xiaAdminStatTrend(xiaReq, xiaRes, xiaNext) {
  try {
    const xiaDateKeys = [];
    const xiaToday = new Date();
    for (let xiaOffset = 6; xiaOffset >= 0; xiaOffset -= 1) {
      xiaDateKeys.push(xiaFormatDate(new Date(xiaToday.getFullYear(), xiaToday.getMonth(), xiaToday.getDate() - xiaOffset)));
    }

    const [xiaTrendRows] = await xiaPool.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day_key,
              COUNT(*) AS order_count,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_price ELSE 0 END), 0) AS revenue
       FROM xia_booking
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
       GROUP BY day_key`
    );

    const xiaTrendMap = {};
    xiaTrendRows.forEach(function (xiaRow) {
      xiaTrendMap[xiaRow.day_key] = xiaRow;
    });

    const xiaOrderCounts = [];
    const xiaRevenues = [];
    xiaDateKeys.forEach(function (xiaKey) {
      const xiaRecord = xiaTrendMap[xiaKey];
      xiaOrderCounts.push(xiaRecord ? Number(xiaRecord.order_count) : 0);
      xiaRevenues.push(xiaRecord ? Number(xiaToNumber(xiaRecord.revenue).toFixed(2)) : 0);
    });

    const [xiaShareRows] = await xiaPool.query(
      `SELECT i.name AS name, COUNT(b.id) AS value
       FROM xia_booking b
       JOIN xia_homestay h ON h.id = b.homestay_id
       JOIN xia_island i ON i.id = h.island_id
       GROUP BY i.id, i.name
       ORDER BY value DESC, i.id ASC`
    );

    const [xiaBucketRows] = await xiaPool.query(
      `SELECT
         SUM(price < 300) AS bucket1,
         SUM(price >= 300 AND price < 600) AS bucket2,
         SUM(price >= 600 AND price < 1000) AS bucket3,
         SUM(price >= 1000 AND price < 1500) AS bucket4,
         SUM(price >= 1500) AS bucket5
       FROM xia_homestay
       WHERE deleted = 0`
    );

    const xiaBucket = xiaBucketRows[0] || {};
    const xiaPriceBuckets = [
      { name: '0-300', value: Number(xiaBucket.bucket1) || 0 },
      { name: '300-600', value: Number(xiaBucket.bucket2) || 0 },
      { name: '600-1000', value: Number(xiaBucket.bucket3) || 0 },
      { name: '1000-1500', value: Number(xiaBucket.bucket4) || 0 },
      { name: '1500+', value: Number(xiaBucket.bucket5) || 0 }
    ];

    const xiaData = {
      dates: xiaDateKeys.map(function (xiaKey) {
        return xiaKey.slice(5);
      }),
      orderCounts: xiaOrderCounts,
      revenues: xiaRevenues,
      islandShare: xiaShareRows.map(function (xiaRow) {
        return { name: xiaRow.name, value: Number(xiaRow.value) || 0 };
      }),
      priceBuckets: xiaPriceBuckets
    };

    console.log('[xia] GET /api/admin/stat/trend 完成');
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaAdminStatOverview, xiaAdminStatTrend };

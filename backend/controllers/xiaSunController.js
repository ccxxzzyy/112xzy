/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-14 | 大模型：DeepSeek-V4.1-Flash
 *
 * 观景时刻控制器：按海岛经纬度（取该岛在线民宿坐标均值）推算日出、日落与黄金时段。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaCalcSunlight } = require('../utils/xiaSun');

/** 取东八区当前日期 YYYY-MM-DD */
function xiaTodayText() {
  const xiaNow = new Date(Date.now() + 8 * 3600000);
  return xiaNow.getUTCFullYear() + '-' + String(xiaNow.getUTCMonth() + 1).padStart(2, '0') + '-' + String(xiaNow.getUTCDate()).padStart(2, '0');
}

/** GET /api/sunlight?islandId=1&date=2026-12-14 */
async function xiaGetSunlight(xiaReq, xiaRes, xiaNext) {
  try {
    const xiaIslandId = Number(xiaReq.query.islandId || xiaReq.query.island || 0);
    const xiaDateText = String(xiaReq.query.date || '').trim() || xiaTodayText();

    if (!xiaIslandId) {
      return xiaFail(xiaRes, 400, 400, '缺少 islandId 参数', null);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(xiaDateText)) {
      return xiaFail(xiaRes, 400, 400, 'date 需为 YYYY-MM-DD 格式', null);
    }

    const [xiaRows] = await xiaPool.query(
      `SELECT i.id, i.slug, i.name,
              AVG(h.latitude) AS latitude,
              AVG(h.longitude) AS longitude,
              COUNT(h.id) AS homestay_count
         FROM xia_island i
         LEFT JOIN xia_homestay h
                ON h.island_id = i.id AND h.deleted = 0 AND h.status = 'online'
        WHERE i.id = ? AND i.deleted = 0
        GROUP BY i.id, i.slug, i.name`,
      [xiaIslandId]
    );

    if (!xiaRows.length) {
      return xiaFail(xiaRes, 404, 404, '海岛不存在', null);
    }

    const xiaRow = xiaRows[0];
    const xiaLat = xiaRow.latitude === null ? null : Number(xiaRow.latitude);
    const xiaLng = xiaRow.longitude === null ? null : Number(xiaRow.longitude);
    if (xiaLat === null || xiaLng === null) {
      return xiaFail(xiaRes, 404, 404, '该海岛暂无可用于计算的坐标数据', null);
    }

    const xiaSun = xiaCalcSunlight(xiaDateText, xiaLat, xiaLng);
    const xiaData = Object.assign({
      island: {
        id: xiaRow.id,
        slug: xiaRow.slug,
        name: xiaRow.name,
        latitude: Math.round(xiaLat * 10000) / 10000,
        longitude: Math.round(xiaLng * 10000) / 10000,
        homestayCount: Number(xiaRow.homestay_count) || 0
      },
      date: xiaDateText,
      timezone: 'Asia/Shanghai'
    }, xiaSun);

    console.log('[xia] GET /api/sunlight 海岛=' + xiaRow.name + ' 日期=' + xiaDateText + ' 日出=' + xiaSun.xiaSunrise + ' 日落=' + xiaSun.xiaSunset);
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaGetSunlight };

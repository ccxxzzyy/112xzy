/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 游玩点控制器：按海岛筛选游玩点列表。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk } = require('../utils/xiaResponse');
const { xiaMapSpot } = require('../utils/xiaMapper');

/** GET /api/spots?islandId= 游玩点列表 */
async function xiaListSpots(xiaReq, xiaRes, xiaNext) {
  const xiaIslandId = Number(xiaReq.query.islandId) || 0;

  try {
    const xiaConditions = ['s.deleted = 0', "s.status = 'online'"];
    const xiaParams = {};

    if (xiaIslandId > 0) {
      xiaConditions.push('s.island_id = :islandId');
      xiaParams.islandId = xiaIslandId;
    }

    const [xiaRows] = await xiaPool.query(
      `SELECT s.*, i.name AS island_name
       FROM xia_spot s
       JOIN xia_island i ON i.id = s.island_id
       WHERE ${xiaConditions.join(' AND ')}
       ORDER BY s.island_id ASC, s.id ASC`,
      xiaParams
    );

    const xiaList = xiaRows.map(xiaMapSpot);
    console.log('[xia] GET /api/spots islandId=' + (xiaIslandId || '全部') + ' 结果条数：', xiaList.length);
    return xiaOk(xiaRes, '获取成功', xiaList);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaListSpots };

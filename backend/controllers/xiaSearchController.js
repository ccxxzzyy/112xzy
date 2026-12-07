/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 搜索控制器：关键字联合搜索民宿与游玩点。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk } = require('../utils/xiaResponse');
const { xiaMapHomestayCard, xiaMapSpot } = require('../utils/xiaMapper');

const XIA_SEARCH_LIMIT = 20;

/** GET /api/search?kw= 联合搜索 */
async function xiaSearch(xiaReq, xiaRes, xiaNext) {
  const xiaKeyword = String(xiaReq.query.kw || '').trim();

  try {
    if (!xiaKeyword) {
      console.log('[xia] GET /api/search 空关键字，返回空结果');
      return xiaOk(xiaRes, '获取成功', { keyword: '', homestays: [], spots: [] });
    }

    const xiaLike = '%' + xiaKeyword + '%';

    const [xiaHomestayRows] = await xiaPool.query(
      `SELECT h.*, i.name AS island_name
       FROM xia_homestay h
       JOIN xia_island i ON i.id = h.island_id AND i.deleted = 0
       WHERE h.deleted = 0 AND h.status = 'online'
         AND (h.name LIKE :keyword OR h.address LIKE :keyword OR h.tags LIKE :keyword)
       ORDER BY h.rating DESC, h.review_count DESC, h.id ASC
       LIMIT ${XIA_SEARCH_LIMIT}`,
      { keyword: xiaLike }
    );

    const [xiaSpotRows] = await xiaPool.query(
      `SELECT s.*, i.name AS island_name
       FROM xia_spot s
       JOIN xia_island i ON i.id = s.island_id AND i.deleted = 0
       WHERE s.deleted = 0 AND s.status = 'online'
         AND (s.name LIKE :keyword OR s.description LIKE :keyword OR s.category LIKE :keyword)
       ORDER BY s.island_id ASC, s.id ASC
       LIMIT ${XIA_SEARCH_LIMIT}`,
      { keyword: xiaLike }
    );

    const xiaData = {
      keyword: xiaKeyword,
      homestays: xiaHomestayRows.map(xiaMapHomestayCard),
      spots: xiaSpotRows.map(xiaMapSpot)
    };

    console.log('[xia] GET /api/search kw=' + xiaKeyword + ' 民宿', xiaData.homestays.length, '游玩点', xiaData.spots.length);
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaSearch };

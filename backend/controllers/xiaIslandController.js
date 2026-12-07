/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 海岛控制器：海岛列表与海岛详情（含民宿卡片、游玩点）。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaSplitTags, xiaMapHomestayCard, xiaMapSpot } = require('../utils/xiaMapper');

/** GET /api/islands 海岛列表 */
async function xiaListIslands(xiaReq, xiaRes, xiaNext) {
  try {
    const [xiaRows] = await xiaPool.query(
      `SELECT i.id, i.slug, i.name, i.summary, i.cover, i.tags, i.season,
              (SELECT COUNT(*) FROM xia_homestay xh
                 WHERE xh.island_id = i.id AND xh.deleted = 0 AND xh.status = 'online') AS homestay_count,
              (SELECT COUNT(*) FROM xia_spot xs
                 WHERE xs.island_id = i.id AND xs.deleted = 0 AND xs.status = 'online') AS spot_count
       FROM xia_island i
       WHERE i.deleted = 0
       ORDER BY i.sort_order ASC, i.id ASC`
    );

    const xiaList = xiaRows.map(function (xiaRow) {
      return {
        id: xiaRow.id,
        slug: xiaRow.slug,
        name: xiaRow.name,
        summary: xiaRow.summary,
        cover: xiaRow.cover,
        tags: xiaSplitTags(xiaRow.tags),
        season: xiaRow.season,
        homestayCount: Number(xiaRow.homestay_count) || 0,
        spotCount: Number(xiaRow.spot_count) || 0
      };
    });

    console.log('[xia] GET /api/islands 结果条数：', xiaList.length);
    return xiaOk(xiaRes, '获取成功', xiaList);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** GET /api/islands/:slug 海岛详情 */
async function xiaGetIslandBySlug(xiaReq, xiaRes, xiaNext) {
  const xiaSlug = String(xiaReq.params.slug || '').trim();

  try {
    const [xiaRows] = await xiaPool.query(
      `SELECT id, slug, name, summary, description, cover, tags, season
       FROM xia_island
       WHERE slug = :slug AND deleted = 0
       LIMIT 1`,
      { slug: xiaSlug }
    );

    if (xiaRows.length === 0) {
      return xiaFail(xiaRes, 404, 404, '海岛不存在', null);
    }

    const xiaIsland = xiaRows[0];

    const [xiaHomestayRows] = await xiaPool.query(
      `SELECT h.*, i.name AS island_name
       FROM xia_homestay h
       JOIN xia_island i ON i.id = h.island_id
       WHERE h.island_id = :islandId AND h.deleted = 0 AND h.status = 'online'
       ORDER BY h.rating DESC, h.review_count DESC, h.id ASC`,
      { islandId: xiaIsland.id }
    );

    const [xiaSpotRows] = await xiaPool.query(
      `SELECT s.*, i.name AS island_name
       FROM xia_spot s
       JOIN xia_island i ON i.id = s.island_id
       WHERE s.island_id = :islandId AND s.deleted = 0 AND s.status = 'online'
       ORDER BY s.id ASC`,
      { islandId: xiaIsland.id }
    );

    const xiaData = {
      id: xiaIsland.id,
      slug: xiaIsland.slug,
      name: xiaIsland.name,
      summary: xiaIsland.summary,
      description: xiaIsland.description,
      cover: xiaIsland.cover,
      tags: xiaSplitTags(xiaIsland.tags),
      season: xiaIsland.season,
      homestays: xiaHomestayRows.map(xiaMapHomestayCard),
      spots: xiaSpotRows.map(xiaMapSpot)
    };

    console.log('[xia] GET /api/islands/' + xiaSlug + ' 民宿', xiaData.homestays.length, '游玩点', xiaData.spots.length);
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaListIslands, xiaGetIslandBySlug };

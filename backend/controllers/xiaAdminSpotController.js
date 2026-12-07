/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台游玩点管理控制器：列表（含停用、关键字/海岛筛选、分页）、新增、部分更新、软删除。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaToNumber } = require('../utils/xiaMapper');
const { xiaReadPaging, xiaLikeText, xiaIsTimeText } = require('../utils/xiaAdminHelper');
const XIA_ROUTE_CONFIG = require('../services/route.config');

const XIA_DEFAULT_SPOT_COVER = '/images/island/spot-01.svg';
const XIA_SPOT_CATEGORIES = Object.keys(XIA_ROUTE_CONFIG.categoryTags);

/** 时间取值统一为 HH:mm */
function xiaToTimeText(xiaValue) {
  return String(xiaValue || '').slice(0, 5);
}

/** 行记录转后台游玩点结构 */
function xiaMapAdminSpot(xiaRow) {
  return {
    id: xiaRow.id,
    islandId: xiaRow.island_id,
    islandName: xiaRow.island_name || '',
    name: xiaRow.name,
    category: xiaRow.category,
    cover: xiaRow.cover || '',
    openTime: xiaToTimeText(xiaRow.open_time),
    closeTime: xiaToTimeText(xiaRow.close_time),
    durationMin: xiaToNumber(xiaRow.duration_min),
    ticketPrice: xiaToNumber(xiaRow.ticket_price),
    latitude: xiaToNumber(xiaRow.latitude),
    longitude: xiaToNumber(xiaRow.longitude),
    description: xiaRow.description || '',
    status: xiaRow.status,
    createdAt: xiaRow.created_at
  };
}

/** 查询单个游玩点 */
async function xiaReadSpotRow(xiaId) {
  const [xiaRows] = await xiaPool.query(
    `SELECT s.*, i.name AS island_name
     FROM xia_spot s
     JOIN xia_island i ON i.id = s.island_id
     WHERE s.id = :id
     LIMIT 1`,
    { id: xiaId }
  );
  return xiaRows.length > 0 ? xiaMapAdminSpot(xiaRows[0]) : null;
}

/** 校验海岛存在 */
async function xiaIslandExists(xiaIslandId) {
  const [xiaRows] = await xiaPool.query(
    'SELECT id FROM xia_island WHERE id = :id AND deleted = 0 LIMIT 1',
    { id: xiaIslandId }
  );
  return xiaRows.length > 0;
}

/** GET /api/admin/spots 游玩点列表 */
async function xiaAdminListSpots(xiaReq, xiaRes, xiaNext) {
  const xiaPager = xiaReadPaging(xiaReq.query);
  const xiaKeyword = String(xiaReq.query.keyword || '').trim();
  const xiaIslandId = Number(xiaReq.query.islandId) || 0;

  const xiaConditions = ['s.deleted = 0'];
  const xiaParams = {};

  if (xiaKeyword) {
    xiaConditions.push('(s.name LIKE :keyword OR s.description LIKE :keyword)');
    xiaParams.keyword = xiaLikeText(xiaKeyword);
  }
  if (xiaIslandId > 0) {
    xiaConditions.push('s.island_id = :islandId');
    xiaParams.islandId = xiaIslandId;
  }

  try {
    const [xiaCountRows] = await xiaPool.query(
      `SELECT COUNT(*) AS total FROM xia_spot s WHERE ${xiaConditions.join(' AND ')}`,
      xiaParams
    );
    const xiaTotal = Number(xiaCountRows[0].total) || 0;

    const [xiaRows] = await xiaPool.query(
      `SELECT s.*, i.name AS island_name
       FROM xia_spot s
       JOIN xia_island i ON i.id = s.island_id
       WHERE ${xiaConditions.join(' AND ')}
       ORDER BY s.id DESC
       LIMIT :limit OFFSET :offset`,
      Object.assign({}, xiaParams, { limit: xiaPager.pageSize, offset: xiaPager.offset })
    );

    const xiaData = {
      list: xiaRows.map(xiaMapAdminSpot),
      total: xiaTotal,
      page: xiaPager.page,
      pageSize: xiaPager.pageSize
    };

    console.log('[xia] GET /api/admin/spots keyword=' + (xiaKeyword || '-') + ' total=' + xiaTotal);
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** POST /api/admin/spots 新增游玩点 */
async function xiaAdminCreateSpot(xiaReq, xiaRes, xiaNext) {
  const xiaBody = xiaReq.body || {};
  const xiaName = String(xiaBody.name || '').trim();
  const xiaIslandId = Number(xiaBody.islandId) || 0;
  const xiaOpenTime = String(xiaBody.openTime || '08:00').trim();
  const xiaCloseTime = String(xiaBody.closeTime || '18:00').trim();
  const xiaDuration = Number(xiaBody.durationMin === undefined ? 60 : xiaBody.durationMin);
  const xiaTicketPrice = Number(xiaBody.ticketPrice === undefined ? 0 : xiaBody.ticketPrice);
  const xiaCategory = String(xiaBody.category || 'viewpoint').trim();
  const xiaStatus = xiaBody.status === 'offline' ? 'offline' : 'online';

  if (!xiaName) {
    return xiaFail(xiaRes, 400, 400, '请填写游玩点名称', null);
  }
  if (!Number.isInteger(xiaIslandId) || xiaIslandId < 1) {
    return xiaFail(xiaRes, 400, 400, '请选择所属海岛', null);
  }
  if (!xiaIsTimeText(xiaOpenTime) || !xiaIsTimeText(xiaCloseTime)) {
    return xiaFail(xiaRes, 400, 400, '开放/关闭时间格式应为 HH:mm', null);
  }
  if (xiaOpenTime >= xiaCloseTime) {
    return xiaFail(xiaRes, 400, 400, '关闭时间必须晚于开放时间', null);
  }
  if (!Number.isInteger(xiaDuration) || xiaDuration < 30 || xiaDuration > 600) {
    return xiaFail(xiaRes, 400, 400, 'durationMin 需为 30~600 的整数', null);
  }
  if (!Number.isFinite(xiaTicketPrice) || xiaTicketPrice < 0 || xiaTicketPrice > 100000) {
    return xiaFail(xiaRes, 400, 400, '门票价格需在 0~100000 元之间', null);
  }
  if (XIA_SPOT_CATEGORIES.indexOf(xiaCategory) === -1) {
    return xiaFail(xiaRes, 400, 400, '游玩点分类不合法', null);
  }

  try {
    if (!(await xiaIslandExists(xiaIslandId))) {
      return xiaFail(xiaRes, 400, 400, '所属海岛不存在', null);
    }

    const [xiaResult] = await xiaPool.query(
      `INSERT INTO xia_spot
         (island_id, name, category, cover, open_time, close_time, duration_min,
          ticket_price, latitude, longitude, description, status)
       VALUES
         (:islandId, :name, :category, :cover, :openTime, :closeTime, :durationMin,
          :ticketPrice, :latitude, :longitude, :description, :status)`,
      {
        islandId: xiaIslandId,
        name: xiaName,
        category: xiaCategory,
        cover: String(xiaBody.cover || '').trim() || XIA_DEFAULT_SPOT_COVER,
        openTime: xiaOpenTime,
        closeTime: xiaCloseTime,
        durationMin: xiaDuration,
        ticketPrice: xiaTicketPrice,
        latitude: Number.isFinite(Number(xiaBody.latitude)) ? Number(xiaBody.latitude) : null,
        longitude: Number.isFinite(Number(xiaBody.longitude)) ? Number(xiaBody.longitude) : null,
        description: String(xiaBody.description || '').trim(),
        status: xiaStatus
      }
    );

    const xiaRow = await xiaReadSpotRow(xiaResult.insertId);
    console.log('[xia] 新增游玩点成功：id=' + xiaResult.insertId + ' name=' + xiaName);
    return xiaOk(xiaRes, '新增成功', xiaRow);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** PUT /api/admin/spots/:id 部分更新游玩点 */
async function xiaAdminUpdateSpot(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;
  const xiaBody = xiaReq.body || {};

  try {
    const [xiaExistsRows] = await xiaPool.query(
      'SELECT id, open_time, close_time FROM xia_spot WHERE id = :id AND deleted = 0 LIMIT 1',
      { id: xiaId }
    );
    if (xiaExistsRows.length === 0) {
      return xiaFail(xiaRes, 404, 404, '游玩点不存在', null);
    }

    const xiaSets = [];
    const xiaParams = { id: xiaId };

    if (xiaBody.name !== undefined) {
      const xiaName = String(xiaBody.name).trim();
      if (!xiaName) {
        return xiaFail(xiaRes, 400, 400, '游玩点名称不能为空', null);
      }
      xiaSets.push('name = :name');
      xiaParams.name = xiaName;
    }
    if (xiaBody.islandId !== undefined) {
      const xiaIslandId = Number(xiaBody.islandId) || 0;
      if (!Number.isInteger(xiaIslandId) || xiaIslandId < 1) {
        return xiaFail(xiaRes, 400, 400, '请选择所属海岛', null);
      }
      if (!(await xiaIslandExists(xiaIslandId))) {
        return xiaFail(xiaRes, 400, 400, '所属海岛不存在', null);
      }
      xiaSets.push('island_id = :islandId');
      xiaParams.islandId = xiaIslandId;
    }
    if (xiaBody.category !== undefined) {
      const xiaCategory = String(xiaBody.category).trim();
      if (XIA_SPOT_CATEGORIES.indexOf(xiaCategory) === -1) {
        return xiaFail(xiaRes, 400, 400, '游玩点分类不合法', null);
      }
      xiaSets.push('category = :category');
      xiaParams.category = xiaCategory;
    }
    if (xiaBody.cover !== undefined) {
      xiaSets.push('cover = :cover');
      xiaParams.cover = String(xiaBody.cover || '').trim() || XIA_DEFAULT_SPOT_COVER;
    }
    if (xiaBody.openTime !== undefined || xiaBody.closeTime !== undefined) {
      const xiaOpenTime = xiaBody.openTime !== undefined ? String(xiaBody.openTime).trim() : xiaToTimeText(xiaExistsRows[0].open_time);
      const xiaCloseTime = xiaBody.closeTime !== undefined ? String(xiaBody.closeTime).trim() : xiaToTimeText(xiaExistsRows[0].close_time);
      if (!xiaIsTimeText(xiaOpenTime) || !xiaIsTimeText(xiaCloseTime)) {
        return xiaFail(xiaRes, 400, 400, '开放/关闭时间格式应为 HH:mm', null);
      }
      if (xiaOpenTime >= xiaCloseTime) {
        return xiaFail(xiaRes, 400, 400, '关闭时间必须晚于开放时间', null);
      }
      xiaSets.push('open_time = :openTime');
      xiaSets.push('close_time = :closeTime');
      xiaParams.openTime = xiaOpenTime;
      xiaParams.closeTime = xiaCloseTime;
    }
    if (xiaBody.durationMin !== undefined) {
      const xiaDuration = Number(xiaBody.durationMin);
      if (!Number.isInteger(xiaDuration) || xiaDuration < 30 || xiaDuration > 600) {
        return xiaFail(xiaRes, 400, 400, 'durationMin 需为 30~600 的整数', null);
      }
      xiaSets.push('duration_min = :durationMin');
      xiaParams.durationMin = xiaDuration;
    }
    if (xiaBody.ticketPrice !== undefined) {
      const xiaTicketPrice = Number(xiaBody.ticketPrice);
      if (!Number.isFinite(xiaTicketPrice) || xiaTicketPrice < 0 || xiaTicketPrice > 100000) {
        return xiaFail(xiaRes, 400, 400, '门票价格需在 0~100000 元之间', null);
      }
      xiaSets.push('ticket_price = :ticketPrice');
      xiaParams.ticketPrice = xiaTicketPrice;
    }
    if (xiaBody.latitude !== undefined) {
      xiaSets.push('latitude = :latitude');
      xiaParams.latitude = Number.isFinite(Number(xiaBody.latitude)) ? Number(xiaBody.latitude) : null;
    }
    if (xiaBody.longitude !== undefined) {
      xiaSets.push('longitude = :longitude');
      xiaParams.longitude = Number.isFinite(Number(xiaBody.longitude)) ? Number(xiaBody.longitude) : null;
    }
    if (xiaBody.description !== undefined) {
      xiaSets.push('description = :description');
      xiaParams.description = String(xiaBody.description || '').trim();
    }
    if (xiaBody.status !== undefined) {
      if (xiaBody.status !== 'online' && xiaBody.status !== 'offline') {
        return xiaFail(xiaRes, 400, 400, 'status 只能为 online 或 offline', null);
      }
      xiaSets.push('status = :status');
      xiaParams.status = xiaBody.status;
    }

    if (xiaSets.length === 0) {
      return xiaFail(xiaRes, 400, 400, '没有需要更新的字段', null);
    }

    await xiaPool.query(
      `UPDATE xia_spot SET ${xiaSets.join(', ')} WHERE id = :id AND deleted = 0`,
      xiaParams
    );

    const xiaRow = await xiaReadSpotRow(xiaId);
    console.log('[xia] 更新游玩点成功：id=' + xiaId);
    return xiaOk(xiaRes, '更新成功', xiaRow);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** DELETE /api/admin/spots/:id 软删除游玩点 */
async function xiaAdminDeleteSpot(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;

  try {
    const [xiaResult] = await xiaPool.query(
      'UPDATE xia_spot SET deleted = 1 WHERE id = :id AND deleted = 0',
      { id: xiaId }
    );

    if (xiaResult.affectedRows === 0) {
      return xiaFail(xiaRes, 404, 404, '游玩点不存在或已删除', null);
    }

    console.log('[xia] 软删除游玩点：id=' + xiaId);
    return xiaOk(xiaRes, '删除成功', { id: xiaId });
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = {
  xiaAdminListSpots,
  xiaAdminCreateSpot,
  xiaAdminUpdateSpot,
  xiaAdminDeleteSpot
};

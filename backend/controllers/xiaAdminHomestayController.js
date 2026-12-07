/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台民宿管理控制器：列表（含下架、搜索、分页）、新增、部分更新、软删除。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaParseJsonArray, xiaSplitTags, xiaToNumber } = require('../utils/xiaMapper');
const { xiaReadPaging, xiaLikeText, xiaToJsonField, xiaToListField } = require('../utils/xiaAdminHelper');

const XIA_DEFAULT_COVER = '/images/hs/hs-01.svg';

/** 行记录转后台民宿结构 */
function xiaMapAdminHomestay(xiaRow) {
  return {
    id: xiaRow.id,
    islandId: xiaRow.island_id,
    islandName: xiaRow.island_name || '',
    name: xiaRow.name,
    cover: xiaRow.cover,
    images: xiaParseJsonArray(xiaRow.images),
    price: xiaToNumber(xiaRow.price),
    maxGuests: xiaToNumber(xiaRow.max_guests),
    bedrooms: xiaToNumber(xiaRow.bedrooms),
    beds: xiaToNumber(xiaRow.beds),
    tags: xiaSplitTags(xiaRow.tags),
    facilities: xiaParseJsonArray(xiaRow.facilities),
    address: xiaRow.address || '',
    latitude: xiaToNumber(xiaRow.latitude),
    longitude: xiaToNumber(xiaRow.longitude),
    rating: xiaToNumber(xiaRow.rating),
    reviewCount: xiaToNumber(xiaRow.review_count),
    description: xiaRow.description || '',
    status: xiaRow.status,
    createdAt: xiaRow.created_at,
    updatedAt: xiaRow.updated_at
  };
}

/** 查询单个民宿 */
async function xiaReadHomestayRow(xiaId) {
  const [xiaRows] = await xiaPool.query(
    `SELECT h.*, i.name AS island_name
     FROM xia_homestay h
     JOIN xia_island i ON i.id = h.island_id
     WHERE h.id = :id
     LIMIT 1`,
    { id: xiaId }
  );
  return xiaRows.length > 0 ? xiaMapAdminHomestay(xiaRows[0]) : null;
}

/** 校验海岛存在 */
async function xiaIslandExists(xiaIslandId) {
  const [xiaRows] = await xiaPool.query(
    'SELECT id FROM xia_island WHERE id = :id AND deleted = 0 LIMIT 1',
    { id: xiaIslandId }
  );
  return xiaRows.length > 0;
}

/** GET /api/admin/homestays 民宿列表 */
async function xiaAdminListHomestays(xiaReq, xiaRes, xiaNext) {
  const xiaPager = xiaReadPaging(xiaReq.query);
  const xiaKeyword = String(xiaReq.query.keyword || '').trim();
  const xiaIslandId = Number(xiaReq.query.islandId) || 0;

  const xiaConditions = ['h.deleted = 0'];
  const xiaParams = {};

  if (xiaKeyword) {
    xiaConditions.push('(h.name LIKE :keyword OR h.address LIKE :keyword OR h.tags LIKE :keyword)');
    xiaParams.keyword = xiaLikeText(xiaKeyword);
  }
  if (xiaIslandId > 0) {
    xiaConditions.push('h.island_id = :islandId');
    xiaParams.islandId = xiaIslandId;
  }

  try {
    const [xiaCountRows] = await xiaPool.query(
      `SELECT COUNT(*) AS total FROM xia_homestay h WHERE ${xiaConditions.join(' AND ')}`,
      xiaParams
    );
    const xiaTotal = Number(xiaCountRows[0].total) || 0;

    const [xiaRows] = await xiaPool.query(
      `SELECT h.*, i.name AS island_name
       FROM xia_homestay h
       JOIN xia_island i ON i.id = h.island_id
       WHERE ${xiaConditions.join(' AND ')}
       ORDER BY h.id DESC
       LIMIT :limit OFFSET :offset`,
      Object.assign({}, xiaParams, { limit: xiaPager.pageSize, offset: xiaPager.offset })
    );

    const xiaData = {
      list: xiaRows.map(xiaMapAdminHomestay),
      total: xiaTotal,
      page: xiaPager.page,
      pageSize: xiaPager.pageSize
    };

    console.log('[xia] GET /api/admin/homestays keyword=' + (xiaKeyword || '-') + ' total=' + xiaTotal);
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** POST /api/admin/homestays 新增民宿 */
async function xiaAdminCreateHomestay(xiaReq, xiaRes, xiaNext) {
  const xiaBody = xiaReq.body || {};
  const xiaName = String(xiaBody.name || '').trim();
  const xiaIslandId = Number(xiaBody.islandId) || 0;
  const xiaPrice = Number(xiaBody.price);

  if (!xiaName) {
    return xiaFail(xiaRes, 400, 400, '请填写民宿名称', null);
  }
  if (!Number.isInteger(xiaIslandId) || xiaIslandId < 1) {
    return xiaFail(xiaRes, 400, 400, '请选择所属海岛', null);
  }
  if (!Number.isFinite(xiaPrice) || xiaPrice < 0 || xiaPrice > 100000) {
    return xiaFail(xiaRes, 400, 400, '请填写正确的每晚价格（0~100000 元）', null);
  }

  const xiaMaxGuests = Number.isInteger(Number(xiaBody.maxGuests)) && Number(xiaBody.maxGuests) > 0 ? Number(xiaBody.maxGuests) : 2;
  const xiaBedrooms = Number.isInteger(Number(xiaBody.bedrooms)) && Number(xiaBody.bedrooms) > 0 ? Number(xiaBody.bedrooms) : 1;
  const xiaBeds = Number.isInteger(Number(xiaBody.beds)) && Number(xiaBody.beds) > 0 ? Number(xiaBody.beds) : 1;
  const xiaRating = Number(xiaBody.rating);
  const xiaStatus = xiaBody.status === 'offline' ? 'offline' : 'online';

  if (xiaBody.rating !== undefined && (!Number.isFinite(xiaRating) || xiaRating < 0 || xiaRating > 5)) {
    return xiaFail(xiaRes, 400, 400, 'rating 需为 0~5 的数字', null);
  }

  try {
    if (!(await xiaIslandExists(xiaIslandId))) {
      return xiaFail(xiaRes, 400, 400, '所属海岛不存在', null);
    }

    const [xiaResult] = await xiaPool.query(
      `INSERT INTO xia_homestay
         (island_id, name, cover, images, price, max_guests, bedrooms, beds, tags, facilities,
          address, latitude, longitude, rating, review_count, description, status)
       VALUES
         (:islandId, :name, :cover, :images, :price, :maxGuests, :bedrooms, :beds, :tags, :facilities,
          :address, :latitude, :longitude, :rating, :reviewCount, :description, :status)`,
      {
        islandId: xiaIslandId,
        name: xiaName,
        cover: String(xiaBody.cover || '').trim() || XIA_DEFAULT_COVER,
        images: xiaToJsonField(xiaBody.images) || '[]',
        price: xiaPrice,
        maxGuests: xiaMaxGuests,
        bedrooms: xiaBedrooms,
        beds: xiaBeds,
        tags: xiaToListField(xiaBody.tags) || '',
        facilities: xiaToJsonField(xiaBody.facilities) || '[]',
        address: String(xiaBody.address || '').trim(),
        latitude: Number.isFinite(Number(xiaBody.latitude)) ? Number(xiaBody.latitude) : null,
        longitude: Number.isFinite(Number(xiaBody.longitude)) ? Number(xiaBody.longitude) : null,
        rating: Number.isFinite(xiaRating) ? xiaRating : 0,
        reviewCount: Number.isInteger(Number(xiaBody.reviewCount)) ? Number(xiaBody.reviewCount) : 0,
        description: String(xiaBody.description || '').trim(),
        status: xiaStatus
      }
    );

    const xiaRow = await xiaReadHomestayRow(xiaResult.insertId);
    console.log('[xia] 新增民宿成功：id=' + xiaResult.insertId + ' name=' + xiaName);
    return xiaOk(xiaRes, '新增成功', xiaRow);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** PUT /api/admin/homestays/:id 部分更新民宿 */
async function xiaAdminUpdateHomestay(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;
  const xiaBody = xiaReq.body || {};

  try {
    const [xiaExistsRows] = await xiaPool.query(
      'SELECT id FROM xia_homestay WHERE id = :id AND deleted = 0 LIMIT 1',
      { id: xiaId }
    );
    if (xiaExistsRows.length === 0) {
      return xiaFail(xiaRes, 404, 404, '民宿不存在', null);
    }

    const xiaSets = [];
    const xiaParams = { id: xiaId };

    if (xiaBody.name !== undefined) {
      const xiaName = String(xiaBody.name).trim();
      if (!xiaName) {
        return xiaFail(xiaRes, 400, 400, '民宿名称不能为空', null);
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
    if (xiaBody.cover !== undefined) {
      xiaSets.push('cover = :cover');
      xiaParams.cover = String(xiaBody.cover || '').trim() || XIA_DEFAULT_COVER;
    }
    if (xiaBody.images !== undefined) {
      xiaSets.push('images = :images');
      xiaParams.images = xiaToJsonField(xiaBody.images) || '[]';
    }
    if (xiaBody.price !== undefined) {
      const xiaPrice = Number(xiaBody.price);
      if (!Number.isFinite(xiaPrice) || xiaPrice < 0 || xiaPrice > 100000) {
        return xiaFail(xiaRes, 400, 400, '请填写正确的每晚价格（0~100000 元）', null);
      }
      xiaSets.push('price = :price');
      xiaParams.price = xiaPrice;
    }
    if (xiaBody.maxGuests !== undefined) {
      const xiaMaxGuests = Number(xiaBody.maxGuests);
      if (!Number.isInteger(xiaMaxGuests) || xiaMaxGuests < 1) {
        return xiaFail(xiaRes, 400, 400, 'maxGuests 需为正整数', null);
      }
      xiaSets.push('max_guests = :maxGuests');
      xiaParams.maxGuests = xiaMaxGuests;
    }
    if (xiaBody.bedrooms !== undefined) {
      const xiaBedrooms = Number(xiaBody.bedrooms);
      if (!Number.isInteger(xiaBedrooms) || xiaBedrooms < 1) {
        return xiaFail(xiaRes, 400, 400, 'bedrooms 需为正整数', null);
      }
      xiaSets.push('bedrooms = :bedrooms');
      xiaParams.bedrooms = xiaBedrooms;
    }
    if (xiaBody.beds !== undefined) {
      const xiaBeds = Number(xiaBody.beds);
      if (!Number.isInteger(xiaBeds) || xiaBeds < 1) {
        return xiaFail(xiaRes, 400, 400, 'beds 需为正整数', null);
      }
      xiaSets.push('beds = :beds');
      xiaParams.beds = xiaBeds;
    }
    if (xiaBody.tags !== undefined) {
      xiaSets.push('tags = :tags');
      xiaParams.tags = xiaToListField(xiaBody.tags) || '';
    }
    if (xiaBody.facilities !== undefined) {
      xiaSets.push('facilities = :facilities');
      xiaParams.facilities = xiaToJsonField(xiaBody.facilities) || '[]';
    }
    if (xiaBody.address !== undefined) {
      xiaSets.push('address = :address');
      xiaParams.address = String(xiaBody.address || '').trim();
    }
    if (xiaBody.latitude !== undefined) {
      xiaSets.push('latitude = :latitude');
      xiaParams.latitude = Number.isFinite(Number(xiaBody.latitude)) ? Number(xiaBody.latitude) : null;
    }
    if (xiaBody.longitude !== undefined) {
      xiaSets.push('longitude = :longitude');
      xiaParams.longitude = Number.isFinite(Number(xiaBody.longitude)) ? Number(xiaBody.longitude) : null;
    }
    if (xiaBody.rating !== undefined) {
      const xiaRating = Number(xiaBody.rating);
      if (!Number.isFinite(xiaRating) || xiaRating < 0 || xiaRating > 5) {
        return xiaFail(xiaRes, 400, 400, 'rating 需为 0~5 的数字', null);
      }
      xiaSets.push('rating = :rating');
      xiaParams.rating = xiaRating;
    }
    if (xiaBody.reviewCount !== undefined) {
      const xiaReviewCount = Number(xiaBody.reviewCount);
      if (!Number.isInteger(xiaReviewCount) || xiaReviewCount < 0) {
        return xiaFail(xiaRes, 400, 400, 'reviewCount 需为非负整数', null);
      }
      xiaSets.push('review_count = :reviewCount');
      xiaParams.reviewCount = xiaReviewCount;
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
      `UPDATE xia_homestay SET ${xiaSets.join(', ')} WHERE id = :id AND deleted = 0`,
      xiaParams
    );

    const xiaRow = await xiaReadHomestayRow(xiaId);
    console.log('[xia] 更新民宿成功：id=' + xiaId);
    return xiaOk(xiaRes, '更新成功', xiaRow);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** DELETE /api/admin/homestays/:id 软删除民宿 */
async function xiaAdminDeleteHomestay(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;

  try {
    const [xiaResult] = await xiaPool.query(
      'UPDATE xia_homestay SET deleted = 1 WHERE id = :id AND deleted = 0',
      { id: xiaId }
    );

    if (xiaResult.affectedRows === 0) {
      return xiaFail(xiaRes, 404, 404, '民宿不存在或已删除', null);
    }

    console.log('[xia] 软删除民宿：id=' + xiaId);
    return xiaOk(xiaRes, '删除成功', { id: xiaId });
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = {
  xiaAdminListHomestays,
  xiaAdminCreateHomestay,
  xiaAdminUpdateHomestay,
  xiaAdminDeleteHomestay
};

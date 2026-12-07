/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 民宿控制器：列表（分页、价格/人数/标签筛选、贝叶斯排序）、详情、评价列表。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const {
  xiaToNumber,
  xiaParseJsonArray,
  xiaSplitTags,
  xiaMapHomestayCard,
  xiaMapReview
} = require('../utils/xiaMapper');

const XIA_DEFAULT_PAGE_SIZE = 10;
const XIA_MAX_PAGE_SIZE = 50;

/** 解析分页参数，返回合法整数 */
function xiaParsePagination(xiaQuery) {
  let xiaPage = parseInt(xiaQuery.page, 10);
  let xiaPageSize = parseInt(xiaQuery.pageSize, 10);

  if (!Number.isFinite(xiaPage) || xiaPage < 1) {
    xiaPage = 1;
  }
  if (!Number.isFinite(xiaPageSize) || xiaPageSize < 1) {
    xiaPageSize = XIA_DEFAULT_PAGE_SIZE;
  }
  if (xiaPageSize > XIA_MAX_PAGE_SIZE) {
    xiaPageSize = XIA_MAX_PAGE_SIZE;
  }

  return { xiaPage: xiaPage, xiaPageSize: xiaPageSize };
}

/** 内存排序（数据量小，便于贝叶斯平均统一排序后分页） */
function xiaSortHomestayCards(xiaList, xiaSort) {
  const xiaSorted = xiaList.slice();

  if (xiaSort === 'price-asc') {
    xiaSorted.sort(function (xiaA, xiaB) {
      return xiaA.price - xiaB.price || xiaA.id - xiaB.id;
    });
  } else if (xiaSort === 'price-desc') {
    xiaSorted.sort(function (xiaA, xiaB) {
      return xiaB.price - xiaA.price || xiaA.id - xiaB.id;
    });
  } else if (xiaSort === 'rating') {
    xiaSorted.sort(function (xiaA, xiaB) {
      return xiaB.rating - xiaA.rating || xiaB.reviewCount - xiaA.reviewCount || xiaA.id - xiaB.id;
    });
  } else {
    // 默认 bayes：贝叶斯平均分降序
    xiaSorted.sort(function (xiaA, xiaB) {
      return xiaB.bayesScore - xiaA.bayesScore || xiaB.reviewCount - xiaA.reviewCount || xiaA.id - xiaB.id;
    });
  }

  return xiaSorted;
}

/** GET /api/homestays 民宿列表 */
async function xiaListHomestays(xiaReq, xiaRes, xiaNext) {
  const xiaPager = xiaParsePagination(xiaReq.query);
  const xiaQuery = xiaReq.query || {};

  try {
    const xiaConditions = ['h.deleted = 0', "h.status = 'online'"];
    const xiaParams = {};

    const xiaIslandId = Number(xiaQuery.islandId) || 0;
    if (xiaIslandId > 0) {
      xiaConditions.push('h.island_id = :islandId');
      xiaParams.islandId = xiaIslandId;
    }

    const xiaKeyword = String(xiaQuery.keyword || '').trim();
    if (xiaKeyword) {
      xiaConditions.push('(h.name LIKE :keyword OR h.address LIKE :keyword OR h.tags LIKE :keyword)');
      xiaParams.keyword = '%' + xiaKeyword + '%';
    }

    const xiaMinPrice = Number(xiaQuery.minPrice);
    if (Number.isFinite(xiaMinPrice) && xiaQuery.minPrice !== '' && xiaQuery.minPrice !== undefined) {
      xiaConditions.push('h.price >= :minPrice');
      xiaParams.minPrice = xiaMinPrice;
    }

    const xiaMaxPrice = Number(xiaQuery.maxPrice);
    if (Number.isFinite(xiaMaxPrice) && xiaQuery.maxPrice !== '' && xiaQuery.maxPrice !== undefined) {
      xiaConditions.push('h.price <= :maxPrice');
      xiaParams.maxPrice = xiaMaxPrice;
    }

    const xiaGuests = Number(xiaQuery.guests) || 0;
    if (xiaGuests > 0) {
      xiaConditions.push('h.max_guests >= :guests');
      xiaParams.guests = xiaGuests;
    }

    const xiaTagList = String(xiaQuery.tags || '')
      .split(',')
      .map(function (xiaTag) {
        return xiaTag.trim();
      })
      .filter(Boolean);
    xiaTagList.forEach(function (xiaTag, xiaIndex) {
      const xiaKey = 'tag' + xiaIndex;
      xiaConditions.push('h.tags LIKE :' + xiaKey);
      xiaParams[xiaKey] = '%' + xiaTag + '%';
    });

    const [xiaRows] = await xiaPool.query(
      `SELECT h.*, i.name AS island_name
       FROM xia_homestay h
       JOIN xia_island i ON i.id = h.island_id AND i.deleted = 0
       WHERE ${xiaConditions.join(' AND ')}`,
      xiaParams
    );

    const xiaSort = String(xiaQuery.sort || 'bayes').trim();
    const xiaAllCards = xiaSortHomestayCards(xiaRows.map(xiaMapHomestayCard), xiaSort);
    const xiaTotal = xiaAllCards.length;
    const xiaOffset = (xiaPager.xiaPage - 1) * xiaPager.xiaPageSize;
    const xiaList = xiaAllCards.slice(xiaOffset, xiaOffset + xiaPager.xiaPageSize);

    const xiaData = {
      list: xiaList,
      total: xiaTotal,
      page: xiaPager.xiaPage,
      pageSize: xiaPager.xiaPageSize,
      hasMore: xiaOffset + xiaList.length < xiaTotal
    };

    console.log('[xia] GET /api/homestays sort=' + xiaSort + ' total=' + xiaTotal + ' 返回=' + xiaList.length);
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** GET /api/homestays/:id 民宿详情 */
async function xiaGetHomestayDetail(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;

  try {
    const [xiaRows] = await xiaPool.query(
      `SELECT h.*, i.name AS island_name, i.slug AS island_slug
       FROM xia_homestay h
       JOIN xia_island i ON i.id = h.island_id
       WHERE h.id = :id AND h.deleted = 0
       LIMIT 1`,
      { id: xiaId }
    );

    if (xiaRows.length === 0) {
      return xiaFail(xiaRes, 404, 404, '民宿不存在', null);
    }

    const xiaRow = xiaRows[0];

    const [xiaReviewRows] = await xiaPool.query(
      `SELECT r.id, r.rating, r.content, r.created_at, u.username, u.avatar
       FROM xia_review r
       LEFT JOIN xia_user u ON u.id = r.user_id
       WHERE r.homestay_id = :homestayId AND r.deleted = 0
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 3`,
      { homestayId: xiaId }
    );

    const xiaData = {
      id: xiaRow.id,
      name: xiaRow.name,
      cover: xiaRow.cover,
      images: xiaParseJsonArray(xiaRow.images),
      price: xiaToNumber(xiaRow.price),
      maxGuests: xiaToNumber(xiaRow.max_guests),
      bedrooms: xiaToNumber(xiaRow.bedrooms),
      beds: xiaToNumber(xiaRow.beds),
      tags: xiaSplitTags(xiaRow.tags),
      facilities: xiaParseJsonArray(xiaRow.facilities),
      address: xiaRow.address,
      latitude: xiaToNumber(xiaRow.latitude),
      longitude: xiaToNumber(xiaRow.longitude),
      rating: xiaToNumber(xiaRow.rating),
      reviewCount: xiaToNumber(xiaRow.review_count),
      description: xiaRow.description,
      status: xiaRow.status,
      island: {
        id: xiaRow.island_id,
        name: xiaRow.island_name,
        slug: xiaRow.island_slug
      },
      reviews: xiaReviewRows.map(xiaMapReview)
    };

    console.log('[xia] GET /api/homestays/' + xiaId + ' 最近评价', xiaData.reviews.length, '条');
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** GET /api/homestays/:id/reviews 民宿评价分页列表 */
async function xiaListHomestayReviews(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;
  const xiaPager = xiaParsePagination(xiaReq.query);
  const xiaOffset = (xiaPager.xiaPage - 1) * xiaPager.xiaPageSize;

  try {
    const [xiaCountRows] = await xiaPool.query(
      'SELECT COUNT(*) AS total FROM xia_review WHERE homestay_id = :homestayId AND deleted = 0',
      { homestayId: xiaId }
    );
    const xiaTotal = Number(xiaCountRows[0].total) || 0;

    const [xiaRows] = await xiaPool.query(
      `SELECT r.id, r.rating, r.content, r.created_at, u.username, u.avatar
       FROM xia_review r
       LEFT JOIN xia_user u ON u.id = r.user_id
       WHERE r.homestay_id = :homestayId AND r.deleted = 0
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT :limit OFFSET :offset`,
      {
        homestayId: xiaId,
        limit: xiaPager.xiaPageSize,
        offset: xiaOffset
      }
    );

    const xiaData = {
      list: xiaRows.map(xiaMapReview),
      total: xiaTotal,
      page: xiaPager.xiaPage,
      pageSize: xiaPager.xiaPageSize
    };

    console.log('[xia] GET /api/homestays/' + xiaId + '/reviews total=' + xiaTotal + ' 返回=' + xiaData.list.length);
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaListHomestays, xiaGetHomestayDetail, xiaListHomestayReviews };

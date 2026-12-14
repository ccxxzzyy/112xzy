/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-14 | 大模型：DeepSeek-V4.1-Flash
 *
 * 价格定位接口：按海岛聚合同岛民宿的人均每晚价格与评分，返回散点、分位数与统计值，
 * 供前台「同岛价格定位图」绘制性价比象限。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');

/** 线性插值分位数 */
function xiaQuantile(xiaSorted, xiaQ) {
  if (!xiaSorted.length) {
    return 0;
  }
  const xiaPos = (xiaSorted.length - 1) * xiaQ;
  const xiaBase = Math.floor(xiaPos);
  const xiaRest = xiaPos - xiaBase;
  if (xiaSorted[xiaBase + 1] === undefined) {
    return xiaSorted[xiaBase];
  }
  return xiaSorted[xiaBase] + xiaRest * (xiaSorted[xiaBase + 1] - xiaSorted[xiaBase]);
}

function xiaRound(xiaValue, xiaDigits) {
  const xiaFactor = Math.pow(10, xiaDigits);
  return Math.round(Number(xiaValue) * xiaFactor) / xiaFactor;
}

/** GET /api/price-map?islandId=1 */
async function xiaGetPriceMap(xiaReq, xiaRes, xiaNext) {
  try {
    const xiaIslandId = Number(xiaReq.query.islandId || 0);
    const xiaParams = [];
    let xiaWhere = 'h.deleted = 0 AND h.status = \'online\' AND h.review_count > 0 AND h.max_guests > 0';
    if (xiaIslandId) {
      xiaWhere += ' AND h.island_id = ?';
      xiaParams.push(xiaIslandId);
    }

    let xiaIsland = null;
    if (xiaIslandId) {
      const [xiaIslandRows] = await xiaPool.query(
        'SELECT id, name, slug FROM xia_island WHERE id = ? AND deleted = 0',
        [xiaIslandId]
      );
      if (!xiaIslandRows.length) {
        return xiaFail(xiaRes, 404, 404, '海岛不存在', null);
      }
      xiaIsland = xiaIslandRows[0];
    }

    const [xiaRows] = await xiaPool.query(
      `SELECT h.id, h.name, h.price, h.max_guests, h.rating, h.review_count, i.name AS island_name
         FROM xia_homestay h
         JOIN xia_island i ON i.id = h.island_id
        WHERE ${xiaWhere}
        ORDER BY h.rating DESC, h.review_count DESC
        LIMIT 120`,
      xiaParams
    );

    if (!xiaRows.length) {
      return xiaOk(xiaRes, '该范围内暂无可对比的民宿', {
        island: xiaIsland,
        points: [],
        stats: null
      });
    }

    const xiaPoints = xiaRows.map(function (xiaRow) {
      const xiaPrice = Number(xiaRow.price);
      const xiaGuests = Math.max(1, Number(xiaRow.max_guests));
      return {
        id: xiaRow.id,
        name: xiaRow.name,
        islandName: xiaRow.island_name,
        price: xiaRound(xiaPrice, 0),
        guests: xiaGuests,
        pricePerPerson: xiaRound(xiaPrice / xiaGuests, 1),
        rating: Number(xiaRow.rating),
        reviewCount: Number(xiaRow.review_count)
      };
    });

    const xiaPrices = xiaPoints.map(function (xiaPoint) {
      return xiaPoint.pricePerPerson;
    }).sort(function (xiaA, xiaB) {
      return xiaA - xiaB;
    });
    const xiaRatings = xiaPoints.map(function (xiaPoint) {
      return xiaPoint.rating;
    });
    const xiaSum = xiaPrices.reduce(function (xiaAcc, xiaCur) {
      return xiaAcc + xiaCur;
    }, 0);

    const xiaStats = {
      count: xiaPoints.length,
      avgPerPerson: xiaRound(xiaSum / xiaPrices.length, 1),
      p25: xiaRound(xiaQuantile(xiaPrices, 0.25), 1),
      p50: xiaRound(xiaQuantile(xiaPrices, 0.5), 1),
      p75: xiaRound(xiaQuantile(xiaPrices, 0.75), 1),
      avgRating: xiaRound(xiaRatings.reduce(function (xiaAcc, xiaCur) {
        return xiaAcc + xiaCur;
      }, 0) / xiaRatings.length, 2),
      highRatingCount: xiaRatings.filter(function (xiaRating) {
        return xiaRating >= 4.8;
      }).length
    };

    console.log('[xia] GET /api/price-map islandId=' + (xiaIslandId || '全部') + ' 点数=' + xiaPoints.length + ' 人均中位=' + xiaStats.p50);
    return xiaOk(xiaRes, '获取成功', {
      island: xiaIsland,
      points: xiaPoints,
      stats: xiaStats
    });
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaGetPriceMap };

/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台订单管理控制器：列表（关键字/状态/分页）、管理员手工建单、状态与备注更新、
 * 物理删除（删除前先把关联评价的 booking_id 置 NULL，避免外键报错）。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaToNumber } = require('../utils/xiaMapper');
const { xiaReadPaging, xiaLikeText, xiaIsDateText, xiaDiffDays } = require('../utils/xiaAdminHelper');

const XIA_ORDER_STATUS = ['pending', 'confirmed', 'completed', 'cancelled'];
const XIA_PHONE_REG = /^1[3-9]\d{9}$/;

/** 生成订单号：XS + yyyyMMdd + 4 位随机数 */
function xiaBuildOrderNo() {
  const xiaNow = new Date();
  const xiaYear = xiaNow.getFullYear();
  const xiaMonth = String(xiaNow.getMonth() + 1).padStart(2, '0');
  const xiaDay = String(xiaNow.getDate()).padStart(2, '0');
  const xiaRandom = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return 'XS' + xiaYear + xiaMonth + xiaDay + xiaRandom;
}

/** 行记录转后台订单结构 */
function xiaMapAdminOrder(xiaRow) {
  return {
    id: xiaRow.id,
    orderNo: xiaRow.order_no,
    userId: xiaRow.user_id,
    username: xiaRow.username || '',
    homestayId: xiaRow.homestay_id,
    homestayName: xiaRow.homestay_name || '',
    islandName: xiaRow.island_name || '',
    cover: xiaRow.cover || '',
    checkIn: xiaRow.check_in,
    checkOut: xiaRow.check_out,
    nights: xiaToNumber(xiaRow.nights),
    guests: xiaToNumber(xiaRow.guests),
    totalPrice: xiaToNumber(xiaRow.total_price),
    contactName: xiaRow.contact_name || '',
    contactPhone: xiaRow.contact_phone || '',
    status: xiaRow.status,
    remark: xiaRow.remark || '',
    createdAt: xiaRow.created_at,
    updatedAt: xiaRow.updated_at
  };
}

/** 查询单个订单 */
async function xiaReadOrderRow(xiaId) {
  const [xiaRows] = await xiaPool.query(
    `SELECT b.*, h.name AS homestay_name, h.cover, i.name AS island_name, u.username
     FROM xia_booking b
     JOIN xia_homestay h ON h.id = b.homestay_id
     JOIN xia_island i ON i.id = h.island_id
     JOIN xia_user u ON u.id = b.user_id
     WHERE b.id = :id
     LIMIT 1`,
    { id: xiaId }
  );
  return xiaRows.length > 0 ? xiaMapAdminOrder(xiaRows[0]) : null;
}

/** GET /api/admin/orders 订单列表 */
async function xiaAdminListOrders(xiaReq, xiaRes, xiaNext) {
  const xiaPager = xiaReadPaging(xiaReq.query);
  const xiaKeyword = String(xiaReq.query.keyword || '').trim();
  const xiaStatus = String(xiaReq.query.status || '').trim();

  const xiaConditions = ['1 = 1'];
  const xiaParams = {};

  if (xiaKeyword) {
    xiaConditions.push('(b.order_no LIKE :keyword OR b.contact_name LIKE :keyword OR h.name LIKE :keyword)');
    xiaParams.keyword = xiaLikeText(xiaKeyword);
  }
  if (xiaStatus) {
    if (XIA_ORDER_STATUS.indexOf(xiaStatus) === -1) {
      return xiaFail(xiaRes, 400, 400, '订单状态不合法', null);
    }
    xiaConditions.push('b.status = :status');
    xiaParams.status = xiaStatus;
  }

  const xiaFrom = `FROM xia_booking b
    JOIN xia_homestay h ON h.id = b.homestay_id
    JOIN xia_island i ON i.id = h.island_id
    JOIN xia_user u ON u.id = b.user_id`;

  try {
    const [xiaCountRows] = await xiaPool.query(
      `SELECT COUNT(*) AS total ${xiaFrom} WHERE ${xiaConditions.join(' AND ')}`,
      xiaParams
    );
    const xiaTotal = Number(xiaCountRows[0].total) || 0;

    const [xiaRows] = await xiaPool.query(
      `SELECT b.*, h.name AS homestay_name, h.cover, i.name AS island_name, u.username
       ${xiaFrom}
       WHERE ${xiaConditions.join(' AND ')}
       ORDER BY b.id DESC
       LIMIT :limit OFFSET :offset`,
      Object.assign({}, xiaParams, { limit: xiaPager.pageSize, offset: xiaPager.offset })
    );

    const xiaData = {
      list: xiaRows.map(xiaMapAdminOrder),
      total: xiaTotal,
      page: xiaPager.page,
      pageSize: xiaPager.pageSize
    };

    console.log('[xia] GET /api/admin/orders keyword=' + (xiaKeyword || '-') + ' status=' + (xiaStatus || '-') + ' total=' + xiaTotal);
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** POST /api/admin/orders 管理员手工建单 */
async function xiaAdminCreateOrder(xiaReq, xiaRes, xiaNext) {
  const xiaBody = xiaReq.body || {};
  const xiaUsername = String(xiaBody.username || '').trim();
  const xiaUserId = Number(xiaBody.userId) || 0;
  const xiaHomestayId = Number(xiaBody.homestayId) || 0;
  const xiaCheckIn = String(xiaBody.checkIn || '').trim();
  const xiaCheckOut = String(xiaBody.checkOut || '').trim();
  const xiaGuests = Number(xiaBody.guests) || 1;
  const xiaContactName = String(xiaBody.contactName || '').trim();
  const xiaContactPhone = String(xiaBody.contactPhone || '').trim();
  const xiaRemark = String(xiaBody.remark || '').trim();
  const xiaStatus = String(xiaBody.status || 'pending').trim();

  if (!xiaUserId && !xiaUsername) {
    return xiaFail(xiaRes, 400, 400, '请填写下单用户名或用户 id', null);
  }
  if (!Number.isInteger(xiaHomestayId) || xiaHomestayId < 1) {
    return xiaFail(xiaRes, 400, 400, '请选择民宿', null);
  }
  if (!xiaIsDateText(xiaCheckIn) || !xiaIsDateText(xiaCheckOut)) {
    return xiaFail(xiaRes, 400, 400, '入住/离店日期格式应为 YYYY-MM-DD', null);
  }
  const xiaNights = xiaDiffDays(xiaCheckIn, xiaCheckOut);
  if (xiaNights < 1 || xiaNights > 30) {
    return xiaFail(xiaRes, 400, 400, '离店日期需晚于入住日期，且不超过 30 晚', null);
  }
  if (!Number.isInteger(xiaGuests) || xiaGuests < 1 || xiaGuests > 8) {
    return xiaFail(xiaRes, 400, 400, 'guests 需为 1~8 的整数', null);
  }
  if (!xiaContactName) {
    return xiaFail(xiaRes, 400, 400, '请填写联系人姓名', null);
  }
  if (!XIA_PHONE_REG.test(xiaContactPhone)) {
    return xiaFail(xiaRes, 400, 400, '请填写正确的联系人手机号', null);
  }
  if (XIA_ORDER_STATUS.indexOf(xiaStatus) === -1) {
    return xiaFail(xiaRes, 400, 400, '订单状态不合法', null);
  }

  try {
    let xiaResolvedUserId = xiaUserId;
    if (!xiaResolvedUserId) {
      const [xiaUserRows] = await xiaPool.query(
        'SELECT id FROM xia_user WHERE username = :username AND deleted = 0 LIMIT 1',
        { username: xiaUsername }
      );
      if (xiaUserRows.length === 0) {
        return xiaFail(xiaRes, 400, 400, '下单用户不存在', null);
      }
      xiaResolvedUserId = xiaUserRows[0].id;
    } else {
      const [xiaUserRows] = await xiaPool.query(
        'SELECT id FROM xia_user WHERE id = :id AND deleted = 0 LIMIT 1',
        { id: xiaResolvedUserId }
      );
      if (xiaUserRows.length === 0) {
        return xiaFail(xiaRes, 400, 400, '下单用户不存在', null);
      }
    }

    const [xiaHomestayRows] = await xiaPool.query(
      'SELECT id, price, max_guests FROM xia_homestay WHERE id = :id AND deleted = 0 LIMIT 1',
      { id: xiaHomestayId }
    );
    if (xiaHomestayRows.length === 0) {
      return xiaFail(xiaRes, 404, 404, '民宿不存在', null);
    }
    if (xiaGuests > Number(xiaHomestayRows[0].max_guests)) {
      return xiaFail(xiaRes, 400, 400, '入住人数超过该民宿最大可住人数', null);
    }

    const xiaNightPrice = Number(xiaHomestayRows[0].price) || 0;
    const xiaTotalPrice = Number((xiaNightPrice * xiaNights).toFixed(2));

    let xiaInsertId = 0;
    let xiaOrderNo = '';
    for (let xiaAttempt = 0; xiaAttempt < 5 && !xiaInsertId; xiaAttempt += 1) {
      xiaOrderNo = xiaBuildOrderNo();
      const [xiaDupRows] = await xiaPool.query(
        'SELECT id FROM xia_booking WHERE order_no = :orderNo LIMIT 1',
        { orderNo: xiaOrderNo }
      );
      if (xiaDupRows.length > 0) {
        continue;
      }
      const [xiaResult] = await xiaPool.query(
        `INSERT INTO xia_booking
           (order_no, user_id, homestay_id, check_in, check_out, guests, nights,
            total_price, contact_name, contact_phone, status, remark)
         VALUES
           (:orderNo, :userId, :homestayId, :checkIn, :checkOut, :guests, :nights,
            :totalPrice, :contactName, :contactPhone, :status, :remark)`,
        {
          orderNo: xiaOrderNo,
          userId: xiaResolvedUserId,
          homestayId: xiaHomestayId,
          checkIn: xiaCheckIn,
          checkOut: xiaCheckOut,
          guests: xiaGuests,
          nights: xiaNights,
          totalPrice: xiaTotalPrice,
          contactName: xiaContactName,
          contactPhone: xiaContactPhone,
          status: xiaStatus,
          remark: xiaRemark
        }
      );
      xiaInsertId = xiaResult.insertId;
    }

    if (!xiaInsertId) {
      return xiaFail(xiaRes, 500, 500, '订单号生成失败，请重试', null);
    }

    const xiaRow = await xiaReadOrderRow(xiaInsertId);
    console.log('[xia] 管理员建单成功：id=' + xiaInsertId + ' orderNo=' + xiaOrderNo);
    return xiaOk(xiaRes, '新增成功', xiaRow);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** PUT /api/admin/orders/:id 更新订单状态/备注/联系人 */
async function xiaAdminUpdateOrder(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;
  const xiaBody = xiaReq.body || {};

  try {
    const [xiaExistsRows] = await xiaPool.query(
      'SELECT id FROM xia_booking WHERE id = :id LIMIT 1',
      { id: xiaId }
    );
    if (xiaExistsRows.length === 0) {
      return xiaFail(xiaRes, 404, 404, '订单不存在', null);
    }

    const xiaSets = [];
    const xiaParams = { id: xiaId };

    if (xiaBody.status !== undefined) {
      if (XIA_ORDER_STATUS.indexOf(xiaBody.status) === -1) {
        return xiaFail(xiaRes, 400, 400, '订单状态不合法', null);
      }
      xiaSets.push('status = :status');
      xiaParams.status = xiaBody.status;
    }
    if (xiaBody.remark !== undefined) {
      xiaSets.push('remark = :remark');
      xiaParams.remark = String(xiaBody.remark || '').slice(0, 255);
    }
    if (xiaBody.contactName !== undefined) {
      const xiaContactName = String(xiaBody.contactName || '').trim();
      if (!xiaContactName) {
        return xiaFail(xiaRes, 400, 400, '联系人姓名不能为空', null);
      }
      xiaSets.push('contact_name = :contactName');
      xiaParams.contactName = xiaContactName;
    }
    if (xiaBody.contactPhone !== undefined) {
      const xiaContactPhone = String(xiaBody.contactPhone || '').trim();
      if (!XIA_PHONE_REG.test(xiaContactPhone)) {
        return xiaFail(xiaRes, 400, 400, '请填写正确的联系人手机号', null);
      }
      xiaSets.push('contact_phone = :contactPhone');
      xiaParams.contactPhone = xiaContactPhone;
    }

    if (xiaSets.length === 0) {
      return xiaFail(xiaRes, 400, 400, '没有需要更新的字段', null);
    }

    await xiaPool.query(
      `UPDATE xia_booking SET ${xiaSets.join(', ')} WHERE id = :id`,
      xiaParams
    );

    const xiaRow = await xiaReadOrderRow(xiaId);
    console.log('[xia] 管理员更新订单：id=' + xiaId + ' fields=' + xiaSets.length);
    return xiaOk(xiaRes, '更新成功', xiaRow);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** DELETE /api/admin/orders/:id 物理删除订单（先解除评价关联） */
async function xiaAdminDeleteOrder(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;

  try {
    const [xiaExistsRows] = await xiaPool.query(
      'SELECT id FROM xia_booking WHERE id = :id LIMIT 1',
      { id: xiaId }
    );
    if (xiaExistsRows.length === 0) {
      return xiaFail(xiaRes, 404, 404, '订单不存在', null);
    }

    await xiaPool.query('UPDATE xia_review SET booking_id = NULL WHERE booking_id = :id', { id: xiaId });
    await xiaPool.query('DELETE FROM xia_booking WHERE id = :id', { id: xiaId });

    console.log('[xia] 物理删除订单：id=' + xiaId);
    return xiaOk(xiaRes, '删除成功', { id: xiaId });
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = {
  xiaAdminListOrders,
  xiaAdminCreateOrder,
  xiaAdminUpdateOrder,
  xiaAdminDeleteOrder
};

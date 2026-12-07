/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 订单控制器：创建订单、当前用户订单列表、取消订单。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaToNumber } = require('../utils/xiaMapper');

const XIA_PHONE_REG = /^1[3-9]\d{9}$/;
const XIA_DATE_REG = /^\d{4}-\d{2}-\d{2}$/;
const XIA_CANCELLABLE_STATUS = ['pending', 'confirmed'];
const XIA_BOOKING_STATUS = ['pending', 'confirmed', 'completed', 'cancelled'];

/** 校验 YYYY-MM-DD 是否为真实日期 */
function xiaIsValidDate(xiaValue) {
  if (!XIA_DATE_REG.test(xiaValue)) {
    return false;
  }
  const xiaDate = new Date(xiaValue + 'T00:00:00Z');
  if (Number.isNaN(xiaDate.getTime())) {
    return false;
  }
  return xiaDate.toISOString().slice(0, 10) === xiaValue;
}

/** 两日期相差天数 */
function xiaDiffDays(xiaCheckIn, xiaCheckOut) {
  const xiaIn = new Date(xiaCheckIn + 'T00:00:00Z').getTime();
  const xiaOut = new Date(xiaCheckOut + 'T00:00:00Z').getTime();
  return Math.round((xiaOut - xiaIn) / 86400000);
}

/** 生成订单号：XS + YYYYMMDD + 4 位随机数 */
function xiaBuildOrderNo() {
  const xiaNow = new Date();
  const xiaYear = xiaNow.getFullYear();
  const xiaMonth = String(xiaNow.getMonth() + 1).padStart(2, '0');
  const xiaDay = String(xiaNow.getDate()).padStart(2, '0');
  const xiaRandom = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return 'XS' + xiaYear + xiaMonth + xiaDay + xiaRandom;
}

/** POST /api/bookings 创建订单（需登录） */
async function xiaCreateBooking(xiaReq, xiaRes, xiaNext) {
  const xiaBody = xiaReq.body || {};
  const xiaHomestayId = Number(xiaBody.homestayId) || 0;
  const xiaCheckIn = String(xiaBody.checkIn || '').trim();
  const xiaCheckOut = String(xiaBody.checkOut || '').trim();
  const xiaGuests = Number(xiaBody.guests) || 0;
  const xiaContactName = String(xiaBody.contactName || '').trim();
  const xiaContactPhone = String(xiaBody.contactPhone || '').trim();
  const xiaRemark = String(xiaBody.remark || '').trim().slice(0, 255);

  try {
    if (!xiaHomestayId) {
      return xiaFail(xiaRes, 400, 400, '请选择要预订的民宿', null);
    }
    if (!xiaIsValidDate(xiaCheckIn) || !xiaIsValidDate(xiaCheckOut)) {
      return xiaFail(xiaRes, 400, 400, '入住与离店日期格式需为 YYYY-MM-DD', null);
    }
    if (xiaDiffDays(xiaCheckIn, xiaCheckOut) <= 0) {
      return xiaFail(xiaRes, 400, 400, '离店日期必须晚于入住日期', null);
    }
    if (!Number.isInteger(xiaGuests) || xiaGuests < 1) {
      return xiaFail(xiaRes, 400, 400, '入住人数需为不小于 1 的整数', null);
    }
    if (!xiaContactName) {
      return xiaFail(xiaRes, 400, 400, '请填写联系人姓名', null);
    }
    if (!XIA_PHONE_REG.test(xiaContactPhone)) {
      return xiaFail(xiaRes, 400, 400, '请填写正确的 11 位联系人手机号', null);
    }

    const [xiaHomestayRows] = await xiaPool.query(
      `SELECT id, name, price, max_guests, status
       FROM xia_homestay
       WHERE id = :id AND deleted = 0
       LIMIT 1`,
      { id: xiaHomestayId }
    );

    if (xiaHomestayRows.length === 0) {
      return xiaFail(xiaRes, 404, 404, '民宿不存在', null);
    }

    const xiaHomestay = xiaHomestayRows[0];
    if (xiaHomestay.status !== 'online') {
      return xiaFail(xiaRes, 400, 400, '该民宿已下架，暂不可预订', null);
    }
    if (xiaGuests > Number(xiaHomestay.max_guests)) {
      return xiaFail(xiaRes, 400, 400, '入住人数超过该民宿上限（最多 ' + xiaHomestay.max_guests + ' 人）', null);
    }

    const xiaNights = xiaDiffDays(xiaCheckIn, xiaCheckOut);
    const xiaTotalPrice = Number((Number(xiaHomestay.price) * xiaNights).toFixed(2));

    let xiaInsertId = 0;
    let xiaOrderNo = '';
    for (let xiaAttempt = 0; xiaAttempt < 5; xiaAttempt += 1) {
      xiaOrderNo = xiaBuildOrderNo();
      const [xiaDupRows] = await xiaPool.query(
        'SELECT id FROM xia_booking WHERE order_no = :orderNo LIMIT 1',
        { orderNo: xiaOrderNo }
      );
      if (xiaDupRows.length > 0) {
        continue;
      }
      try {
        const [xiaResult] = await xiaPool.query(
          `INSERT INTO xia_booking
             (order_no, user_id, homestay_id, check_in, check_out, guests, nights,
              total_price, contact_name, contact_phone, status, remark)
           VALUES
             (:orderNo, :userId, :homestayId, :checkIn, :checkOut, :guests, :nights,
              :totalPrice, :contactName, :contactPhone, 'pending', :remark)`,
          {
            orderNo: xiaOrderNo,
            userId: xiaReq.xiaUser.id,
            homestayId: xiaHomestayId,
            checkIn: xiaCheckIn,
            checkOut: xiaCheckOut,
            guests: xiaGuests,
            nights: xiaNights,
            totalPrice: xiaTotalPrice,
            contactName: xiaContactName,
            contactPhone: xiaContactPhone,
            remark: xiaRemark || null
          }
        );
        xiaInsertId = xiaResult.insertId;
        break;
      } catch (xiaInsertErr) {
        if (xiaInsertErr && xiaInsertErr.code === 'ER_DUP_ENTRY') {
          continue;
        }
        throw xiaInsertErr;
      }
    }

    if (!xiaInsertId) {
      return xiaFail(xiaRes, 500, 500, '订单号生成冲突，请稍后重试', null);
    }

    const xiaData = {
      id: xiaInsertId,
      orderNo: xiaOrderNo,
      checkIn: xiaCheckIn,
      checkOut: xiaCheckOut,
      nights: xiaNights,
      guests: xiaGuests,
      totalPrice: xiaTotalPrice,
      status: 'pending'
    };

    console.log('[xia] 创建订单成功：', xiaOrderNo, '用户', xiaReq.xiaUser.username, '金额', xiaTotalPrice);
    return xiaOk(xiaRes, '预订成功，等待商家确认', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** GET /api/bookings?status= 当前用户订单列表（需登录） */
async function xiaListBookings(xiaReq, xiaRes, xiaNext) {
  const xiaStatus = String(xiaReq.query.status || '').trim();

  try {
    if (xiaStatus && XIA_BOOKING_STATUS.indexOf(xiaStatus) === -1) {
      return xiaFail(xiaRes, 400, 400, '订单状态参数不合法', null);
    }

    const xiaConditions = ['b.user_id = :userId'];
    const xiaParams = { userId: xiaReq.xiaUser.id };
    if (xiaStatus) {
      xiaConditions.push('b.status = :status');
      xiaParams.status = xiaStatus;
    }

    const [xiaRows] = await xiaPool.query(
      `SELECT b.id, b.order_no, b.homestay_id, h.name AS homestay_name, h.cover,
              i.name AS island_name, b.check_in, b.check_out, b.nights, b.guests,
              b.total_price, b.status, b.created_at
       FROM xia_booking b
       JOIN xia_homestay h ON h.id = b.homestay_id
       JOIN xia_island i ON i.id = h.island_id
       WHERE ${xiaConditions.join(' AND ')}
       ORDER BY b.created_at DESC, b.id DESC`,
      xiaParams
    );

    const xiaList = xiaRows.map(function (xiaRow) {
      return {
        id: xiaRow.id,
        orderNo: xiaRow.order_no,
        homestayId: xiaRow.homestay_id,
        homestayName: xiaRow.homestay_name,
        cover: xiaRow.cover,
        islandName: xiaRow.island_name,
        checkIn: xiaRow.check_in,
        checkOut: xiaRow.check_out,
        nights: xiaToNumber(xiaRow.nights),
        guests: xiaToNumber(xiaRow.guests),
        totalPrice: xiaToNumber(xiaRow.total_price),
        status: xiaRow.status,
        createdAt: xiaRow.created_at
      };
    });

    console.log('[xia] 订单列表：用户', xiaReq.xiaUser.username, '条数', xiaList.length, '状态', xiaStatus || '全部');
    return xiaOk(xiaRes, '获取成功', { list: xiaList });
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** PATCH /api/bookings/:id/cancel 取消订单（需登录，仅本人） */
async function xiaCancelBooking(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;

  try {
    const [xiaRows] = await xiaPool.query(
      `SELECT id, status FROM xia_booking
       WHERE id = :id AND user_id = :userId
       LIMIT 1`,
      { id: xiaId, userId: xiaReq.xiaUser.id }
    );

    if (xiaRows.length === 0) {
      return xiaFail(xiaRes, 400, 400, '订单不存在或无权操作', null);
    }

    if (XIA_CANCELLABLE_STATUS.indexOf(xiaRows[0].status) === -1) {
      return xiaFail(xiaRes, 400, 400, '当前状态的订单不可取消', null);
    }

    await xiaPool.query(
      `UPDATE xia_booking SET status = 'cancelled'
       WHERE id = :id AND user_id = :userId`,
      { id: xiaId, userId: xiaReq.xiaUser.id }
    );

    console.log('[xia] 取消订单成功：', xiaId, '用户', xiaReq.xiaUser.username);
    return xiaOk(xiaRes, '订单已取消', { id: xiaId, status: 'cancelled' });
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = { xiaCreateBooking, xiaListBookings, xiaCancelBooking };

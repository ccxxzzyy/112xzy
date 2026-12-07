/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台用户管理控制器：列表（不返回密码、附带订单数）、新增、更新（可选重置密码）、
 * 软删除（禁止删除当前登录的管理员账号）。
 */
const xiaPool = require('../config/xia_db');
const { xiaOk, xiaFail } = require('../utils/xiaResponse');
const { xiaHashPassword } = require('../utils/xiaPassword');
const { xiaReadPaging, xiaLikeText } = require('../utils/xiaAdminHelper');

const XIA_USERNAME_REG = /^[A-Za-z0-9_]{3,20}$/;
const XIA_PHONE_REG = /^1[3-9]\d{9}$/;

/** 行记录转后台用户结构（不包含密码） */
function xiaMapAdminUser(xiaRow) {
  return {
    id: xiaRow.id,
    username: xiaRow.username,
    phone: xiaRow.phone || '',
    avatar: xiaRow.avatar || '',
    role: xiaRow.role,
    status: Number(xiaRow.status),
    orderCount: Number(xiaRow.order_count) || 0,
    createdAt: xiaRow.created_at,
    updatedAt: xiaRow.updated_at
  };
}

/** 查询单个用户 */
async function xiaReadUserRow(xiaId) {
  const [xiaRows] = await xiaPool.query(
    `SELECT u.id, u.username, u.phone, u.avatar, u.role, u.status, u.created_at, u.updated_at,
            (SELECT COUNT(*) FROM xia_booking b WHERE b.user_id = u.id) AS order_count
     FROM xia_user u
     WHERE u.id = :id AND u.deleted = 0
     LIMIT 1`,
    { id: xiaId }
  );
  return xiaRows.length > 0 ? xiaMapAdminUser(xiaRows[0]) : null;
}

/** GET /api/admin/users 用户列表 */
async function xiaAdminListUsers(xiaReq, xiaRes, xiaNext) {
  const xiaPager = xiaReadPaging(xiaReq.query);
  const xiaKeyword = String(xiaReq.query.keyword || '').trim();

  const xiaConditions = ['u.deleted = 0'];
  const xiaParams = {};

  if (xiaKeyword) {
    xiaConditions.push('(u.username LIKE :keyword OR u.phone LIKE :keyword)');
    xiaParams.keyword = xiaLikeText(xiaKeyword);
  }

  try {
    const [xiaCountRows] = await xiaPool.query(
      `SELECT COUNT(*) AS total FROM xia_user u WHERE ${xiaConditions.join(' AND ')}`,
      xiaParams
    );
    const xiaTotal = Number(xiaCountRows[0].total) || 0;

    const [xiaRows] = await xiaPool.query(
      `SELECT u.id, u.username, u.phone, u.avatar, u.role, u.status, u.created_at, u.updated_at,
              (SELECT COUNT(*) FROM xia_booking b WHERE b.user_id = u.id) AS order_count
       FROM xia_user u
       WHERE ${xiaConditions.join(' AND ')}
       ORDER BY u.id DESC
       LIMIT :limit OFFSET :offset`,
      Object.assign({}, xiaParams, { limit: xiaPager.pageSize, offset: xiaPager.offset })
    );

    const xiaData = {
      list: xiaRows.map(xiaMapAdminUser),
      total: xiaTotal,
      page: xiaPager.page,
      pageSize: xiaPager.pageSize
    };

    console.log('[xia] GET /api/admin/users keyword=' + (xiaKeyword || '-') + ' total=' + xiaTotal);
    return xiaOk(xiaRes, '获取成功', xiaData);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** POST /api/admin/users 新增用户 */
async function xiaAdminCreateUser(xiaReq, xiaRes, xiaNext) {
  const xiaBody = xiaReq.body || {};
  const xiaUsername = String(xiaBody.username || '').trim();
  const xiaPassword = String(xiaBody.password || '');
  const xiaPhone = String(xiaBody.phone || '').trim();
  const xiaRole = xiaBody.role === undefined ? 'user' : String(xiaBody.role);
  const xiaStatus = xiaBody.status === undefined ? 1 : Number(xiaBody.status);

  if (!XIA_USERNAME_REG.test(xiaUsername)) {
    return xiaFail(xiaRes, 400, 400, '用户名需为 3~20 位字母、数字或下划线', null);
  }
  if (xiaPassword.length < 6 || xiaPassword.length > 20) {
    return xiaFail(xiaRes, 400, 400, '密码长度需为 6~20 位', null);
  }
  if (xiaPhone && !XIA_PHONE_REG.test(xiaPhone)) {
    return xiaFail(xiaRes, 400, 400, '手机号格式不正确', null);
  }
  if (xiaRole !== 'user' && xiaRole !== 'admin') {
    return xiaFail(xiaRes, 400, 400, 'role 只能为 user 或 admin', null);
  }
  if (xiaStatus !== 0 && xiaStatus !== 1) {
    return xiaFail(xiaRes, 400, 400, 'status 只能为 0 或 1', null);
  }

  try {
    const [xiaDupRows] = await xiaPool.query(
      'SELECT id FROM xia_user WHERE username = :username LIMIT 1',
      { username: xiaUsername }
    );
    if (xiaDupRows.length > 0) {
      return xiaFail(xiaRes, 400, 400, '用户名已存在', null);
    }

    const [xiaResult] = await xiaPool.query(
      `INSERT INTO xia_user (username, password, phone, avatar, role, status)
       VALUES (:username, :password, :phone, :avatar, :role, :status)`,
      {
        username: xiaUsername,
        password: xiaHashPassword(xiaPassword),
        phone: xiaPhone || null,
        avatar: String(xiaBody.avatar || '').trim() || null,
        role: xiaRole,
        status: xiaStatus
      }
    );

    const xiaRow = await xiaReadUserRow(xiaResult.insertId);
    console.log('[xia] 新增用户成功：id=' + xiaResult.insertId + ' username=' + xiaUsername);
    return xiaOk(xiaRes, '新增成功', xiaRow);
  } catch (xiaErr) {
    if (xiaErr && xiaErr.code === 'ER_DUP_ENTRY') {
      return xiaFail(xiaRes, 400, 400, '用户名已存在', null);
    }
    return xiaNext(xiaErr);
  }
}

/** PUT /api/admin/users/:id 更新用户（password 可选重置） */
async function xiaAdminUpdateUser(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;
  const xiaBody = xiaReq.body || {};

  try {
    const [xiaExistsRows] = await xiaPool.query(
      'SELECT id FROM xia_user WHERE id = :id AND deleted = 0 LIMIT 1',
      { id: xiaId }
    );
    if (xiaExistsRows.length === 0) {
      return xiaFail(xiaRes, 404, 404, '用户不存在', null);
    }

    const xiaSets = [];
    const xiaParams = { id: xiaId };

    if (xiaBody.phone !== undefined) {
      const xiaPhone = String(xiaBody.phone || '').trim();
      if (xiaPhone && !XIA_PHONE_REG.test(xiaPhone)) {
        return xiaFail(xiaRes, 400, 400, '手机号格式不正确', null);
      }
      xiaSets.push('phone = :phone');
      xiaParams.phone = xiaPhone || null;
    }
    if (xiaBody.role !== undefined) {
      if (xiaBody.role !== 'user' && xiaBody.role !== 'admin') {
        return xiaFail(xiaRes, 400, 400, 'role 只能为 user 或 admin', null);
      }
      xiaSets.push('role = :role');
      xiaParams.role = xiaBody.role;
    }
    if (xiaBody.status !== undefined) {
      const xiaStatus = Number(xiaBody.status);
      if (xiaStatus !== 0 && xiaStatus !== 1) {
        return xiaFail(xiaRes, 400, 400, 'status 只能为 0 或 1', null);
      }
      xiaSets.push('status = :status');
      xiaParams.status = xiaStatus;
    }
    if (xiaBody.password !== undefined && xiaBody.password !== null && String(xiaBody.password) !== '') {
      const xiaPassword = String(xiaBody.password);
      if (xiaPassword.length < 6 || xiaPassword.length > 20) {
        return xiaFail(xiaRes, 400, 400, '密码长度需为 6~20 位', null);
      }
      xiaSets.push('password = :password');
      xiaParams.password = xiaHashPassword(xiaPassword);
    }
    if (xiaBody.avatar !== undefined) {
      xiaSets.push('avatar = :avatar');
      xiaParams.avatar = String(xiaBody.avatar || '').trim() || null;
    }

    if (xiaSets.length === 0) {
      return xiaFail(xiaRes, 400, 400, '没有需要更新的字段', null);
    }

    await xiaPool.query(
      `UPDATE xia_user SET ${xiaSets.join(', ')} WHERE id = :id AND deleted = 0`,
      xiaParams
    );

    const xiaRow = await xiaReadUserRow(xiaId);
    console.log('[xia] 更新用户成功：id=' + xiaId);
    return xiaOk(xiaRes, '更新成功', xiaRow);
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

/** DELETE /api/admin/users/:id 软删除用户（禁止删除自己） */
async function xiaAdminDeleteUser(xiaReq, xiaRes, xiaNext) {
  const xiaId = Number(xiaReq.params.id) || 0;
  const xiaSelfId = xiaReq.xiaUser ? Number(xiaReq.xiaUser.id) : 0;

  if (xiaId && xiaSelfId && xiaId === xiaSelfId) {
    return xiaFail(xiaRes, 400, 400, '不能删除当前登录的管理员账号', null);
  }

  try {
    const [xiaResult] = await xiaPool.query(
      'UPDATE xia_user SET deleted = 1 WHERE id = :id AND deleted = 0',
      { id: xiaId }
    );

    if (xiaResult.affectedRows === 0) {
      return xiaFail(xiaRes, 404, 404, '用户不存在或已删除', null);
    }

    console.log('[xia] 软删除用户：id=' + xiaId);
    return xiaOk(xiaRes, '删除成功', { id: xiaId });
  } catch (xiaErr) {
    return xiaNext(xiaErr);
  }
}

module.exports = {
  xiaAdminListUsers,
  xiaAdminCreateUser,
  xiaAdminUpdateUser,
  xiaAdminDeleteUser
};

/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 *
 * 数据库连接测试控制器：使用页面提交的 MySQL 用户名与密码尝试连接，
 * 返回连接结果、MySQL 版本以及目标数据库是否存在。
 */
const path = require('path');
const mysql = require('mysql2/promise');

// 确保环境变量已加载（作为独立模块被引用时同样可用）
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const xiaTestDatabase = async (xiaReq, xiaRes) => {
  const xiaUsername = (xiaReq.body.username || '').trim();
  const xiaPassword = xiaReq.body.password || '';

  if (!xiaUsername || !xiaPassword) {
    return xiaRes.json({ code: 400, msg: '请输入数据库用户名和密码', data: null });
  }

  const xiaHost = process.env.DB_HOST || 'localhost';
  const xiaPort = Number(process.env.DB_PORT) || 3306;
  const xiaTargetDb = process.env.DB_NAME || '';
  let xiaConnection = null;

  try {
    xiaConnection = await mysql.createConnection({
      host: xiaHost,
      port: xiaPort,
      user: xiaUsername,
      password: xiaPassword,
      connectTimeout: 5000,
      charset: 'utf8mb4',
      // MySQL 8+ 默认使用 caching_sha2_password，本地非 TLS 连接需允许获取公钥
      allowPublicKeyRetrieval: true
    });

    const [xiaVersionRows] = await xiaConnection.query('SELECT VERSION() AS version');
    const [xiaDbRows] = await xiaConnection.query('SHOW DATABASES');
    const xiaDatabases = xiaDbRows.map((xiaRow) => xiaRow.Database);

    console.log('[xia] 数据库连接成功：', xiaUsername, '->', xiaHost + ':' + xiaPort);

    return xiaRes.json({
      code: 0,
      msg: '数据库连接成功',
      data: {
        version: xiaVersionRows[0].version,
        host: xiaHost,
        port: xiaPort,
        database: xiaTargetDb,
        databaseExists: xiaDatabases.includes(xiaTargetDb),
        databaseCount: xiaDatabases.length
      }
    });
  } catch (xiaErr) {
    let xiaMessage = '数据库连接失败';

    if (xiaErr.code === 'ER_ACCESS_DENIED_ERROR') {
      xiaMessage = '数据库连接失败：用户名或密码错误';
    } else if (xiaErr.code === 'ECONNREFUSED') {
      xiaMessage = '数据库连接失败：无法连接 MySQL 服务，请确认服务已启动';
    } else if (xiaErr.code === 'ETIMEDOUT' || xiaErr.code === 'PROTOCOL_CONNECTION_LOST') {
      xiaMessage = '数据库连接失败：连接超时，请检查主机与端口';
    }

    console.error('[xia] 数据库连接失败：', xiaErr.code || '', xiaErr.message);

    return xiaRes.json({ code: 1, msg: xiaMessage, data: null });
  } finally {
    if (xiaConnection) {
      await xiaConnection.end().catch(() => {});
    }
  }
};

module.exports = { xiaTestDatabase };
/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 *
 * MySQL 连接池配置：凭据全部来自 backend/.env，不写死在代码中。
 */
const mysql = require('mysql2/promise');

const xiaPool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: true,
  namedPlaceholders: true
});

module.exports = xiaPool;
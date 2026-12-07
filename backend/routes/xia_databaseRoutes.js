/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 *
 * 数据库相关路由：提供 MySQL 连接测试接口。
 */
const express = require('express');

const { xiaTestDatabase } = require('../controllers/xia_databaseController');

const xiaRouter = express.Router();

xiaRouter.post('/xiaDatabaseTest', xiaTestDatabase);

module.exports = xiaRouter;
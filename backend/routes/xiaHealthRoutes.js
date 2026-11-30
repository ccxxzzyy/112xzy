/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 *
 * 健康检查路由：用于确认后端服务是否正常运行。
 */
const express = require('express');

const { xiaGetHealth } = require('../controllers/xiaHealthController');

const xiaRouter = express.Router();

xiaRouter.get('/xiaHealth', xiaGetHealth);

module.exports = xiaRouter;
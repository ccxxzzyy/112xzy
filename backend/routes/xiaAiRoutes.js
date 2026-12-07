/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * AI 路由：挂在 /api 下，位于 /api/admin 守卫之前，因此不需要管理员令牌。
 */
const express = require('express');

const { xiaPostTrip } = require('../controllers/xiaAiController');

const xiaRouter = express.Router();

xiaRouter.post('/ai/trip', xiaPostTrip);

module.exports = xiaRouter;

/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 鉴权路由：验证码、注册、登录、当前用户信息。
 */
const express = require('express');

const { xiaAuthMiddleware } = require('../middleware/xiaAuthMiddleware');
const {
  xiaGetCaptcha,
  xiaRegister,
  xiaLogin,
  xiaGetMe
} = require('../controllers/xiaAuthController');

const xiaRouter = express.Router();

xiaRouter.get('/captcha', xiaGetCaptcha);
xiaRouter.post('/auth/register', xiaRegister);
xiaRouter.post('/auth/login', xiaLogin);
xiaRouter.get('/auth/me', xiaAuthMiddleware, xiaGetMe);

module.exports = xiaRouter;

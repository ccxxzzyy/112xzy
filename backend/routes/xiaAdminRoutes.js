/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后台路由：统一挂载在 /api/admin，除 /login 外均由管理员令牌守卫保护。
 */
const express = require('express');

const { xiaAdminLogin, xiaAdminRegister } = require('../controllers/xiaAdminAuthController');
const {
  xiaAdminListHomestays,
  xiaAdminCreateHomestay,
  xiaAdminUpdateHomestay,
  xiaAdminDeleteHomestay
} = require('../controllers/xiaAdminHomestayController');
const {
  xiaAdminListOrders,
  xiaAdminCreateOrder,
  xiaAdminUpdateOrder,
  xiaAdminDeleteOrder
} = require('../controllers/xiaAdminOrderController');
const {
  xiaAdminListUsers,
  xiaAdminCreateUser,
  xiaAdminUpdateUser,
  xiaAdminDeleteUser
} = require('../controllers/xiaAdminUserController');
const {
  xiaAdminListSpots,
  xiaAdminCreateSpot,
  xiaAdminUpdateSpot,
  xiaAdminDeleteSpot
} = require('../controllers/xiaAdminSpotController');
const { xiaAdminStatOverview, xiaAdminStatTrend } = require('../controllers/xiaAdminStatController');

const xiaRouter = express.Router();

// 登录与注册（守卫已放行）
xiaRouter.post('/login', xiaAdminLogin);
xiaRouter.post('/register', xiaAdminRegister);

// 民宿
xiaRouter.get('/homestays', xiaAdminListHomestays);
xiaRouter.post('/homestays', xiaAdminCreateHomestay);
xiaRouter.put('/homestays/:id', xiaAdminUpdateHomestay);
xiaRouter.delete('/homestays/:id', xiaAdminDeleteHomestay);

// 订单
xiaRouter.get('/orders', xiaAdminListOrders);
xiaRouter.post('/orders', xiaAdminCreateOrder);
xiaRouter.put('/orders/:id', xiaAdminUpdateOrder);
xiaRouter.delete('/orders/:id', xiaAdminDeleteOrder);

// 用户
xiaRouter.get('/users', xiaAdminListUsers);
xiaRouter.post('/users', xiaAdminCreateUser);
xiaRouter.put('/users/:id', xiaAdminUpdateUser);
xiaRouter.delete('/users/:id', xiaAdminDeleteUser);

// 游玩点
xiaRouter.get('/spots', xiaAdminListSpots);
xiaRouter.post('/spots', xiaAdminCreateSpot);
xiaRouter.put('/spots/:id', xiaAdminUpdateSpot);
xiaRouter.delete('/spots/:id', xiaAdminDeleteSpot);

// 统计
xiaRouter.get('/stat/overview', xiaAdminStatOverview);
xiaRouter.get('/stat/trend', xiaAdminStatTrend);

module.exports = xiaRouter;

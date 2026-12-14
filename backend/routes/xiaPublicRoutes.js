/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 前台公共路由：海岛、民宿、游玩点、搜索与订单。
 * 除订单相关接口需要登录外，其余均为公开 GET 接口。
 */
const express = require('express');

const { xiaAuthMiddleware } = require('../middleware/xiaAuthMiddleware');
const { xiaListIslands, xiaGetIslandBySlug } = require('../controllers/xiaIslandController');
const {
  xiaListHomestays,
  xiaGetHomestayDetail,
  xiaListHomestayReviews
} = require('../controllers/xiaHomestayController');
const { xiaListSpots } = require('../controllers/xiaSpotController');
const { xiaSearch } = require('../controllers/xiaSearchController');
const { xiaGetSunlight } = require('../controllers/xiaSunController');
const { xiaGetPriceMap } = require('../controllers/xiaPriceMapController');
const {
  xiaCreateBooking,
  xiaListBookings,
  xiaCancelBooking
} = require('../controllers/xiaBookingController');

const xiaRouter = express.Router();

// 海岛
xiaRouter.get('/islands', xiaListIslands);
xiaRouter.get('/islands/:slug', xiaGetIslandBySlug);

// 民宿
xiaRouter.get('/homestays', xiaListHomestays);
xiaRouter.get('/homestays/:id', xiaGetHomestayDetail);
xiaRouter.get('/homestays/:id/reviews', xiaListHomestayReviews);

// 游玩点与搜索
xiaRouter.get('/spots', xiaListSpots);
xiaRouter.get('/search', xiaSearch);

// 观景时刻（日出日落与黄金时段）
xiaRouter.get('/sunlight', xiaGetSunlight);

// 同岛价格定位图（性价比象限）
xiaRouter.get('/price-map', xiaGetPriceMap);

// 订单（需登录）
xiaRouter.post('/bookings', xiaAuthMiddleware, xiaCreateBooking);
xiaRouter.get('/bookings', xiaAuthMiddleware, xiaListBookings);
xiaRouter.patch('/bookings/:id/cancel', xiaAuthMiddleware, xiaCancelBooking);

module.exports = xiaRouter;

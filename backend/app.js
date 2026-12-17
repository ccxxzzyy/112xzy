/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后端服务入口：Express 应用，端口 9112，托管 frontend/ 目录，支持跨域。
 */
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');

const xiaHealthRoutes = require('./routes/xiaHealthRoutes');
const xiaDatabaseRoutes = require('./routes/xia_databaseRoutes');
const xiaAuthRoutes = require('./routes/xiaAuthRoutes');
const xiaPublicRoutes = require('./routes/xiaPublicRoutes');
const xiaAiRoutes = require('./routes/xiaAiRoutes');
const xiaAdminRoutes = require('./routes/xiaAdminRoutes');
const { xiaAdminMiddleware } = require('./middleware/xiaAuthMiddleware');
const { xiaNotFound, xiaErrorHandler } = require('./middleware/xiaErrorMiddleware');

const xiaApp = express();
const xiaPort = Number(process.env.PORT) || 9112;

// 支持所有跨域访问
xiaApp.use(cors());
xiaApp.use(express.json({ limit: '2mb' }));
xiaApp.use(express.urlencoded({ extended: true, limit: '2mb' }));

// 浏览器默认会请求站点图标：直接返回 204，避免无意义的 404 日志
xiaApp.get('/favicon.ico', function (xiaReq, xiaRes) {
  xiaRes.status(204).end();
});

// 托管前端静态资源
xiaApp.use(express.static(path.join(__dirname, '..', 'frontend')));

// 业务接口统一挂载在 /api 前缀下
xiaApp.use('/api', xiaHealthRoutes);
xiaApp.use('/api', xiaDatabaseRoutes);
xiaApp.use('/api', xiaAuthRoutes);
xiaApp.use('/api', xiaPublicRoutes);

// AI 行程接口：挂在 /api 下且位于后台守卫之前，未登录也可使用
xiaApp.use('/api', xiaAiRoutes);

/**
 * /api/admin 守卫：/login 与 /register 放行（注册需管理员邀请码，由控制器校验），
 * 其余路径一律要求管理员令牌：无令牌 401，非 admin 403。
 */
xiaApp.use('/api/admin', function (xiaReq, xiaRes, xiaNext) {
  if (xiaReq.path === '/login' || xiaReq.path === '/register') {
    return xiaNext();
  }
  return xiaAdminMiddleware(xiaReq, xiaRes, xiaNext);
});

// 后台管理接口：必须先经过上面的管理员守卫
xiaApp.use('/api/admin', xiaAdminRoutes);

// 404 兜底与全局错误处理
xiaApp.use(xiaNotFound);
xiaApp.use(xiaErrorHandler);

xiaApp.listen(xiaPort, () => {
  console.log(`[xia] 服务已启动：http://localhost:${xiaPort}`);
  console.log(`[xia] 前端首页：http://localhost:${xiaPort}/index.html`);
});

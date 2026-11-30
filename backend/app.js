/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 *
 * 后端服务入口：Express 应用，端口 9112，托管 frontend/ 目录，支持跨域。
 */
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');

const xiaHealthRoutes = require('./routes/xiaHealthRoutes');

const xiaApp = express();
const xiaPort = Number(process.env.PORT) || 9112;

// 支持所有跨域访问
xiaApp.use(cors());
xiaApp.use(express.json());
xiaApp.use(express.urlencoded({ extended: true }));

// 托管前端静态资源
xiaApp.use(express.static(path.join(__dirname, '..', 'frontend')));

// 业务接口统一挂载在 /api 前缀下
xiaApp.use('/api', xiaHealthRoutes);

// 404 处理
xiaApp.use((xiaReq, xiaRes) => {
  xiaRes.status(404).json({ code: 404, msg: '接口不存在', data: null });
});

// 全局错误处理
xiaApp.use((xiaErr, xiaReq, xiaRes, xiaNext) => {
  console.error('[xia] 服务异常：', xiaErr);
  xiaRes.status(500).json({ code: 500, msg: '服务器内部错误', data: null });
});

xiaApp.listen(xiaPort, () => {
  console.log(`[xia] 服务已启动：http://localhost:${xiaPort}`);
  console.log(`[xia] 前端首页：http://localhost:${xiaPort}/index.html`);
});
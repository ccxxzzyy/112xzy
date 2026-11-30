<!--
姓名：夏志远 | 学号：24001010112 |
时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
-->

# 高级网页设计作品集

- **学号**：24001010112
- **姓名**：夏志远
- **项目名称**：高级网页设计作品集
- **项目类别**：自选

## 技术栈

- 前端：原生 HTML + CSS + JavaScript（`frontend/`）
- 后端：Node.js + Express（`backend/`），接口前缀 `/api/`，端口 `9112`
- 数据库：MySQL

## 目录结构

```
.
├── frontend/          # 前端静态资源
│   ├── css/
│   ├── js/
│   ├── fonts/
│   ├── images/
│   └── index.html     # 首页（页面导航）
├── backend/           # 后端服务
│   ├── config/        # 数据库配置
│   ├── controllers/   # 控制器
│   ├── models/        # 数据模型
│   ├── routes/        # 路由
│   ├── app.js         # 服务入口
│   └── .env           # 环境变量（不入库）
├── AGENTS.md          # 项目开发规则
└── README.md
```

## 本地运行

```bash
# 1. 安装后端依赖（优先 cnpm）
cd backend
cnpm i

# 2. 配置环境变量（backend/.env）
# DB_USER / DB_PASSWORD / DB_HOST / DB_NAME

# 3. 启动服务
npm start
```

启动后访问 <http://localhost:9112> 即可打开首页。

## 记录文件

- `xiazhiyuan_prompt.md`：开发提示词记录
- `backend/xia_interface.md`：接口变更记录
- `backend/xia_database.md`：数据库变更记录
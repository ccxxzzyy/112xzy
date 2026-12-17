<!--
姓名：夏志远 | 学号：24001010112 |
时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
-->

# 海岛民宿预订平台 · 屿宿（移动端）

> 高级网页设计 I · 三级项目 | 姓名：夏志远 | 学号：24001010112

## 项目概况

「屿宿」是一个面向移动端的海岛民宿预订平台，以 **375px 为设计基准**、页面容器 `max-width: 480px` 居中，底部固定「首页 / 民宿 / AI 行程 / 我的」四项 TabBar。用户可浏览海岛与精选民宿、查看详情与评价、完成登录注册与订单闭环，还能让 AI 行程管家根据自然语言需求生成逐日海岛游玩路线；管理员可通过独立的运营后台完成民宿、订单、用户、游玩点的增删改查，并查看实时数据仪表盘。

- 项目类别：自选（海岛民宿预订平台）
- 课程：高级网页设计 I（三级项目）
- 定位：移动端 Web 站点（前台 13 页 + 后台 7 页）

## 项目亮点

- **AI 行程管家**：`POST /api/ai/trip` 由后端代理大模型（硅基流动 DeepSeek）把自然语言解析为结构化偏好并生成行程，再经自研路线算法校验与重排；大模型超时、限流或余额不足时**自动降级为 rule+algo 离线规划**，功能不中断。
- **自研路线算法**：Haversine 距离矩阵 → 候选剪枝 → 单位时间收益率贪心 → 2-opt 优化 → 跨天均衡，满足开放时间窗、每日 ≤ 630 分钟、每日往返与预算约束。
- **贝叶斯平均排序**：民宿列表默认按贝叶斯平均评分排序，避免评价数少的民宿评分虚高，前端 `sort.js` 与后端逻辑一致。
- **真实数据与安全**：MySQL 7 张 `xia_` 表 + 真实种子数据；JWT（HS256，7 天）登录态、scrypt 加盐密码哈希（数据库中保存 `salt:hash`）、服务端 SVG 图形验证码（120s 过期、一次性）。
- **运营后台**：民宿 / 订单 / 用户 / 游玩点四实体列表、搜索、分页与增删改；仪表盘 4 张指标卡 + 3 个 ECharts 图表，数据全部来自 `/api/admin/stat/*`。

## 技术架构

| 层次 | 技术选型 |
| --- | --- |
| 前端 | 原生 HTML / CSS / JavaScript，**无框架、无 CDN**；ECharts 使用本地文件 `frontend/js/lib/echarts.min.js`；图标为本地 SVG（`mask` 着色） |
| 后端 | Node.js + Express，RESTful + MVC 风格，端口固定 `9112`，统一响应 `{ code, msg, data }`，`express.static` 托管 `frontend/` |
| 数据库 | MySQL（utf8mb4 / InnoDB），7 张 `xia_` 前缀表，凭据仅存放于 `backend/.env` |
| 鉴权 | JWT（HS256，7 天）+ scrypt 加盐哈希 + SVG 图形验证码 + 管理员角色守卫（401 / 403） |
| AI | 仅后端调用大模型；密钥只存 `backend/.env`，前端不出现任何密钥，失败自动离线降级 |

> 所有接口以 `/api/` 为前缀，统一返回 `{ "code": 0, "msg": "提示信息", "data": {} }`，`code=0` 表示成功。

## 目录结构

```
.
├── frontend/                     # 移动端前台 + 运营后台（静态资源）
│   ├── index.html                # 首页
│   ├── list.html / detail.html   # 民宿列表 / 详情
│   ├── search.html / island.html # 搜索 / 海岛玩乐
│   ├── booking.html / orders.html# 预订 / 我的订单
│   ├── login.html / register.html# 登录 / 注册
│   ├── profile.html / about.html # 我的 / 关于
│   ├── ai-trip.html              # AI 行程管家
│   ├── database.html             # 数据库连接测试工具页
│   ├── admin/                    # 运营后台 7 页
│   │   ├── login.html  register.html  dashboard.html
│   │   └── homestays.html  orders.html  users.html  spots.html
│   ├── css/
│   │   ├── xiazhiyuan.css        # 前台主样式（设计系统 + 页面区块）
│   │   ├── xiazhiyuan-admin.css  # 后台样式
│   │   ├── xia_ai.css            # AI 行程页增量样式
│   │   └── xia_database.css      # 数据库工具页样式
│   ├── js/
│   │   ├── common/               # config / request / auth / ui / sort
│   │   ├── pages/                # 各前台页面脚本
│   │   ├── admin/                # 后台页面脚本
│   │   ├── algo/island-route.js  # 前端路线描绘纯函数
│   │   └── lib/echarts.min.js    # ECharts 本地文件
│   └── images/
│       ├── island/               # 海岛与游玩点插画
│       ├── hs/                   # 民宿插画
│       └── ui/                   # 界面装饰、头像、空态、地图；icons/ 为 SVG 图标
├── backend/                      # 后端服务（Node.js + Express）
│   ├── app.js                    # 服务入口
│   ├── package.json
│   ├── .env                      # 环境变量（不入库）
│   ├── config/xia_db.js          # MySQL 连接池
│   ├── controllers/              # 控制器
│   ├── routes/                   # 路由
│   ├── services/                 # AI 代理 / 路线算法 / 验证码
│   ├── middleware/               # 鉴权 / 错误处理
│   ├── utils/                    # 响应、密码、JWT、映射、后台工具
│   ├── seed/xia_seed.js          # 建库建表 + 种子数据（可重复执行）
│   ├── xia_interface.md          # 接口记录
│   └── xia_database.md           # 数据库重建脚本
├── start.bat                     # Windows 一键启动
├── AGENTS.md                     # 项目开发规则
├── xiazhiyuan_prompt.md          # 开发提示词记录
└── README.md
```

## 快速开始

1. **准备 MySQL**：安装并启动 MySQL 8+，确认 root 账号密码与 `backend/.env` 中的 `DB_USER` / `DB_PASSWORD` / `DB_HOST` / `DB_NAME` 一致（默认 `DB_NAME=xia_island_stay`）。
2. **安装依赖**：`cd backend` 后执行 `cnpm i`（失败或超时改用 `npm i`）。
3. **建库与种子数据**：`node seed/xia_seed.js`，自动建库建表并写入种子数据，脚本可重复执行。
4. **启动服务**：`npm start`，或直接双击根目录 `start.bat`（自动装依赖、启动 9112 并打开首页）。
5. **访问站点**：浏览器打开 <http://localhost:9112/index.html>。

## 演示账号

| 角色 | 用户名 | 密码 | 说明 |
| --- | --- | --- | --- |
| 管理员 | `admin` | `admin123` | 可登录运营后台 `admin/dashboard.html` |
| 普通用户 | `xiaoyu` | `123456` | 前台预订与订单 |

> 登录需输入页面上的图形验证码（点击验证码图片可刷新）。

## 页面清单

**前台（13 页）**

| 文件 | 功能 |
| --- | --- |
| `index.html` | 首页：搜索入口、轮播、海岛分类、精选民宿、榜单、全站导航 |
| `list.html` | 民宿列表：筛选、排序、价格双滑块、上拉加载 |
| `detail.html` | 民宿详情：`?id=` 取参、图集、设施、房型、评价、预订栏 |
| `search.html` | 搜索：关键词防抖、历史记录、民宿 / 玩乐双 Tab |
| `island.html` | 海岛玩乐：海岛切换、游玩点、推荐民宿 |
| `booking.html` | 确认预订：日历区间、人数、价格明细、提交订单 |
| `orders.html` | 我的订单：状态 Tab、取消 / 再订 |
| `login.html` | 登录：图形验证码、密码可见、登录回跳 |
| `register.html` | 注册：正则校验、密码强度 |
| `profile.html` | 我的：账号卡、概览、收藏、**管理端首页入口** |
| `about.html` | 关于屿宿 |
| `ai-trip.html` | AI 行程管家：自然语言需求、逐日行程、路线描绘、降级提示 |
| `database.html` | 数据库连接测试工具页：连接状态与表数据自检 |

**后台（7 页）**

| 文件 | 功能 |
| --- | --- |
| `admin/login.html` | 管理员登录（图形验证码 + 角色守卫） |
| `admin/register.html` | 管理员注册（邀请码校验，注册即 admin 角色） |
| `admin/dashboard.html` | 仪表盘：4 指标卡 + 3 个 ECharts 图表 |
| `admin/homestays.html` | 民宿管理：搜索、分页、增删改 |
| `admin/orders.html` | 订单管理：搜索、分页、增删改 |
| `admin/users.html` | 用户管理：搜索、分页、增删改 |
| `admin/spots.html` | 游玩点管理：搜索、分页、增删改 |

> 「我的」页面（`profile.html`）含「管理端首页」入口，未登录或非管理员时由后台页面守卫重定向到 `admin/login.html`。

## 接口与数据库文档

- 接口说明（路径、方法、参数与响应示例，含接口总览）：[`backend/xia_interface.md`](backend/xia_interface.md)
- 数据库重建脚本（建库、7 张表 DDL、全部种子 INSERT）：[`backend/xia_database.md`](backend/xia_database.md)

## AI 配置说明

在 `backend/.env` 中配置：

```ini
LLM_API_KEY=你的大模型密钥
LLM_MODEL=deepseek-ai/DeepSeek-V4-Flash
LLM_API_URL=https://api.siliconflow.cn/v1/chat/completions
```

- 密钥**只允许存放于 `backend/.env`**，仅由后端调用大模型，前端不得出现密钥、不得直接请求大模型服务。
- 当大模型请求超时、被限流（429）、密钥缺失或余额不足（402）时，后端自动降级为本地规则引擎，接口仍返回可行行程，`source` 标记为 `rule+algo`，前端提示「离线规划模式」。

## 图片来源说明

项目共使用 39 张真实照片，全部已下载至本地 `frontend/images/photos/`，运行时不请求任何外部图床：

| 目录 | 数量 | 用途 |
| --- | --- | --- |
| `photos/banner/` | 3 | 首页轮播（1200×630） |
| `photos/island/` | 6 | 六座海岛封面（1600×1000） |
| `photos/hs/` | 12 | 民宿封面与图集（1200×750） |
| `photos/spot/` | 18 | 游玩点封面，按灯塔/海滩/浮潜/渔村/海鲜市场/码头/观景台/博物馆/教堂/庙宇分类匹配（1200×750） |

照片为课程作业素材，来源清单与编号对应关系见项目根目录 `island-photos/manifest.md`（该目录已被 `.gitignore` 忽略，不随仓库提交）。装饰性图形、空态插图与图标仍为本地 SVG（`frontend/images/ui/`）。

## 开发记录

开发过程与每次 AI 指令记录见 [`xiazhiyuan_prompt.md`](xiazhiyuan_prompt.md)。

## Git 仓库地址

<https://github.com/ccxxzzyy/112xzy>

## 常见问题

- **验证码看不清**：点击验证码图片即可刷新（有效期 120 秒，一次使用后失效）。
- **数据库连接失败**：检查 MySQL 是否启动、`backend/.env` 中 `DB_USER` / `DB_PASSWORD` / `DB_HOST` / `DB_NAME` 是否正确，并确认已执行 `node seed/xia_seed.js` 建库建表。
- **端口 9112 被占用**：查找并结束占用进程（Windows 可用 `netstat -ano | findstr 9112` 找到 PID 后 `taskkill /PID <pid> /F`），或释放端口后重新 `npm start`。
- **后台无法进入**：确认已用 `admin` / `admin123` 登录，登录态过期后需重新登录。

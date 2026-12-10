<!--
姓名：夏志远 | 学号：24001010112 |
时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
-->

# 项目开发规则（AGENTS.md）

## 项目结构与技术栈

### 前端
- 前端代码位于 `frontend/` 目录
- 仅使用原生 HTML、CSS、JavaScript，禁止使用任何第三方库、框架、CDN 链接（supabase 和 eecharts 除外）
- 目录结构：`frontend/` 下建 `css/`、`js/`、`fonts/`、`images/` 子目录
- `fonts/` 保留给字体类资源；本项目图标改用「本地 SVG 图标体系」实现（等效 iconfont），目录为 `frontend/images/ui/icons/`
- 前台为移动端站点：以 **375px 为设计基准**，页面容器 `max-width: 480px` 居中，底部固定 TabBar 四项：**首页 / 民宿 / AI 行程 / 我的**
- 前台主样式文件固定为 `frontend/css/xiazhiyuan.css`，后台样式固定为 `frontend/css/xiazhiyuan-admin.css`，页面内不得堆砌大段内联样式
- 图片按用途分目录：`frontend/images/island/`（海岛与游玩点）、`frontend/images/hs/`（民宿）、`frontend/images/ui/`（界面装饰、头像、空态、地图）；文件名一律全英文小写
- 禁止外链字体，统一使用系统字体栈（`-apple-system` / `PingFang SC` / `Microsoft YaHei` 等）

### 后端
- 后端代码位于 `backend/` 目录，使用 Node.js + Express，采用 RESTful + MVC 风格
- 所有接口以 `/api/` 为前缀
- 端口固定为 `9112`
- 通过 `express.static` 托管 `frontend/` 目录
- 后端支持所有跨域访问
- 后端依赖安装：优先使用 `cnpm i 包名`；失败或超时则使用 `npm i 包名`

### 数据库
- 数据库使用 MySQL
- 数据库凭据写入 `backend/.env`（变量名：`DB_USER`、`DB_PASSWORD`、`DB_HOST`、`DB_NAME`），不得出现在代码或本文件中
- `.env` 同时加入 `.gitignore`
- 根据后端的要求自行建立和修改数据库表，每张表建立后，插入至少 8 条有真实业务意义的测试数据

## 命名与注释
- CSS 类名、JS 变量名、JS 函数名、数据库表名（及字段相关命名）一律以 `xia` 开头
- 每个文件头部包含注释块：

  ```
  姓名：夏志远 | 学号：24001010112 |
  时间：yyyy-mm-dd | 大模型：{本次使用的大模型名称}
  ```

## 记录文件（一律追加写入，禁止覆盖已有内容）

- `xiazhiyuan_prompt.md`（项目根目录）：每次向 AI 发出开发指令后，追加记录：时间 | 提示词全文 | 大模型名称
- `backend/xia_interface.md`：每次创建或修改接口后，追加：接口路径 | HTTP 方法 | 请求参数（含示例）| 响应格式（含 JSON 示例）| 修改时间
- `backend/xia_database.md`：每次建表、改表或插入数据后，按执行顺序追加对应 SQL 语句（含测试数据的 INSERT），要求仅凭此文件即可在新机器上完整重建数据库

## 统一响应格式
所有接口统一使用如下 JSON 响应格式，`code=0` 表示成功，非 0 表示失败：

```json
{ "code": 0, "msg": "提示信息", "data": {} }
```

## 前端约定
- 服务器返回的数据和错误信息输出到浏览器控制台（`console.log` / `console.error`）
- 新建 HTML 页面后，在 `frontend/index.html` 中追加超链接入口；文件名包含 `detail` 的页面除外

## 移动端设计规范（2026-12-07 补充）

- 设计基准 375px，视口 `width=device-width, initial-scale=1, viewport-fit=cover`；页面容器 `.xia-app` 使用 `max-width: 480px; margin: 0 auto` 居中
- 底部 TabBar 固定四项：首页 `index.html`、民宿 `list.html`、AI 行程 `ai-trip.html`、我的 `profile.html`；当前项加 `.xia-tabbar-item--active`，由 `xiaUI.xiaSetTabbarActive(name)` 统一维护
- TabBar 高度 62px 并叠加 `padding-bottom: env(safe-area-inset-bottom)`，正文底部需留出同等空间，避免内容被遮挡
- 页面滚动容器为 `body`，`.xia-app` 内部不出现横向滚动；屏幕宽度 320 / 375 / 390 / 414 均不得破版
- 视觉风格：海洋度假风（深海青蓝 + 珊瑚橙 + 米白），卡片圆角 14px、阴影柔和，禁止出现未加修饰的系统默认控件样式

## 样式与命名补充

- CSS 变量一律以 `--xia-` 开头（如 `--xia-color-primary`、`--xia-radius-md`、`--xia-tabbar-h`），统一在 `xiazhiyuan.css` 的 `:root` 中声明
- 后台页面只引入 `xiazhiyuan-admin.css`，该文件不依赖前台样式，可重复定义按钮、表单、弹窗等基础组件
- 图标使用方式：`<i class="xia-icon xia-icon-home"></i>`，图标文件位于 `frontend/images/ui/icons/xia-icon-<name>.svg`（24×24 viewBox、`fill="currentColor"`），通过 CSS `mask` 着色，共提供 ≥20 个
- 内容图片使用本地真实照片，存放于 `frontend/images/photos/`（`banner/`、`island/`、`hs/`、`spot/` 四个子目录，文件名全英文小写，jpg 格式）；装饰性图形、空态插图、图标仍使用本地 SVG
- 禁止运行时引用网络图片、Base64 大图或带文字的图片；照片必须下载到本地后再引用

## 公共脚本与接口约定（2026-12-07 补充）

- `frontend/js/common/config.js`：全局配置 `window.xiaConfig`（`xiaApiBase`、`xiaTokenKey`、`xiaUserKey`、`xiaPageSize`）
- `frontend/js/common/request.js`：`xiaRequest(path, options)` 统一请求，自动拼接 `/api`、注入 `Authorization: Bearer <token>`、解析 `{code,msg,data}`；`code !== 0` 抛错，HTTP 401 清除登录态并跳转 `login.html?redirect=当前页`；另提供 `xiaGet / xiaPost / xiaPut / xiaPatch / xiaDelete`
- `frontend/js/common/auth.js`：`xiaAuth` 负责 `localStorage` 中的 `xia_token`、`xia_user` 读写与页面守卫（后台页面由后台脚本单独守卫）
- `frontend/js/common/ui.js`：`xiaUI` 提供 Toast、格式化、防抖、查询参数、骨架屏、空态、确认弹窗等通用能力
- `frontend/js/common/sort.js`：`xiaSort` 提供贝叶斯平均排序纯函数，可在 Node 中 `require` 测试
- 所有新写的 JS 变量名、函数名以 `xia` 开头；不得使用任何第三方库或 CDN
- **AI 密钥只允许存放在 `backend/.env`（`LLM_API_KEY`、`LLM_MODEL`），仅由后端调用大模型，前端不得出现密钥、不得直接请求 LLM 服务**
- 前端渲染用户数据前必须转义（`xiaUI.xiaEscapeHtml`），禁止用 `innerHTML` 直接插入未转义内容
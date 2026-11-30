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
- `fonts/` 存放 iconfont 图标文件（如果有）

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
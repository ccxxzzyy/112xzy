# 接口记录（backend/xia_interface.md）

> 姓名：夏志远 | 学号：24001010112 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
> 本文件一律追加写入，禁止覆盖已有内容。

---

## 2026-11-30 · 健康检查接口

- 接口路径：`/api/xiaHealth`
- HTTP 方法：`GET`
- 请求参数：无

  示例：`GET http://localhost:9112/api/xiaHealth`

- 响应格式：统一 JSON，`code=0` 表示成功

  ```json
  {
    "code": 0,
    "msg": "服务运行正常",
    "data": {
      "service": "xia-web-design-backend",
      "port": 9112,
      "time": "2026-11-30T08:25:54.514Z"
    }
  }
  ```

- 修改时间：2026-11-30 16:25

---

## 2026-11-30 · MySQL 数据库连接测试接口

- 接口路径：`/api/xiaDatabaseTest`
- HTTP 方法：`POST`
- 请求参数（JSON）：

  | 参数 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | username | string | 是 | MySQL 用户名 |
  | password | string | 是 | MySQL 密码 |

  示例：

  ```json
  { "username": "root", "password": "root" }
  ```

- 成功响应示例（`code=0`）：

  ```json
  {
    "code": 0,
    "msg": "数据库连接成功",
    "data": {
      "version": "8.0.36",
      "host": "localhost",
      "port": 3306,
      "database": "xia_web_design",
      "databaseExists": false,
      "databaseCount": 5
    }
  }
  ```

- 失败响应示例（`code` 非 0）：

  ```json
  { "code": 1, "msg": "数据库连接失败：用户名或密码错误", "data": null }
  ```

  ```json
  { "code": 400, "msg": "请输入数据库用户名和密码", "data": null }
  ```

- 说明：主机、端口、目标数据库均由后端读取 `backend/.env`，接口只接收用户名和密码。
- 修改时间：2026-11-30 16:32

---

## 2026-12-07 · 鉴权基础与前台公共接口（14 个）

> 统一响应结构：`{ "code": 0, "msg": "...", "data": ... }`；`code=0` 成功，失败时 HTTP 状态码与 `code` 一致（400/401/403/404/500）。
> 需要登录的接口通过请求头 `Authorization: Bearer <token>` 携带 JWT（有效期 7 天）。

### 1. 图形验证码

- 接口路径：`/api/captcha`
- HTTP 方法：`GET`
- 请求参数：无

  示例：`GET /api/captcha`

- 响应格式：`data: { captchaId, svg }`，`svg` 为 120×44 的 SVG 字符串，验证码 4 位、120 秒有效且一次性使用

  ```json
  {
    "code": 0,
    "msg": "验证码获取成功",
    "data": {
      "captchaId": "5ad37a6e5c4eae770938e4a2",
      "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"120\" height=\"44\" ...>...</svg>"
    }
  }
  ```

- 修改时间：2026-12-07

### 2. 用户注册

- 接口路径：`/api/auth/register`
- HTTP 方法：`POST`
- 请求参数（JSON body）：

  | 参数 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | username | string | 是 | 3~20 位字母、数字或下划线 |
  | password | string | 是 | 6~20 位 |
  | phone | string | 是 | `^1[3-9]\d{9}$` |
  | captchaId | string | 是 | 验证码 id |
  | captchaText | string | 是 | 用户输入的验证码（大小写不敏感） |

  示例：

  ```json
  {
    "username": "testuser01",
    "password": "123456",
    "phone": "13800001111",
    "captchaId": "5ad37a6e5c4eae770938e4a2",
    "captchaText": "J6SQ"
  }
  ```

- 成功响应（`code=0`）：

  ```json
  {
    "code": 0,
    "msg": "注册成功",
    "data": {
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "user": {
        "id": 13,
        "username": "testuser01",
        "phone": "13800001111",
        "avatar": "/images/ui/ui-avatar.svg",
        "role": "user"
      }
    }
  }
  ```

- 失败响应（HTTP 400）：`{ "code": 400, "msg": "验证码错误或已过期，请刷新后重试", "data": null }`，用户名/手机号/密码不合法或用户名已被占用同理
- 修改时间：2026-12-07

### 3. 用户登录

- 接口路径：`/api/auth/login`
- HTTP 方法：`POST`
- 请求参数（JSON body）：`username`、`password`、`captchaId`、`captchaText`

  示例：

  ```json
  { "username": "xiaoyu", "password": "123456", "captchaId": "5ad37a6e5c4eae770938e4a2", "captchaText": "J6SQ" }
  ```

- 成功响应（`code=0`）：

  ```json
  {
    "code": 0,
    "msg": "登录成功",
    "data": {
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "user": {
        "id": 2,
        "username": "xiaoyu",
        "phone": "13800000002",
        "avatar": "/images/ui/ui-avatar.svg",
        "role": "user"
      }
    }
  }
  ```

- 失败响应（HTTP 400）：`{ "code": 400, "msg": "账号或密码错误", "data": null }`（不暴露账号是否存在）；验证码错误返回 `msg: 验证码错误或已过期，请刷新后重试`
- 修改时间：2026-12-07

### 4. 当前登录用户

- 接口路径：`/api/auth/me`
- HTTP 方法：`GET`
- 请求参数：无（需请求头 `Authorization: Bearer <token>`）

- 成功响应（`code=0`）：

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "id": 1,
      "username": "admin",
      "phone": "13800000001",
      "avatar": "/images/ui/ui-avatar.svg",
      "role": "admin"
    }
  }
  ```

- 失败响应（HTTP 401）：`{ "code": 401, "msg": "请先登录", "data": null }`
- 修改时间：2026-12-07

### 5. 海岛列表

- 接口路径：`/api/islands`
- HTTP 方法：`GET`
- 请求参数：无

- 响应格式：`data` 为数组，`tags` 为字符串数组，`homestayCount`/`spotCount` 仅统计 `online` 且未删除的记录

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": [
      {
        "id": 1,
        "slug": "huaniao",
        "name": "花鸟岛",
        "summary": "舟山最东端的灯塔海岛，蓝白渔村与荧光海闻名",
        "cover": "/images/island/island-huaniao.svg",
        "tags": ["灯塔", "荧光海", "蓝白渔村", "日出"],
        "season": "5-10月",
        "homestayCount": 7,
        "spotCount": 10
      }
    ]
  }
  ```

- 修改时间：2026-12-07

### 6. 海岛详情

- 接口路径：`/api/islands/:slug`
- HTTP 方法：`GET`
- 请求参数（路径参数）：`slug` 海岛英文标识，如 `huaniao`

  示例：`GET /api/islands/huaniao`

- 成功响应（`code=0`）：`data: { id, slug, name, summary, description, cover, tags, season, homestays:[卡片], spots:[游玩点] }`

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "id": 1,
      "slug": "huaniao",
      "name": "花鸟岛",
      "summary": "舟山最东端的灯塔海岛，蓝白渔村与荧光海闻名",
      "description": "花鸟岛位于舟山群岛最东端……",
      "cover": "/images/island/island-huaniao.svg",
      "tags": ["灯塔", "荧光海", "蓝白渔村", "日出"],
      "season": "5-10月",
      "homestays": [
        {
          "id": 1,
          "name": "花鸟·灯塔海景民宿",
          "cover": "/images/hs/hs-01.svg",
          "islandId": 1,
          "islandName": "花鸟岛",
          "price": 268,
          "maxGuests": 2,
          "bedrooms": 1,
          "beds": 1,
          "rating": 4.3,
          "reviewCount": 9,
          "bayesScore": 4.336,
          "tags": ["海钓", "渔村体验"],
          "facilities": ["独立卫浴", "空调", "WiFi", "海景露台", "早餐"],
          "address": "花鸟岛南岙村环岛路34号"
        }
      ],
      "spots": [
        {
          "id": 1,
          "name": "花鸟灯塔",
          "islandId": 1,
          "islandName": "花鸟岛",
          "category": "lighthouse",
          "cover": "/images/island/spot-01.svg",
          "openTime": "06:00",
          "closeTime": "18:00",
          "durationMin": 60,
          "ticketPrice": 30,
          "latitude": 30.847955,
          "longitude": 122.657452,
          "description": "花鸟灯塔：白色塔身矗立在礁岩之上……"
        }
      ]
    }
  }
  ```

- 失败响应（HTTP 404）：`{ "code": 404, "msg": "海岛不存在", "data": null }`
- 修改时间：2026-12-07

### 7. 民宿列表（分页 / 筛选 / 排序）

- 接口路径：`/api/homestays`
- HTTP 方法：`GET`
- 请求参数（query）：

  | 参数 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | page | number | 否 | 页码，默认 1 |
  | pageSize | number | 否 | 每页条数，默认 10，最大 50 |
  | islandId | number | 否 | 按海岛过滤 |
  | keyword | string | 否 | 匹配 name / address / tags |
  | minPrice | number | 否 | 最低价 |
  | maxPrice | number | 否 | 最高价 |
  | guests | number | 否 | 可住人数下限（max_guests >= guests） |
  | tags | string | 否 | 逗号分隔，需全部包含（AND LIKE），如 `日出,海景` |
  | sort | string | 否 | `bayes`（默认） / `price-asc` / `price-desc` / `rating` |

  示例：`GET /api/homestays?page=1&pageSize=3&islandId=1&minPrice=200&maxPrice=900&guests=2&tags=海景&sort=bayes`

- 成功响应（`code=0`）：`data: { list, total, page, pageSize, hasMore }`，贝叶斯平均分 `bayesScore` = `(reviewCount/(reviewCount+10))*rating + (10/(reviewCount+10))*4.3`

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "list": [
        {
          "id": 15,
          "name": "东极·极地日出观景房",
          "cover": "/images/hs/hs-03.svg",
          "islandId": 2,
          "islandName": "东极岛",
          "price": 968,
          "maxGuests": 6,
          "bedrooms": 3,
          "beds": 3,
          "rating": 5,
          "reviewCount": 82,
          "bayesScore": 4.924,
          "tags": ["近沙滩", "宠物友好", "日出"],
          "facilities": ["独立卫浴", "空调", "WiFi", "吹风机", "24小时热水"],
          "address": "东极岛东福山村灯塔路139号"
        }
      ],
      "total": 45,
      "page": 1,
      "pageSize": 3,
      "hasMore": true
    }
  }
  ```

- 修改时间：2026-12-07

### 8. 民宿详情

- 接口路径：`/api/homestays/:id`
- HTTP 方法：`GET`
- 请求参数（路径参数）：`id` 民宿主键

  示例：`GET /api/homestays/1`

- 成功响应（`code=0`）：`images`、`facilities`、`tags` 均为数组；`reviews` 为最近 3 条评价

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "id": 1,
      "name": "花鸟·灯塔海景民宿",
      "cover": "/images/hs/hs-01.svg",
      "images": ["/images/hs/hs-01.svg", "/images/hs/hs-02.svg", "/images/hs/hs-03.svg"],
      "price": 268,
      "maxGuests": 2,
      "bedrooms": 1,
      "beds": 1,
      "tags": ["海钓", "渔村体验"],
      "facilities": ["独立卫浴", "空调", "WiFi", "海景露台", "早餐"],
      "address": "花鸟岛南岙村环岛路34号",
      "latitude": 30.865949,
      "longitude": 122.667822,
      "rating": 4.3,
      "reviewCount": 9,
      "description": "灯塔海景民宿与海滩步行 5 分钟可达……",
      "status": "online",
      "island": { "id": 1, "name": "花鸟岛", "slug": "huaniao" },
      "reviews": [
        {
          "id": 1,
          "rating": 5,
          "content": "房间干净，露台看日出非常美。",
          "createdAt": "2026-10-12 09:30:00",
          "username": "haifeng",
          "avatar": "/images/ui/ui-avatar.svg"
        }
      ]
    }
  }
  ```

- 失败响应（HTTP 404）：`{ "code": 404, "msg": "民宿不存在", "data": null }`
- 修改时间：2026-12-07

### 9. 民宿评价列表

- 接口路径：`/api/homestays/:id/reviews`
- HTTP 方法：`GET`
- 请求参数：路径参数 `id`；query 可选 `page`（默认 1）、`pageSize`（默认 10，最大 50）

  示例：`GET /api/homestays/1/reviews?page=1&pageSize=2`

- 成功响应（`code=0`）：

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "list": [
        {
          "id": 5,
          "rating": 4,
          "content": "位置很好，步行到沙滩只要三分钟。",
          "createdAt": "2026-10-18 20:11:00",
          "username": "lanyu",
          "avatar": "/images/ui/ui-avatar.svg"
        }
      ],
      "total": 5,
      "page": 1,
      "pageSize": 2
    }
  }
  ```

- 修改时间：2026-12-07

### 10. 游玩点列表

- 接口路径：`/api/spots`
- HTTP 方法：`GET`
- 请求参数（query）：`islandId`（可选，按海岛过滤）

  示例：`GET /api/spots?islandId=1`

- 成功响应（`code=0`）：`data` 为数组，`openTime`/`closeTime` 为 `HH:mm`

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": [
      {
        "id": 1,
        "name": "花鸟灯塔",
        "islandId": 1,
        "islandName": "花鸟岛",
        "category": "lighthouse",
        "cover": "/images/island/spot-01.svg",
        "openTime": "06:00",
        "closeTime": "18:00",
        "durationMin": 60,
        "ticketPrice": 30,
        "latitude": 30.847955,
        "longitude": 122.657452,
        "description": "花鸟灯塔：白色塔身矗立在礁岩之上……"
      }
    ]
  }
  ```

- 修改时间：2026-12-07

### 11. 联合搜索

- 接口路径：`/api/search`
- HTTP 方法：`GET`
- 请求参数（query）：`kw` 关键词；为空时返回空数组

  示例：`GET /api/search?kw=海`

- 成功响应（`code=0`）：`homestays`/`spots` 各最多 20 条，字段同民宿卡片与游玩点

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "keyword": "海",
      "homestays": [],
      "spots": []
    }
  }
  ```

- 修改时间：2026-12-07

### 12. 创建订单（需登录）

- 接口路径：`/api/bookings`
- HTTP 方法：`POST`
- 请求参数（JSON body，需 `Authorization: Bearer <token>`）：

  | 参数 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | homestayId | number | 是 | 民宿 id |
  | checkIn | string | 是 | 入住日期 `YYYY-MM-DD` |
  | checkOut | string | 是 | 离店日期 `YYYY-MM-DD`，需晚于入住 |
  | guests | number | 是 | 入住人数，不超过民宿 max_guests |
  | contactName | string | 是 | 联系人姓名 |
  | contactPhone | string | 是 | 11 位手机号 |
  | remark | string | 否 | 备注，最长 255 字符 |

  示例：

  ```json
  {
    "homestayId": 2,
    "checkIn": "2026-12-20",
    "checkOut": "2026-12-22",
    "guests": 2,
    "contactName": "林小雨",
    "contactPhone": "13812345678",
    "remark": "需要安静楼层"
  }
  ```

- 成功响应（`code=0`）：订单号 `XS` + `YYYYMMDD` + 4 位随机数，`totalPrice = price * nights`

  ```json
  {
    "code": 0,
    "msg": "预订成功，等待商家确认",
    "data": {
      "id": 121,
      "orderNo": "XS202612079837",
      "checkIn": "2026-12-20",
      "checkOut": "2026-12-22",
      "nights": 2,
      "guests": 2,
      "totalPrice": 1056,
      "status": "pending"
    }
  }
  ```

- 失败响应：HTTP 401 `{ "code": 401, "msg": "请先登录", "data": null }`；HTTP 400 如 `{ "code": 400, "msg": "入住人数超过该民宿上限（最多 3 人）", "data": null }`
- 修改时间：2026-12-07

### 13. 我的订单列表（需登录）

- 接口路径：`/api/bookings`
- HTTP 方法：`GET`
- 请求参数（query）：`status` 可选，取值 `pending` / `confirmed` / `completed` / `cancelled`；需 `Authorization: Bearer <token>`

  示例：`GET /api/bookings?status=pending`

- 成功响应（`code=0`）：仅当前用户订单，按 `created_at` 倒序

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "list": [
        {
          "id": 121,
          "orderNo": "XS202612079837",
          "homestayId": 2,
          "homestayName": "花鸟·蓝白渔家小院",
          "cover": "/images/hs/hs-02.svg",
          "islandName": "花鸟岛",
          "checkIn": "2026-12-20",
          "checkOut": "2026-12-22",
          "nights": 2,
          "guests": 2,
          "totalPrice": 1056,
          "status": "pending",
          "createdAt": "2026-12-07 15:52:10"
        }
      ]
    }
  }
  ```

- 失败响应：HTTP 401；`status` 非法时 HTTP 400 `{ "code": 400, "msg": "订单状态参数不合法", "data": null }`
- 修改时间：2026-12-07

### 14. 取消订单（需登录）

- 接口路径：`/api/bookings/:id/cancel`
- HTTP 方法：`PATCH`
- 请求参数：路径参数 `id` 订单 id；需 `Authorization: Bearer <token>`（仅本人订单，`pending`/`confirmed` 可取消）

  示例：`PATCH /api/bookings/121/cancel`

- 成功响应（`code=0`）：

  ```json
  { "code": 0, "msg": "订单已取消", "data": { "id": 121, "status": "cancelled" } }
  ```

- 失败响应：HTTP 401；HTTP 400 `{ "code": 400, "msg": "订单不存在或无权操作", "data": null }` 或 `{ "code": 400, "msg": "当前状态的订单不可取消", "data": null }`
- 修改时间：2026-12-07

### 15. 管理端守卫（行为说明）

- `/api/admin/*` 全路径挂载守卫中间件：`/api/admin/login` 例外（后台登录接口由后续模块实现），其余请求无 token 返回 HTTP 401 `{ "code": 401, "msg": "请先登录", "data": null }`，普通用户 token 返回 HTTP 403 `{ "code": 403, "msg": "无管理员权限", "data": null }`
- 修改时间：2026-12-07

### 16. AI 行程生成（无需登录）

- 接口路径：`/api/ai/trip`
- HTTP 方法：`POST`
- 请求参数（JSON body）：

  | 字段 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | message | string | 是 | 自然语言需求，2~200 字 |
  | days | number | 否 | 天数 1~7，默认由解析结果决定（无则 3） |
  | people | number | 否 | 人数 1~8，默认由解析结果决定（无则 2） |
  | budget | number | 否 | 总预算 500~50000 元，默认由解析结果决定（无则 3000） |

  示例：

  ```json
  { "message": "我想和女朋友去花鸟岛玩三天，预算四千，喜欢日出和海景，想吃海鲜，不要太吵", "days": 3, "people": 2, "budget": 4000 }
  ```

- 成功响应（`code=0`）：`source` 为 `llm+algo`（大模型解析）或 `rule+algo`（离线规则降级）；同一 `message|days|people|budget` 命中缓存时 `cached=true`；IP 每分钟限 5 次

  ```json
  {
    "code": 0,
    "msg": "行程生成成功",
    "data": {
      "preference": {
        "days": 3,
        "people": 2,
        "budget": 4000,
        "tags": ["日出", "海景", "美食", "安静"],
        "avoid": [],
        "islandSlug": "huaniao",
        "summary": "情侣三天花鸟岛，看日出海景、吃海鲜、环境安静",
        "tips": ["清晨看日出注意保暖", "海鲜市场可代加工"]
      },
      "days": [
        {
          "day": 1,
          "theme": "日出·海景主题",
          "startTime": "08:30",
          "endTime": "15:51",
          "totalDuration": 462,
          "distanceKm": 12.4,
          "items": [
            {
              "spotId": 1,
              "name": "花鸟灯塔",
              "category": "lighthouse",
              "cover": "/images/island/spot-01.svg",
              "startTime": "08:47",
              "endTime": "10:47",
              "stayMinutes": 120,
              "travelMinutes": 17,
              "ticketPrice": 60,
              "latitude": 30.8612,
              "longitude": 122.6641,
              "reason": "标签匹配：海景、摄影"
            }
          ]
        }
      ],
      "homestays": [
        {
          "id": 1,
          "name": "花鸟·海风里海景民宿",
          "cover": "/images/hs/hs-01.svg",
          "price": 528,
          "maxGuests": 4,
          "rating": 4.9,
          "reviewCount": 128,
          "tags": ["海景", "亲子"],
          "islandName": "花鸟岛"
        }
      ],
      "source": "llm+algo",
      "adjusted": 0,
      "tips": ["已自动避开 12:00-13:00 午餐时段，每天最多安排 5 个游玩点", "门票总花费不超过预算的 40%"],
      "offline": false,
      "cached": false
    }
  }
  ```

- 约束说明：`days` 数组长度等于最终天数；每天 `totalDuration ≤ 630`、点数 ≤ 5；每个点位于开放时间窗内；同一天与跨天均无重复点；门票合计不超过预算 40%
- 失败响应：HTTP 400 `{ "code": 400, "msg": "请输入 2~200 字的行程需求", "data": null }`（`days`/`people`/`budget` 越界同理）；HTTP 429 `{ "code": 429, "msg": "请求过于频繁，请 1 分钟后再试", "data": null }`；LLM 异常自动降级为 `rule+algo`，不返回 500
- 修改时间：2026-12-07

### 17. 后台管理员登录（免令牌）

- 接口路径：`/api/admin/login`
- HTTP 方法：`POST`
- 请求参数（JSON body）：`username` 管理员账号；`password` 密码；`captchaId` 验证码 id（先调 `GET /api/captcha`）；`captchaText` 验证码字符

  示例：

  ```json
  { "username": "admin", "password": "admin123", "captchaId": "9f2c1d7b8e0a4c6d9b3e5f7a", "captchaText": "X7K2" }
  ```

- 成功响应（`code=0`）：返回 JWT 与管理员信息，后续请求带 `Authorization: Bearer <token>`

  ```json
  {
    "code": 0,
    "msg": "登录成功",
    "data": {
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.xxx.yyy",
      "user": { "id": 1, "username": "admin", "phone": "13800000000", "avatar": "/images/ui/ui-avatar.svg", "role": "admin" }
    }
  }
  ```

- 失败响应：HTTP 400 `{ "code": 400, "msg": "验证码错误或已过期，请刷新后重试", "data": null }`（账号或密码错误同为 400）；HTTP 403 `{ "code": 403, "msg": "该账号无管理员权限", "data": null }`（账号被禁用同为 403）
- 修改时间：2026-12-07

### 18. 后台民宿列表

- 接口路径：`/api/admin/homestays`
- HTTP 方法：`GET`
- 请求参数（query，需管理员 token）：`keyword` 可选，匹配名称/地址/标签；`islandId` 可选；`page` 默认 1；`pageSize` 默认 8（最大 50）；包含 `offline` 民宿

  示例：`GET /api/admin/homestays?keyword=海&page=1&pageSize=8`

- 成功响应（`code=0`）：

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "list": [
        {
          "id": 1,
          "islandId": 1,
          "islandName": "花鸟岛",
          "name": "花鸟·海风里海景民宿",
          "cover": "/images/hs/hs-01.svg",
          "images": ["/images/hs/hs-01.svg"],
          "price": 528,
          "maxGuests": 4,
          "bedrooms": 2,
          "beds": 2,
          "tags": ["海景", "亲子"],
          "facilities": ["WiFi", "热水"],
          "address": "花鸟岛渔村路 18 号",
          "latitude": 30.8601,
          "longitude": 122.6648,
          "rating": 4.9,
          "reviewCount": 128,
          "description": "推窗即海的渔家小院",
          "status": "online",
          "createdAt": "2026-12-01 10:00:00",
          "updatedAt": "2026-12-07 10:00:00"
        }
      ],
      "total": 35,
      "page": 1,
      "pageSize": 8
    }
  }
  ```

- 失败响应：HTTP 401（无 token）、403（非管理员）
- 修改时间：2026-12-07

### 19. 新增民宿

- 接口路径：`/api/admin/homestays`
- HTTP 方法：`POST`
- 请求参数（JSON body，需管理员 token）：`name` 必填；`islandId` 必填；`price` 必填（0~100000）；`cover` 可选，默认 `/images/hs/hs-01.svg`；`images`/`facilities` 可为数组（自动转 JSON）；`tags` 可为数组（自动转逗号分隔）；`maxGuests`/`bedrooms`/`beds`/`address`/`latitude`/`longitude`/`description`/`status` 可选

  示例：

  ```json
  {
    "name": "花鸟·自动化测试民宿",
    "islandId": 1,
    "price": 288,
    "images": ["/images/hs/hs-02.svg"],
    "facilities": ["WiFi", "热水"],
    "tags": ["海景"],
    "maxGuests": 4,
    "address": "花鸟岛测试路 1 号"
  }
  ```

- 成功响应（`code=0`）：返回新增后的完整民宿对象（结构同列表项）

  ```json
  { "code": 0, "msg": "新增成功", "data": { "id": 49, "islandId": 1, "islandName": "花鸟岛", "name": "花鸟·自动化测试民宿", "cover": "/images/hs/hs-01.svg", "images": ["/images/hs/hs-02.svg"], "price": 288, "maxGuests": 4, "bedrooms": 1, "beds": 1, "tags": ["海景"], "facilities": ["WiFi", "热水"], "address": "花鸟岛测试路 1 号", "rating": 0, "reviewCount": 0, "status": "online", "createdAt": "2026-12-07 16:20:00", "updatedAt": "2026-12-07 16:20:00" } }
  ```

- 失败响应：HTTP 400 `{ "code": 400, "msg": "请填写民宿名称", "data": null }` / `{ "code": 400, "msg": "所属海岛不存在", "data": null }`
- 修改时间：2026-12-07

### 20. 更新民宿

- 接口路径：`/api/admin/homestays/:id`
- HTTP 方法：`PUT`
- 请求参数（JSON body，需管理员 token）：支持部分更新，字段同新增；`status` 仅 `online`/`offline`

  示例：`PUT /api/admin/homestays/49`，body `{ "price": 328, "status": "offline" }`

- 成功响应（`code=0`）：返回更新后的完整民宿对象

- 失败响应：HTTP 404 `{ "code": 404, "msg": "民宿不存在", "data": null }`；HTTP 400 `{ "code": 400, "msg": "没有需要更新的字段", "data": null }`
- 修改时间：2026-12-07

### 21. 删除民宿（软删除）

- 接口路径：`/api/admin/homestays/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径参数 `id`；需管理员 token
- 成功响应（`code=0`）：`{ "code": 0, "msg": "删除成功", "data": { "id": 49 } }`
- 失败响应：HTTP 404 `{ "code": 404, "msg": "民宿不存在或已删除", "data": null }`
- 说明：仅置 `deleted=1`，数据保留，列表不再返回
- 修改时间：2026-12-07

### 22. 后台订单列表

- 接口路径：`/api/admin/orders`
- HTTP 方法：`GET`
- 请求参数（query，需管理员 token）：`keyword` 可选，匹配订单号/联系人/民宿名；`status` 可选，`pending`/`confirmed`/`completed`/`cancelled`；`page` 默认 1；`pageSize` 默认 8（最大 50）

  示例：`GET /api/admin/orders?keyword=XS20261207&status=pending&page=1&pageSize=8`

- 成功响应（`code=0`）：

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "list": [
        {
          "id": 121,
          "orderNo": "XS202612079837",
          "userId": 3,
          "username": "beike",
          "homestayId": 2,
          "homestayName": "花鸟·蓝白渔家小院",
          "islandName": "花鸟岛",
          "cover": "/images/hs/hs-02.svg",
          "checkIn": "2026-12-20",
          "checkOut": "2026-12-22",
          "nights": 2,
          "guests": 2,
          "totalPrice": 1056,
          "contactName": "贝可",
          "contactPhone": "13800138000",
          "status": "pending",
          "remark": "",
          "createdAt": "2026-12-07 15:52:10",
          "updatedAt": "2026-12-07 15:52:10"
        }
      ],
      "total": 30,
      "page": 1,
      "pageSize": 8
    }
  }
  ```

- 失败响应：HTTP 400 `{ "code": 400, "msg": "订单状态不合法", "data": null }`；HTTP 401/403
- 修改时间：2026-12-07

### 23. 管理员手工建单

- 接口路径：`/api/admin/orders`
- HTTP 方法：`POST`
- 请求参数（JSON body，需管理员 token）：`username` 或 `userId`（二选一）；`homestayId`；`checkIn`/`checkOut`（YYYY-MM-DD，1~30 晚）；`guests`（1~8，且不超过民宿最大可住人数）；`contactName`；`contactPhone`（11 位手机号）；`remark` 可选；`status` 可选，默认 `pending`

  示例：

  ```json
  {
    "username": "beike",
    "homestayId": 2,
    "checkIn": "2026-12-20",
    "checkOut": "2026-12-22",
    "guests": 2,
    "contactName": "自动化测试",
    "contactPhone": "13800138000",
    "remark": "后台手工建单测试"
  }
  ```

- 成功响应（`code=0`）：返回新建订单（结构同列表项），`totalPrice = 民宿单价 × 晚数`

  ```json
  { "code": 0, "msg": "新增成功", "data": { "id": 142, "orderNo": "XS202612078873", "userId": 3, "username": "beike", "homestayId": 2, "homestayName": "花鸟·蓝白渔家小院", "checkIn": "2026-12-20", "checkOut": "2026-12-22", "nights": 2, "guests": 2, "totalPrice": 1056, "contactName": "自动化测试", "contactPhone": "13800138000", "status": "pending", "remark": "后台手工建单测试", "createdAt": "2026-12-07 16:25:00", "updatedAt": "2026-12-07 16:25:00" } }
  ```

- 失败响应：HTTP 400 `{ "code": 400, "msg": "请填写下单用户名或用户 id", "data": null }` / `{ "code": 400, "msg": "入住人数超过该民宿最大可住人数", "data": null }`；HTTP 404 `{ "code": 404, "msg": "民宿不存在", "data": null }`
- 修改时间：2026-12-07

### 24. 更新订单

- 接口路径：`/api/admin/orders/:id`
- HTTP 方法：`PUT`
- 请求参数（JSON body，需管理员 token）：`status`（枚举值同上）、`remark`、`contactName`、`contactPhone` 均可选

  示例：`PUT /api/admin/orders/121`，body `{ "status": "confirmed", "remark": "已电话确认" }`

- 成功响应（`code=0`）：返回更新后的订单
- 失败响应：HTTP 404 `{ "code": 404, "msg": "订单不存在", "data": null }`；HTTP 400 状态非法或无可更新字段
- 修改时间：2026-12-07

### 25. 删除订单（物理删除）

- 接口路径：`/api/admin/orders/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径参数 `id`；需管理员 token
- 成功响应（`code=0`）：`{ "code": 0, "msg": "删除成功", "data": { "id": 142 } }`
- 说明：删除前先执行 `UPDATE xia_review SET booking_id = NULL WHERE booking_id = :id`，再物理删除订单
- 失败响应：HTTP 404 `{ "code": 404, "msg": "订单不存在", "data": null }`
- 修改时间：2026-12-07

### 26. 后台用户列表

- 接口路径：`/api/admin/users`
- HTTP 方法：`GET`
- 请求参数（query，需管理员 token）：`keyword` 可选，匹配用户名/手机号；`page` 默认 1；`pageSize` 默认 8（最大 50）；不返回密码，附带 `orderCount`

  示例：`GET /api/admin/users?keyword=bei&page=1&pageSize=8`

- 成功响应（`code=0`）：

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "list": [
        { "id": 3, "username": "beike", "phone": "13800138000", "avatar": "/images/ui/ui-avatar.svg", "role": "user", "status": 1, "orderCount": 6, "createdAt": "2026-12-01 09:00:00", "updatedAt": "2026-12-07 09:00:00" }
      ],
      "total": 12,
      "page": 1,
      "pageSize": 8
    }
  }
  ```

- 失败响应：HTTP 401/403
- 修改时间：2026-12-07

### 27. 新增用户

- 接口路径：`/api/admin/users`
- HTTP 方法：`POST`
- 请求参数（JSON body，需管理员 token）：`username`（3~20 位字母/数字/下划线）；`password`（6~20 位）；`phone` 可选（11 位手机号）；`role` 可选，`user`/`admin`，默认 `user`；`status` 可选，1/0，默认 1

  示例：

  ```json
  { "username": "test_user_01", "password": "123456", "phone": "13900139000", "role": "user", "status": 1 }
  ```

- 成功响应（`code=0`）：返回新用户（不返回密码）

  ```json
  { "code": 0, "msg": "新增成功", "data": { "id": 18, "username": "test_user_01", "phone": "13900139000", "avatar": "", "role": "user", "status": 1, "orderCount": 0, "createdAt": "2026-12-07 16:30:00", "updatedAt": "2026-12-07 16:30:00" } }
  ```

- 失败响应：HTTP 400 `{ "code": 400, "msg": "用户名已存在", "data": null }` / `{ "code": 400, "msg": "密码长度需为 6~20 位", "data": null }`
- 修改时间：2026-12-07

### 28. 更新用户

- 接口路径：`/api/admin/users/:id`
- HTTP 方法：`PUT`
- 请求参数（JSON body，需管理员 token）：`phone`/`role`/`status` 可选；`password` 可选，传入即重置为新密码（6~20 位）

  示例：`PUT /api/admin/users/3`，body `{ "status": 0 }`

- 成功响应（`code=0`）：返回更新后的用户（不返回密码）
- 失败响应：HTTP 404 `{ "code": 404, "msg": "用户不存在", "data": null }`；HTTP 400 参数非法
- 修改时间：2026-12-07

### 29. 删除用户（软删除）

- 接口路径：`/api/admin/users/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径参数 `id`；需管理员 token
- 成功响应（`code=0`）：`{ "code": 0, "msg": "删除成功", "data": { "id": 18 } }`
- 失败响应：HTTP 400 `{ "code": 400, "msg": "不能删除当前登录的管理员账号", "data": null }`；HTTP 404 `{ "code": 404, "msg": "用户不存在或已删除", "data": null }`
- 修改时间：2026-12-07

### 30. 后台游玩点列表

- 接口路径：`/api/admin/spots`
- HTTP 方法：`GET`
- 请求参数（query，需管理员 token）：`keyword` 可选，匹配名称/介绍；`islandId` 可选；`page` 默认 1；`pageSize` 默认 8（最大 50）；包含 `offline`

  示例：`GET /api/admin/spots?keyword=灯塔&islandId=1&page=1&pageSize=8`

- 成功响应（`code=0`）：

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "list": [
        {
          "id": 1,
          "islandId": 1,
          "islandName": "花鸟岛",
          "name": "花鸟灯塔",
          "category": "lighthouse",
          "cover": "/images/island/spot-01.svg",
          "openTime": "08:00",
          "closeTime": "17:30",
          "durationMin": 120,
          "ticketPrice": 60,
          "latitude": 30.8612,
          "longitude": 122.6641,
          "description": "百年灯塔，观日出与海景的绝佳位置",
          "status": "online",
          "createdAt": "2026-12-01 10:00:00"
        }
      ],
      "total": 60,
      "page": 1,
      "pageSize": 8
    }
  }
  ```

- 失败响应：HTTP 401/403
- 修改时间：2026-12-07

### 31. 新增游玩点

- 接口路径：`/api/admin/spots`
- HTTP 方法：`POST`
- 请求参数（JSON body，需管理员 token）：`name` 必填；`islandId` 必填；`openTime`/`closeTime` 可选，默认 `08:00`/`18:00`（HH:mm）；`durationMin` 默认 60（30~600）；`ticketPrice` 默认 0；`category` 默认 `viewpoint`；`cover` 默认 `/images/island/spot-01.svg`；`latitude`/`longitude`/`description`/`status` 可选

  示例：

  ```json
  { "name": "自动化测试观景台", "islandId": 1, "category": "viewpoint", "openTime": "09:00", "closeTime": "17:00", "durationMin": 60, "ticketPrice": 20, "latitude": 30.8612, "longitude": 122.6641, "description": "自动化测试用" }
  ```

- 成功响应（`code=0`）：返回新增后的完整游玩点（结构同列表项）
- 失败响应：HTTP 400 `{ "code": 400, "msg": "关闭时间必须晚于开放时间", "data": null }` / `{ "code": 400, "msg": "游玩点分类不合法", "data": null }`
- 修改时间：2026-12-07

### 32. 更新游玩点

- 接口路径：`/api/admin/spots/:id`
- HTTP 方法：`PUT`
- 请求参数（JSON body，需管理员 token）：支持部分更新，字段同新增

  示例：`PUT /api/admin/spots/61`，body `{ "ticketPrice": 25, "status": "offline" }`

- 成功响应（`code=0`）：返回更新后的游玩点
- 失败响应：HTTP 404 `{ "code": 404, "msg": "游玩点不存在", "data": null }`；HTTP 400 参数非法
- 修改时间：2026-12-07

### 33. 删除游玩点（软删除）

- 接口路径：`/api/admin/spots/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径参数 `id`；需管理员 token
- 成功响应（`code=0`）：`{ "code": 0, "msg": "删除成功", "data": { "id": 61 } }`
- 失败响应：HTTP 404 `{ "code": 404, "msg": "游玩点不存在或已删除", "data": null }`
- 修改时间：2026-12-07

### 34. 后台统计概览

- 接口路径：`/api/admin/stat/overview`
- HTTP 方法：`GET`
- 请求参数：无（需管理员 token）
- 成功响应（`code=0`）：`totalRevenue` 统计非 `cancelled` 订单；`avgRating` 为在售民宿平均分

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "userCount": 12,
      "homestayCount": 48,
      "orderCount": 121,
      "totalRevenue": 173664,
      "todayOrders": 1,
      "pendingOrders": 30,
      "onlineHomestays": 45,
      "avgRating": 4.6
    }
  }
  ```

- 失败响应：HTTP 401 `{ "code": 401, "msg": "请先登录", "data": null }`；HTTP 403 非管理员
- 修改时间：2026-12-07

### 35. 后台统计趋势（近 7 天）

- 接口路径：`/api/admin/stat/trend`
- HTTP 方法：`GET`
- 请求参数：无（需管理员 token）
- 成功响应（`code=0`）：`dates` 为最近 7 天 `MM-DD`；`revenues` 同日非取消订单金额；`islandShare` 各岛订单数；`priceBuckets` 民宿价格 5 档分布

  ```json
  {
    "code": 0,
    "msg": "获取成功",
    "data": {
      "dates": ["12-01", "12-02", "12-03", "12-04", "12-05", "12-06", "12-07"],
      "orderCounts": [4, 6, 3, 5, 7, 2, 1],
      "revenues": [3120, 5280, 2400, 3980, 6120, 1580, 700],
      "islandShare": [
        { "name": "花鸟岛", "value": 28 },
        { "name": "东极岛", "value": 24 },
        { "name": "鼓浪屿", "value": 20 }
      ],
      "priceBuckets": [
        { "name": "0-300", "value": 6 },
        { "name": "300-600", "value": 18 },
        { "name": "600-1000", "value": 16 },
        { "name": "1000-1500", "value": 8 },
        { "name": "1500+", "value": 0 }
      ]
    }
  }
  ```

- 失败响应：HTTP 401/403
- 修改时间：2026-12-07


---

## 接口总览（2026-12-07 追加）

> 全部接口以 `/api/` 为前缀，统一返回 `{ "code": 0, "msg": "...", "data": {...} }`，`code=0` 表示成功。
> 标注「需登录」的接口需在请求头携带 `Authorization: Bearer <token>`；`/api/admin/*`（除 `/login`）需管理员角色，无 token 返回 401、非 admin 返回 403。
> **接口总数：36 个**（其中业务接口 34 个，另含 2 个基础工具接口）。

### 基础工具（2）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/xiaHealth` | 服务健康检查，返回服务名、端口与时间 |
| POST | `/api/xiaDatabaseTest` | 数据库连接测试（database.html 使用），接收用户名与密码 |

### 鉴权（4）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/captcha` | 生成 SVG 图形验证码（120s 过期、一次性） |
| POST | `/api/auth/register` | 用户注册（scrypt 加盐哈希存储密码） |
| POST | `/api/auth/login` | 用户登录，校验验证码并签发 JWT（HS256，7 天） |
| GET | `/api/auth/me` | 获取当前登录用户信息（需登录） |

### 海岛 / 民宿 / 游玩点 / 搜索（7）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/islands` | 海岛列表 |
| GET | `/api/islands/:slug` | 海岛详情（按 slug） |
| GET | `/api/homestays` | 民宿列表：分页、价格 / 人数 / 标签筛选、关键词、贝叶斯平均排序 |
| GET | `/api/homestays/:id` | 民宿详情（图集、设施、房型、须知） |
| GET | `/api/homestays/:id/reviews` | 民宿评价列表（分页） |
| GET | `/api/spots` | 游玩点列表（可按 islandId 过滤） |
| GET | `/api/search` | 民宿 + 游玩点联合搜索（关键词 kw） |

### 订单（3）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/bookings` | 创建订单（需登录） |
| GET | `/api/bookings` | 我的订单列表（需登录，按状态筛选） |
| PATCH | `/api/bookings/:id/cancel` | 取消订单（需登录） |

### AI 行程（1）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/ai/trip` | AI 行程生成：LLM 解析 + 算法校验重排，失败自动降级 rule+algo |

### 后台管理（19，除登录外均需管理员 token）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/admin/login` | 后台管理员登录（免令牌，校验验证码与角色） |
| GET | `/api/admin/homestays` | 民宿列表（搜索 + 分页） |
| POST | `/api/admin/homestays` | 新增民宿 |
| PUT | `/api/admin/homestays/:id` | 更新民宿 |
| DELETE | `/api/admin/homestays/:id` | 删除民宿（软删除） |
| GET | `/api/admin/orders` | 订单列表（搜索 + 分页） |
| POST | `/api/admin/orders` | 管理员手工建单 |
| PUT | `/api/admin/orders/:id` | 更新订单 |
| DELETE | `/api/admin/orders/:id` | 删除订单（物理删除） |
| GET | `/api/admin/users` | 用户列表（搜索 + 分页） |
| POST | `/api/admin/users` | 新增用户 |
| PUT | `/api/admin/users/:id` | 更新用户 |
| DELETE | `/api/admin/users/:id` | 删除用户（软删除） |
| GET | `/api/admin/spots` | 游玩点列表（搜索 + 分页） |
| POST | `/api/admin/spots` | 新增游玩点 |
| PUT | `/api/admin/spots/:id` | 更新游玩点 |
| DELETE | `/api/admin/spots/:id` | 删除游玩点（软删除） |
| GET | `/api/admin/stat/overview` | 仪表盘指标概览（4 张指标卡） |
| GET | `/api/admin/stat/trend` | 近 7 天趋势、海岛占比与价格区间分布（3 个图表） |

- 修改时间：2026-12-07

---

### 观景时刻（2026-12-14 新增，前台公开）

- 接口路径：`/api/sunlight`
- HTTP 方法：`GET`
- 请求参数（query）：

  | 参数 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | islandId | number | 是 | 海岛 id，取该岛在线民宿经纬度均值作为计算坐标 |
  | date | string | 否 | `YYYY-MM-DD`，缺省取东八区今天 |

  示例：`GET /api/sunlight?islandId=1&date=2026-12-14`

- 响应格式：统一 `{ code, msg, data }`，`data` 内含日出日落、黄金时刻、蓝调时刻与倒计时

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "island": { "id": 1, "slug": "huaniao", "name": "花鸟岛", "latitude": 30.859, "longitude": 122.6703, "homestayCount": 7 },
    "date": "2026-12-14",
    "timezone": "Asia/Shanghai",
    "xiaAvailable": true,
    "xiaState": "day",
    "xiaProgress": 0.883,
    "xiaSunrise": "06:38",
    "xiaSunset": "16:49",
    "xiaSolarNoon": "11:43",
    "xiaSunriseIso": "2026-12-13T22:38:49.185Z",
    "xiaSunsetIso": "2026-12-14T08:49:03.809Z",
    "xiaDayLength": "10 小时 10 分",
    "xiaNoonAltitude": 36,
    "xiaGoldenMorning": { "xiaStart": "06:38", "xiaEnd": "07:15" },
    "xiaGoldenEvening": { "xiaStart": "16:12", "xiaEnd": "16:49" },
    "xiaBlueMorning": { "xiaStart": "06:12", "xiaEnd": "06:38" },
    "xiaBlueEvening": { "xiaStart": "16:49", "xiaEnd": "17:15" },
    "xiaCountdown": { "xiaTarget": "sunset", "xiaMinutes": 71, "xiaText": "1 小时 11 分", "xiaAt": "16:49" }
  }
}
```

- 失败示例：`{ "code": 400, "msg": "缺少 islandId 参数", "data": null }`
- 实现说明：`backend/utils/xiaSun.js` 用 NOAA 太阳位置公式纯函数计算（均时差、赤纬、时角），无第三方依赖；前端 `frontend/js/pages/xia_sunlight.js` 绘制 SVG 太阳弧并每分钟刷新倒计时
- 修改时间：2026-12-14

---

### 同岛价格定位图（2026-12-14 新增，前台公开）

- 接口路径：`/api/price-map`
- HTTP 方法：`GET`
- 请求参数（query）：

  | 参数 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | islandId | number | 否 | 指定海岛则只对比该岛，缺省对比全部在线民宿 |

  示例：`GET /api/price-map?islandId=1`

- 响应格式：统一 `{ code, msg, data }`，`data.points` 为散点数组，`data.stats` 为分位统计

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "island": { "id": 1, "name": "花鸟岛", "slug": "huaniao" },
    "points": [
      { "id": 2, "name": "花鸟·蓝白渔家小院", "islandName": "花鸟岛", "price": 528, "guests": 3, "pricePerPerson": 176, "rating": 4.8, "reviewCount": 68 }
    ],
    "stats": { "count": 7, "avgPerPerson": 178.5, "p25": 110, "p50": 134, "p75": 199, "avgRating": 4.56, "highRatingCount": 1 }
  }
}
```

- 计算口径：人均每晚 = `price / max_guests`，仅统计 `status='online'`、`review_count > 0`、未删除的民宿；分位数用线性插值
- 失败示例：`{ "code": 404, "msg": "海岛不存在", "data": null }`
- 修改时间：2026-12-14

### 后台管理员注册（2026-12-17 新增，公开）

- 接口路径：`/api/admin/register`
- HTTP 方法：`POST`
- 鉴权：无需 token；必须提供正确的管理员邀请码（`backend/.env` 的 `ADMIN_INVITE_CODE`，默认 `xia-admin-2026`）
- 请求参数（JSON body）：

  | 字段 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | username | string | 是 | 3~20 位字母、数字或下划线，全表唯一 |
  | password | string | 是 | 6~20 位，服务端 scrypt 加盐哈希后入库 |
  | confirmPassword | string | 是 | 必须与 password 一致 |
  | inviteCode | string | 是 | 管理员邀请码，错误返回 400 |

  请求示例：

  ```json
  { "username": "xia_admin2", "password": "abc123456", "confirmPassword": "abc123456", "inviteCode": "xia-admin-2026" }
  ```

- 响应格式：

  ```json
  { "code": 0, "msg": "管理员账号注册成功，请登录", "data": { "id": 13, "username": "xia_admin2" } }
  ```

  失败示例：邀请码错误 `HTTP 400 {"code":400,"msg":"管理员邀请码不正确","data":null}`；用户名重复 `HTTP 409 {"code":409,"msg":"该用户名已被占用","data":null}`

- 说明：注册成功即 `role=admin`、`status=1`，随后到 `/admin/login.html` 登录；后台守卫已放行 `/api/admin/register`
- 修改时间：2026-12-17

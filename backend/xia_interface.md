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
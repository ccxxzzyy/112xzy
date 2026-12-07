/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/common/config.js
 * 说明：屿宿 · 全局配置（接口前缀、本地存储键名、分页大小）
 */
(function (xiaGlobal) {
  'use strict';

  xiaGlobal.xiaConfig = {
    xiaApiBase: '/api',
    xiaTokenKey: 'xia_token',
    xiaUserKey: 'xia_user',
    xiaPageSize: 10
  };

  console.log('[xiaConfig] 全局配置已加载', xiaGlobal.xiaConfig);
})(window);

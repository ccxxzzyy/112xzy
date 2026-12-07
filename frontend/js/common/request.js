/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/common/request.js
 * 说明：统一请求层：自动拼接 /api、注入 Bearer token、解析 {code,msg,data}、
 *       401 清除登录态并跳转登录页、网络异常中文提示
 */
(function (xiaGlobal) {
  'use strict';

  var xiaCfg = xiaGlobal.xiaConfig || {
    xiaApiBase: '/api',
    xiaTokenKey: 'xia_token',
    xiaUserKey: 'xia_user',
    xiaPageSize: 10
  };

  var xiaTimeout = 15000;

  /** 是否为登录 / 注册页（避免 401 时反复跳转） */
  function xiaIsAuthPage() {
    var xiaPath = xiaGlobal.location.pathname;
    return /(^|\/)(login|register)\.html$/i.test(xiaPath);
  }

  /** 读取本地 token */
  function xiaReadToken() {
    try {
      return xiaGlobal.localStorage.getItem(xiaCfg.xiaTokenKey) || '';
    } catch (xiaErr) {
      return '';
    }
  }

  /** 清除登录态 */
  function xiaClearAuth() {
    try {
      xiaGlobal.localStorage.removeItem(xiaCfg.xiaTokenKey);
      xiaGlobal.localStorage.removeItem(xiaCfg.xiaUserKey);
    } catch (xiaErr) {
      console.error('[xiaRequest] 清除本地登录态失败', xiaErr);
    }
    if (xiaGlobal.xiaAuth && typeof xiaGlobal.xiaAuth.xiaClearSession === 'function') {
      xiaGlobal.xiaAuth.xiaClearSession();
    }
  }

  /** 构造请求地址：支持绝对路径与外部完整地址 */
  function xiaBuildUrl(xiaPath, xiaQuery) {
    var xiaBase = xiaCfg.xiaApiBase || '/api';
    var xiaUrl = xiaPath || '';

    if (!/^https?:\/\//i.test(xiaUrl)) {
      if (xiaBase.charAt(xiaBase.length - 1) === '/') {
        xiaBase = xiaBase.slice(0, -1);
      }
      if (xiaUrl.charAt(0) !== '/') {
        xiaUrl = '/' + xiaUrl;
      }
      xiaUrl = xiaBase + xiaUrl;
    }

    if (xiaQuery && typeof xiaQuery === 'object') {
      var xiaParams = new URLSearchParams();
      Object.keys(xiaQuery).forEach(function (xiaKey) {
        var xiaVal = xiaQuery[xiaKey];
        if (xiaVal === undefined || xiaVal === null || xiaVal === '') {
          return;
        }
        if (Array.isArray(xiaVal)) {
          xiaVal.forEach(function (xiaItem) {
            xiaParams.append(xiaKey, xiaItem);
          });
        } else {
          xiaParams.append(xiaKey, xiaVal);
        }
      });
      var xiaQs = xiaParams.toString();
      if (xiaQs) {
        xiaUrl += (xiaUrl.indexOf('?') === -1 ? '?' : '&') + xiaQs;
      }
    }

    return xiaUrl;
  }

  /** 生成带 code / status 的错误对象 */
  function xiaCreateError(xiaMsg, xiaCode, xiaStatus, xiaPayload) {
    var xiaErr = new Error(xiaMsg || '请求失败');
    xiaErr.code = xiaCode === undefined ? -1 : xiaCode;
    xiaErr.status = xiaStatus === undefined ? 0 : xiaStatus;
    xiaErr.xiaData = xiaPayload;
    return xiaErr;
  }

  /**
   * 统一请求
   * @param {string} xiaPath 接口路径（如 /homestays 或 homestays/1）
   * @param {object} xiaOptions { method, body, query, headers, needToken, timeout }
   * @returns {Promise<any>} 成功时返回接口的 data 字段
   */
  async function xiaRequest(xiaPath, xiaOptions) {
    var xiaOpts = xiaOptions || {};
    var xiaMethod = (xiaOpts.method || 'GET').toUpperCase();
    var xiaUrl = xiaBuildUrl(xiaPath, xiaOpts.query);
    var xiaHeaders = Object.assign({ Accept: 'application/json' }, xiaOpts.headers || {});
    var xiaBody = xiaOpts.body;
    var xiaNeedToken = xiaOpts.needToken !== false;

    if (xiaNeedToken) {
      var xiaToken = xiaReadToken();
      if (xiaToken) {
        xiaHeaders.Authorization = 'Bearer ' + xiaToken;
      }
    }

    if (xiaBody !== undefined && xiaBody !== null) {
      var xiaIsRaw = typeof FormData !== 'undefined' && xiaBody instanceof FormData;
      var xiaIsBlob = typeof Blob !== 'undefined' && xiaBody instanceof Blob;
      var xiaIsParams = typeof URLSearchParams !== 'undefined' && xiaBody instanceof URLSearchParams;
      if (!xiaIsRaw && !xiaIsBlob && !xiaIsParams) {
        xiaHeaders['Content-Type'] = xiaHeaders['Content-Type'] || 'application/json';
        xiaBody = xiaHeaders['Content-Type'].indexOf('application/json') !== -1
          ? JSON.stringify(xiaBody)
          : xiaBody;
      }
    }

    var xiaController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var xiaTimer = null;
    if (xiaController) {
      xiaTimer = setTimeout(function () {
        xiaController.abort();
      }, xiaOpts.timeout || xiaTimeout);
    }

    console.log('[xiaRequest] →', xiaMethod, xiaUrl, xiaBody === undefined ? '' : xiaBody);

    var xiaRes;
    try {
      xiaRes = await fetch(xiaUrl, {
        method: xiaMethod,
        headers: xiaHeaders,
        body: xiaBody,
        signal: xiaController ? xiaController.signal : undefined,
        credentials: 'same-origin'
      });
    } catch (xiaNetErr) {
      if (xiaTimer) clearTimeout(xiaTimer);
      if (xiaNetErr && xiaNetErr.name === 'AbortError') {
        console.error('[xiaRequest] 请求超时', xiaUrl);
        throw xiaCreateError('请求超时，请稍后重试', -2, 0);
      }
      console.error('[xiaRequest] 网络异常', xiaUrl, xiaNetErr);
      throw xiaCreateError('网络连接失败，请检查网络后重试', -3, 0);
    }
    if (xiaTimer) clearTimeout(xiaTimer);

    var xiaText = '';
    try {
      xiaText = await xiaRes.text();
    } catch (xiaReadErr) {
      console.error('[xiaRequest] 读取响应失败', xiaReadErr);
      throw xiaCreateError('读取服务器响应失败', -4, xiaRes.status);
    }

    var xiaPayload = null;
    if (xiaText) {
      try {
        xiaPayload = JSON.parse(xiaText);
      } catch (xiaParseErr) {
        console.error('[xiaRequest] 响应不是合法 JSON', xiaUrl, xiaText.slice(0, 200));
        throw xiaCreateError('服务器返回数据格式异常', -5, xiaRes.status);
      }
    }

    console.log('[xiaRequest] ←', xiaRes.status, xiaUrl, xiaPayload);

    /* HTTP 401：登录态失效 */
    if (xiaRes.status === 401) {
      xiaClearAuth();
      if (!xiaIsAuthPage()) {
        var xiaCurrent = xiaGlobal.location.pathname.split('/').pop() + xiaGlobal.location.search;
        xiaGlobal.location.replace('login.html?redirect=' + encodeURIComponent(xiaCurrent));
      }
      throw xiaCreateError(
        (xiaPayload && xiaPayload.msg) || '登录状态已失效，请重新登录',
        401,
        401,
        xiaPayload
      );
    }

    /* 非 2xx 且无业务码时的兜底 */
    if (!xiaPayload) {
      throw xiaCreateError('服务器响应异常（HTTP ' + xiaRes.status + '）', -6, xiaRes.status);
    }

    /* 业务码校验 */
    if (xiaPayload.code !== 0) {
      var xiaMsg = xiaPayload.msg || '请求失败，请稍后重试';
      console.error('[xiaRequest] 业务错误', xiaPayload.code, xiaMsg, xiaUrl);
      throw xiaCreateError(xiaMsg, xiaPayload.code, xiaRes.status, xiaPayload);
    }

    return xiaPayload.data;
  }

  function xiaGet(xiaPath, xiaQuery, xiaOptions) {
    return xiaRequest(xiaPath, Object.assign({}, xiaOptions || {}, {
      method: 'GET',
      query: xiaQuery
    }));
  }

  function xiaPost(xiaPath, xiaBody, xiaOptions) {
    return xiaRequest(xiaPath, Object.assign({}, xiaOptions || {}, {
      method: 'POST',
      body: xiaBody
    }));
  }

  function xiaPut(xiaPath, xiaBody, xiaOptions) {
    return xiaRequest(xiaPath, Object.assign({}, xiaOptions || {}, {
      method: 'PUT',
      body: xiaBody
    }));
  }

  function xiaPatch(xiaPath, xiaBody, xiaOptions) {
    return xiaRequest(xiaPath, Object.assign({}, xiaOptions || {}, {
      method: 'PATCH',
      body: xiaBody
    }));
  }

  function xiaDelete(xiaPath, xiaOptions) {
    return xiaRequest(xiaPath, Object.assign({}, xiaOptions || {}, {
      method: 'DELETE'
    }));
  }

  xiaGlobal.xiaRequest = xiaRequest;
  xiaGlobal.xiaGet = xiaGet;
  xiaGlobal.xiaPost = xiaPost;
  xiaGlobal.xiaPut = xiaPut;
  xiaGlobal.xiaPatch = xiaPatch;
  xiaGlobal.xiaDelete = xiaDelete;
})(window);

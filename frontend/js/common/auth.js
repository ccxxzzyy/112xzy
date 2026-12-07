/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/common/auth.js
 * 说明：登录态读写与页面守卫（token / user 存放于 localStorage）
 */
(function (xiaGlobal) {
  'use strict';

  var xiaCfg = xiaGlobal.xiaConfig || {
    xiaApiBase: '/api',
    xiaTokenKey: 'xia_token',
    xiaUserKey: 'xia_user',
    xiaPageSize: 10
  };

  var xiaAuth = {
    /** 保存登录态 */
    xiaSaveSession: function (xiaToken, xiaUser) {
      try {
        if (xiaToken) {
          xiaGlobal.localStorage.setItem(xiaCfg.xiaTokenKey, xiaToken);
        }
        if (xiaUser) {
          xiaGlobal.localStorage.setItem(xiaCfg.xiaUserKey, JSON.stringify(xiaUser));
        }
        console.log('[xiaAuth] 登录态已保存', xiaUser && xiaUser.username);
      } catch (xiaErr) {
        console.error('[xiaAuth] 保存登录态失败', xiaErr);
      }
    },

    /** 读取 token */
    xiaGetToken: function () {
      try {
        return xiaGlobal.localStorage.getItem(xiaCfg.xiaTokenKey) || '';
      } catch (xiaErr) {
        console.error('[xiaAuth] 读取 token 失败', xiaErr);
        return '';
      }
    },

    /** 读取用户信息 */
    xiaGetUser: function () {
      try {
        var xiaRaw = xiaGlobal.localStorage.getItem(xiaCfg.xiaUserKey);
        return xiaRaw ? JSON.parse(xiaRaw) : null;
      } catch (xiaErr) {
        console.error('[xiaAuth] 读取用户信息失败', xiaErr);
        return null;
      }
    },

    /** 清除登录态 */
    xiaClearSession: function () {
      try {
        xiaGlobal.localStorage.removeItem(xiaCfg.xiaTokenKey);
        xiaGlobal.localStorage.removeItem(xiaCfg.xiaUserKey);
        console.log('[xiaAuth] 登录态已清除');
      } catch (xiaErr) {
        console.error('[xiaAuth] 清除登录态失败', xiaErr);
      }
    },

    /** 是否已登录 */
    xiaIsLogin: function () {
      return !!this.xiaGetToken();
    },

    /** 是否为管理员 */
    xiaIsAdmin: function () {
      var xiaUser = this.xiaGetUser();
      return !!xiaUser && xiaUser.role === 'admin';
    },

    /**
     * 页面守卫：未登录时跳转登录页并携带回跳地址
     * @returns {boolean} 已登录返回 true
     */
    xiaRequireLogin: function (xiaRedirect) {
      if (this.xiaIsLogin()) {
        return true;
      }
      var xiaTarget = xiaRedirect;
      if (!xiaTarget) {
        xiaTarget = xiaGlobal.location.pathname.split('/').pop() + xiaGlobal.location.search;
      }
      console.warn('[xiaAuth] 未登录，跳转登录页', xiaTarget);
      xiaGlobal.location.replace('login.html?redirect=' + encodeURIComponent(xiaTarget));
      return false;
    },

    /** 退出登录 */
    xiaLogout: function (xiaHref) {
      this.xiaClearSession();
      xiaGlobal.location.replace(xiaHref || 'login.html');
    }
  };

  xiaGlobal.xiaAuth = xiaAuth;
})(window);

/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_profile.js
 * 说明：个人中心：账号信息与角色徽章、订单 / 收藏 / 行程点概览、
 *       收藏民宿展开列表、平台管理入口、退出登录
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;
  var xiaAuth = window.xiaAuth;

  var xiaFavKey = 'xia_favorites';
  var xiaTripKey = 'xia_trip_spots';

  var xiaFavIds = [];
  var xiaHomestayCache = null;
  var xiaFavLoaded = false;

  function xiaById(xiaId) {
    return xiaDoc.getElementById(xiaId);
  }

  var xiaEl = {
    avatar: xiaById('xiaProfileAvatar'),
    name: xiaById('xiaProfileName'),
    phone: xiaById('xiaProfilePhone'),
    role: xiaById('xiaProfileRole'),
    orderCount: xiaById('xiaProfileOrderCount'),
    favCount: xiaById('xiaProfileFavCount'),
    tripCount: xiaById('xiaProfileTripCount'),
    orderValue: xiaById('xiaProfileOrderValue'),
    favValue: xiaById('xiaProfileFavValue'),
    tripValue: xiaById('xiaProfileTripValue'),
    favStat: xiaById('xiaProfileFavStat'),
    favToggle: xiaById('xiaProfileFavToggle'),
    favArrow: xiaById('xiaProfileFavArrow'),
    favPanel: xiaById('xiaProfileFavPanel'),
    favList: xiaById('xiaProfileFavList'),
    favPanelCount: xiaById('xiaProfileFavPanelCount'),
    adminRole: xiaById('xiaProfileAdminRole'),
    logout: xiaById('xiaProfileLogout')
  };

  /* ========================================================================
     01. 本地存储读取
     ===================================================================== */
  function xiaReadFavIds() {
    try {
      var xiaRaw = window.localStorage.getItem(xiaFavKey);
      var xiaArr = xiaRaw ? JSON.parse(xiaRaw) : [];
      if (!Array.isArray(xiaArr)) {
        return [];
      }
      return xiaArr.map(function (xiaItem) {
        return String(xiaItem);
      });
    } catch (xiaErr) {
      console.error('[xiaProfile] 收藏读取失败：', xiaErr);
      return [];
    }
  }

  function xiaWriteFavIds(xiaArr) {
    try {
      window.localStorage.setItem(xiaFavKey, JSON.stringify(xiaArr));
    } catch (xiaErr) {
      console.error('[xiaProfile] 收藏写入失败：', xiaErr);
      xiaUI.xiaToast('浏览器存储不可用，收藏未保存');
    }
  }

  function xiaReadTripCount() {
    try {
      var xiaRaw = window.localStorage.getItem(xiaTripKey);
      var xiaArr = xiaRaw ? JSON.parse(xiaRaw) : [];
      return Array.isArray(xiaArr) ? xiaArr.length : 0;
    } catch (xiaErr) {
      console.error('[xiaProfile] 行程点读取失败：', xiaErr);
      return 0;
    }
  }

  /* ========================================================================
     02. 账号信息
     ===================================================================== */
  function xiaRenderUser(xiaUser) {
    if (!xiaUser) {
      return;
    }
    var xiaIsAdmin = xiaUser.role === 'admin';

    if (xiaEl.avatar) {
      xiaEl.avatar.src = xiaUser.avatar || './images/ui/ui-avatar.svg';
      xiaEl.avatar.alt = xiaUser.username + ' 的头像';
    }
    if (xiaEl.name) {
      xiaEl.name.textContent = xiaUser.username || '屿宿用户';
    }
    if (xiaEl.phone) {
      xiaEl.phone.textContent = xiaUser.phone || '暂未绑定手机号';
    }
    if (xiaEl.role) {
      xiaEl.role.className = 'xia-profile-role' + (xiaIsAdmin ? ' xia-profile-role--admin' : '');
      xiaEl.role.innerHTML = '<i class="xia-icon xia-icon-shield"></i>' +
        (xiaIsAdmin ? '管理员' : '普通用户');
    }
    if (xiaEl.adminRole) {
      xiaEl.adminRole.textContent = xiaIsAdmin ? '管理员' : '普通用户';
    }
  }

  function xiaLoadUser() {
    var xiaUser = xiaAuth ? xiaAuth.xiaGetUser() : null;
    if (xiaUser) {
      console.log('[xiaProfile] 本地用户信息：', xiaUser);
      xiaRenderUser(xiaUser);
      return;
    }
    xiaGet('/auth/me').then(function (xiaData) {
      console.log('[xiaProfile] 当前用户信息：', xiaData);
      if (xiaAuth && xiaAuth.xiaSaveSession) {
        xiaAuth.xiaSaveSession(xiaAuth.xiaGetToken ? xiaAuth.xiaGetToken() : '', xiaData);
      }
      xiaRenderUser(xiaData);
    }).catch(function (xiaErr) {
      console.error('[xiaProfile] 用户信息加载失败：', xiaErr);
      if (xiaEl.name) {
        xiaEl.name.textContent = '加载失败';
      }
      if (xiaEl.phone) {
        xiaEl.phone.textContent = '请稍后刷新重试';
      }
    });
  }

  /* ========================================================================
     03. 概览数据
     ===================================================================== */
  function xiaLoadOrderCount() {
    xiaGet('/bookings').then(function (xiaData) {
      var xiaTotal = xiaData && Array.isArray(xiaData.list) ? xiaData.list.length : 0;
      console.log('[xiaProfile] 订单数量：', xiaTotal);
      if (xiaEl.orderCount) {
        xiaEl.orderCount.textContent = String(xiaTotal);
      }
      if (xiaEl.orderValue) {
        xiaEl.orderValue.textContent = xiaTotal + ' 单';
      }
    }).catch(function (xiaErr) {
      console.error('[xiaProfile] 订单概览加载失败：', xiaErr);
      if (xiaEl.orderValue) {
        xiaEl.orderValue.textContent = '--';
      }
    });
  }

  function xiaSyncLocalCounts() {
    xiaFavIds = xiaReadFavIds();
    var xiaTripTotal = xiaReadTripCount();

    if (xiaEl.favCount) {
      xiaEl.favCount.textContent = String(xiaFavIds.length);
    }
    if (xiaEl.favValue) {
      xiaEl.favValue.textContent = xiaFavIds.length + ' 家';
    }
    if (xiaEl.favPanelCount) {
      xiaEl.favPanelCount.textContent = xiaFavIds.length + ' 家';
    }
    if (xiaEl.tripCount) {
      xiaEl.tripCount.textContent = String(xiaTripTotal);
    }
    if (xiaEl.tripValue) {
      xiaEl.tripValue.textContent = xiaTripTotal + ' 个点';
    }
  }

  /* ========================================================================
     04. 收藏列表
     ===================================================================== */
  function xiaRenderFavList() {
    if (!xiaEl.favList) {
      return;
    }
    if (!xiaFavIds.length) {
      xiaEl.favList.innerHTML = '<p class="xia-fav-empty">还没有收藏民宿，去详情页点一下右上角的心形按钮吧。</p>';
      return;
    }
    if (!xiaHomestayCache) {
      xiaEl.favList.innerHTML = '<p class="xia-fav-empty">正在读取收藏…</p>';
      return;
    }

    var xiaMap = {};
    xiaHomestayCache.forEach(function (xiaItem) {
      xiaMap[String(xiaItem.id)] = xiaItem;
    });

    var xiaHtml = xiaFavIds.map(function (xiaId) {
      var xiaItem = xiaMap[xiaId];
      if (!xiaItem) {
        return '';
      }
      return '<div class="xia-fav-item" data-xia-fav-id="' + xiaUI.xiaEscapeHtml(xiaId) + '">' +
        '<div class="xia-fav-cover">' +
          '<img src="' + xiaUI.xiaEscapeHtml(xiaItem.cover || './images/ui/ui-placeholder.svg') + '" ' +
            'alt="' + xiaUI.xiaEscapeHtml(xiaItem.name) + '" loading="lazy">' +
        '</div>' +
        '<div class="xia-fav-body">' +
          '<span class="xia-fav-name">' + xiaUI.xiaEscapeHtml(xiaItem.name) + '</span>' +
          '<span class="xia-fav-meta">' + xiaUI.xiaEscapeHtml(xiaItem.islandName || '海岛') +
            ' · ¥' + xiaUI.xiaEscapeHtml(String(xiaItem.price)) + ' 起 / 晚</span>' +
        '</div>' +
        '<button class="xia-fav-remove" type="button" data-xia-fav-remove="' + xiaUI.xiaEscapeHtml(xiaId) + '" ' +
          'aria-label="取消收藏 ' + xiaUI.xiaEscapeHtml(xiaItem.name) + '">' +
          '<i class="xia-icon xia-icon-close"></i></button>' +
        '</div>';
    }).join('');

    xiaEl.favList.innerHTML = xiaHtml || '<p class="xia-fav-empty">收藏的民宿已下架，试试重新挑选一间。</p>';
  }

  function xiaLoadFavorites(xiaForce) {
    if (xiaFavLoaded && !xiaForce) {
      xiaRenderFavList();
      return;
    }
    xiaEl.favList.innerHTML = '<p class="xia-fav-empty">正在读取收藏…</p>';
    xiaGet('/homestays', { pageSize: 50 }).then(function (xiaData) {
      console.log('[xiaProfile] 收藏民宿候选列表：', xiaData);
      xiaHomestayCache = xiaData && Array.isArray(xiaData.list) ? xiaData.list : [];
      xiaFavLoaded = true;
      xiaRenderFavList();
    }).catch(function (xiaErr) {
      console.error('[xiaProfile] 收藏民宿加载失败：', xiaErr);
      xiaEl.favList.innerHTML = '<p class="xia-fav-empty">收藏加载失败，请稍后重试。</p>';
    });
  }

  function xiaToggleFavPanel(xiaOpen) {
    if (!xiaEl.favPanel || !xiaEl.favToggle) {
      return;
    }
    var xiaShouldOpen = typeof xiaOpen === 'boolean'
      ? xiaOpen
      : xiaEl.favPanel.classList.contains('xia-hidden');

    xiaEl.favPanel.classList.toggle('xia-hidden', !xiaShouldOpen);
    xiaEl.favToggle.setAttribute('aria-expanded', xiaShouldOpen ? 'true' : 'false');
    if (xiaEl.favArrow) {
      xiaEl.favArrow.style.transform = xiaShouldOpen ? 'rotate(90deg)' : '';
    }
    if (xiaShouldOpen) {
      xiaLoadFavorites(false);
    }
  }

  if (xiaEl.favToggle) {
    xiaEl.favToggle.addEventListener('click', function () {
      xiaToggleFavPanel();
    });
  }

  if (xiaEl.favStat) {
    xiaEl.favStat.addEventListener('click', function () {
      xiaToggleFavPanel(true);
    });
  }

  if (xiaEl.favList) {
    xiaEl.favList.addEventListener('click', function (xiaEvent) {
      var xiaRemoveBtn = xiaEvent.target.closest('[data-xia-fav-remove]');
      if (xiaRemoveBtn) {
        var xiaRemoveId = xiaRemoveBtn.getAttribute('data-xia-fav-remove');
        xiaFavIds = xiaFavIds.filter(function (xiaId) {
          return xiaId !== xiaRemoveId;
        });
        xiaWriteFavIds(xiaFavIds);
        xiaSyncLocalCounts();
        xiaRenderFavList();
        xiaUI.xiaToast('已取消收藏');
        console.log('[xiaProfile] 取消收藏后列表：', xiaFavIds);
        return;
      }
      var xiaRow = xiaEvent.target.closest('[data-xia-fav-id]');
      if (xiaRow) {
        window.location.href = './detail.html?id=' + xiaRow.getAttribute('data-xia-fav-id');
      }
    });
  }

  /* ========================================================================
     05. 退出登录
     ===================================================================== */
  if (xiaEl.logout) {
    xiaEl.logout.addEventListener('click', function () {
      xiaUI.xiaConfirm('退出后需重新登录才能查看订单与收藏，确定退出吗？', '退出登录').then(function (xiaOk) {
        if (!xiaOk) {
          return;
        }
        if (xiaAuth && xiaAuth.xiaClearSession) {
          xiaAuth.xiaClearSession();
        }
        xiaUI.xiaToast('已退出登录');
        setTimeout(function () {
          window.location.replace('./index.html');
        }, 420);
      });
    });
  }

  /* ========================================================================
     06. 初始化
     ===================================================================== */
  xiaLoadUser();
  xiaSyncLocalCounts();
  xiaLoadOrderCount();
})();

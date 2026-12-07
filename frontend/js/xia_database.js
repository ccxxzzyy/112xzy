/*
姓名：夏志远 | 学号：24001010112 |
时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
*/

(function () {
  'use strict';

  var xiaForm = document.getElementById('xiaDbForm');
  var xiaUsernameInput = document.getElementById('xiaUsername');
  var xiaPasswordInput = document.getElementById('xiaPassword');
  var xiaSubmitBtn = document.getElementById('xiaSubmitBtn');
  var xiaStatusEl = document.getElementById('xiaStatus');
  var xiaStatusIcon = xiaStatusEl.querySelector('.xia-status-icon');
  var xiaStatusText = document.getElementById('xiaStatusText');
  var xiaResultEl = document.getElementById('xiaResult');
  var xiaResultVersion = document.getElementById('xiaResultVersion');
  var xiaResultHost = document.getElementById('xiaResultHost');
  var xiaResultPort = document.getElementById('xiaResultPort');
  var xiaResultDatabase = document.getElementById('xiaResultDatabase');
  var xiaResultExists = document.getElementById('xiaResultExists');

  function xiaSetStatus(xiaType, xiaText) {
    xiaStatusEl.className = 'xia-status xia-status--' + xiaType;
    xiaStatusText.textContent = xiaText;
    if (xiaType === 'success') {
      xiaStatusIcon.textContent = '✓';
    } else if (xiaType === 'error') {
      xiaStatusIcon.textContent = '✕';
    } else if (xiaType === 'loading') {
      xiaStatusIcon.textContent = '◌';
    } else {
      xiaStatusIcon.textContent = '●';
    }
  }

  function xiaSetLoading(xiaLoading) {
    xiaSubmitBtn.disabled = xiaLoading;
    xiaSubmitBtn.textContent = xiaLoading ? '连接中…' : '测试连接';
  }

  function xiaRenderResult(xiaData) {
    xiaResultVersion.textContent = xiaData.version || '—';
    xiaResultHost.textContent = xiaData.host || '—';
    xiaResultPort.textContent = xiaData.port || '—';
    xiaResultDatabase.textContent = xiaData.database || '—';

    if (xiaData.databaseExists) {
      xiaResultExists.textContent = '已创建';
      xiaResultExists.className = 'xia-text-success';
    } else {
      xiaResultExists.textContent = '尚未创建';
      xiaResultExists.className = 'xia-text-error';
    }

    xiaResultEl.hidden = false;
  }

  xiaForm.addEventListener('submit', function (xiaEvent) {
    xiaEvent.preventDefault();

    var xiaUsername = xiaUsernameInput.value.trim();
    var xiaPassword = xiaPasswordInput.value;

    xiaResultEl.hidden = true;

    if (!xiaUsername || !xiaPassword) {
      xiaSetStatus('error', '请输入数据库用户名和密码');
      console.error('[xia] 数据库连接测试：用户名或密码为空');
      return;
    }

    xiaSetLoading(true);
    xiaSetStatus('loading', '正在连接 MySQL 数据库…');

    fetch('/api/xiaDatabaseTest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: xiaUsername, password: xiaPassword })
    })
      .then(function (xiaRes) {
        return xiaRes.json();
      })
      .then(function (xiaData) {
        if (xiaData && xiaData.code === 0) {
          console.log('[xia] 数据库连接成功：', xiaData);
          xiaSetStatus('success', xiaData.msg);
          xiaRenderResult(xiaData.data);
        } else {
          console.error('[xia] 数据库连接失败：', xiaData);
          xiaSetStatus('error', (xiaData && xiaData.msg) || '数据库连接失败');
        }
      })
      .catch(function (xiaErr) {
        console.error('[xia] 数据库连接请求异常：', xiaErr);
        xiaSetStatus('error', '请求失败，请确认后端服务已启动');
      })
      .finally(function () {
        xiaSetLoading(false);
      });
  });
})();
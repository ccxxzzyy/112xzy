/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_about.js
 * 说明：关于页：常见问题折叠面板展开 / 收起
 */
(function () {
  'use strict';

  var xiaHeads = document.querySelectorAll('.xia-collapse-head');

  Array.prototype.forEach.call(xiaHeads, function (xiaHead) {
    xiaHead.addEventListener('click', function () {
      var xiaPanel = xiaHead.parentNode;
      var xiaOpen = xiaPanel.classList.toggle('xia-collapse--open');
      xiaHead.setAttribute('aria-expanded', xiaOpen ? 'true' : 'false');
    });
  });
})();

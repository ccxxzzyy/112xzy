/*
姓名：夏志远 | 学号：24001010112 |
时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
*/

(function () {
  'use strict';

  /* ---------------- Canvas 背景粒子动画 ---------------- */
  var xiaCanvas = document.getElementById('xiaCanvas');
  var xiaCtx = xiaCanvas.getContext('2d');
  var xiaParticles = [];
  var xiaMouse = { x: null, y: null, radius: 150 };
  var xiaWidth = 0;
  var xiaHeight = 0;
  var xiaRafId = null;
  var xiaReduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function xiaRandom(min, max) {
    return Math.random() * (max - min) + min;
  }

  function xiaInitParticles() {
    var xiaCount = Math.floor((xiaWidth * xiaHeight) / 16000);
    xiaCount = Math.max(50, Math.min(xiaCount, 130));
    xiaParticles = [];
    for (var xiaI = 0; xiaI < xiaCount; xiaI++) {
      xiaParticles.push({
        xiaX: xiaRandom(0, xiaWidth),
        xiaY: xiaRandom(0, xiaHeight),
        xiaVx: xiaRandom(-0.32, 0.32),
        xiaVy: xiaRandom(-0.32, 0.32),
        xiaR: xiaRandom(0.8, 2.1)
      });
    }
  }

  function xiaResize() {
    var xiaDpr = Math.min(window.devicePixelRatio || 1, 2);
    xiaWidth = window.innerWidth;
    xiaHeight = window.innerHeight;
    xiaCanvas.width = xiaWidth * xiaDpr;
    xiaCanvas.height = xiaHeight * xiaDpr;
    xiaCanvas.style.width = xiaWidth + 'px';
    xiaCanvas.style.height = xiaHeight + 'px';
    xiaCtx.setTransform(xiaDpr, 0, 0, xiaDpr, 0, 0);
    xiaInitParticles();
    if (xiaReduceMotion) {
      xiaDrawFrame();
    }
  }

  function xiaUpdateParticle(xiaP) {
    xiaP.xiaX += xiaP.xiaVx;
    xiaP.xiaY += xiaP.xiaVy;

    // 边界反弹
    if (xiaP.xiaX < 0 || xiaP.xiaX > xiaWidth) {
      xiaP.xiaVx *= -1;
      xiaP.xiaX = Math.max(0, Math.min(xiaP.xiaX, xiaWidth));
    }
    if (xiaP.xiaY < 0 || xiaP.xiaY > xiaHeight) {
      xiaP.xiaVy *= -1;
      xiaP.xiaY = Math.max(0, Math.min(xiaP.xiaY, xiaHeight));
    }

    // 鼠标轻微排斥
    if (xiaMouse.x !== null) {
      var xiaDx = xiaP.xiaX - xiaMouse.x;
      var xiaDy = xiaP.xiaY - xiaMouse.y;
      var xiaDist = Math.sqrt(xiaDx * xiaDx + xiaDy * xiaDy);
      if (xiaDist < xiaMouse.radius && xiaDist > 0.01) {
        var xiaForce = (xiaMouse.radius - xiaDist) / xiaMouse.radius;
        xiaP.xiaX += (xiaDx / xiaDist) * xiaForce * 1.4;
        xiaP.xiaY += (xiaDy / xiaDist) * xiaForce * 1.4;
      }
    }
  }

  function xiaDrawFrame() {
    xiaCtx.clearRect(0, 0, xiaWidth, xiaHeight);

    var xiaLinkDist = 118;
    var xiaI;
    var xiaJ;

    // 粒子之间的连线
    for (xiaI = 0; xiaI < xiaParticles.length; xiaI++) {
      for (xiaJ = xiaI + 1; xiaJ < xiaParticles.length; xiaJ++) {
        var xiaA = xiaParticles[xiaI];
        var xiaB = xiaParticles[xiaJ];
        var xiaDx = xiaA.xiaX - xiaB.xiaX;
        var xiaDy = xiaA.xiaY - xiaB.xiaY;
        var xiaDist = Math.sqrt(xiaDx * xiaDx + xiaDy * xiaDy);
        if (xiaDist < xiaLinkDist) {
          xiaCtx.beginPath();
          xiaCtx.strokeStyle = 'rgba(125, 211, 252, ' + (1 - xiaDist / xiaLinkDist) * 0.22 + ')';
          xiaCtx.lineWidth = 1;
          xiaCtx.moveTo(xiaA.xiaX, xiaA.xiaY);
          xiaCtx.lineTo(xiaB.xiaX, xiaB.xiaY);
          xiaCtx.stroke();
        }
      }
    }

    // 粒子本体
    for (xiaI = 0; xiaI < xiaParticles.length; xiaI++) {
      var xiaP = xiaParticles[xiaI];
      xiaCtx.beginPath();
      xiaCtx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      xiaCtx.arc(xiaP.xiaX, xiaP.xiaY, xiaP.xiaR, 0, Math.PI * 2);
      xiaCtx.fill();
    }
  }

  function xiaLoop() {
    for (var xiaI = 0; xiaI < xiaParticles.length; xiaI++) {
      xiaUpdateParticle(xiaParticles[xiaI]);
    }
    xiaDrawFrame();
    xiaRafId = window.requestAnimationFrame(xiaLoop);
  }

  function xiaStartCanvas() {
    xiaResize();
    if (!xiaReduceMotion) {
      if (xiaRafId) {
        window.cancelAnimationFrame(xiaRafId);
      }
      xiaLoop();
    }
  }

  window.addEventListener('resize', xiaStartCanvas);

  window.addEventListener('mousemove', function (xiaEvent) {
    xiaMouse.x = xiaEvent.clientX;
    xiaMouse.y = xiaEvent.clientY;
  });

  window.addEventListener('mouseleave', function () {
    xiaMouse.x = null;
    xiaMouse.y = null;
  });

  xiaStartCanvas();

  /* ---------------- 页面数量统计 ---------------- */
  var xiaPageCount = document.getElementById('xiaPageCount');
  var xiaNavGrid = document.getElementById('xiaNavGrid');
  if (xiaPageCount && xiaNavGrid) {
    var xiaTotal = xiaNavGrid.querySelectorAll('a.xia-nav-card').length;
    xiaPageCount.textContent = '共 ' + xiaTotal + ' 个页面';
  }

  /* ---------------- 后端健康检查（结果输出到控制台） ---------------- */
  fetch('/api/xiaHealth')
    .then(function (xiaRes) {
      return xiaRes.json();
    })
    .then(function (xiaData) {
      console.log('[xia] 后端健康检查返回：', xiaData);
    })
    .catch(function (xiaErr) {
      console.error('[xia] 后端健康检查失败：', xiaErr);
    });
})();
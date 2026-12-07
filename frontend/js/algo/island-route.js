/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/algo/island-route.js
 * 说明：AI 行程页路线图工具：Haversine 距离、经纬度归一化为画布坐标、
 *       折线路径字符串、SVG 路径描绘动画（requestAnimationFrame + prefers-reduced-motion 降级）。
 *       仅依赖原生 DOM / Math，可在浏览器直接使用，也可在 Node 中 require 测试纯函数。
 */
(function (xiaRoot) {
  'use strict';

  var XIA_EARTH_RADIUS_KM = 6371;

  function xiaToNumber(xiaValue) {
    var xiaNum = Number(xiaValue);
    return isFinite(xiaNum) ? xiaNum : null;
  }

  function xiaRound(xiaValue) {
    return Math.round(Number(xiaValue) * 100) / 100;
  }

  /**
   * Haversine 球面距离（公里）
   * @param {number} xiaLat1 起点纬度
   * @param {number} xiaLng1 起点经度
   * @param {number} xiaLat2 终点纬度
   * @param {number} xiaLng2 终点经度
   * @returns {number} 距离（公里）
   */
  function xiaHaversine(xiaLat1, xiaLng1, xiaLat2, xiaLng2) {
    var xiaToRad = function (xiaDeg) {
      return (Number(xiaDeg) * Math.PI) / 180;
    };
    var xiaLatA = xiaToRad(xiaLat1);
    var xiaLatB = xiaToRad(xiaLat2);
    var xiaDeltaLat = xiaToRad(xiaLat2 - xiaLat1);
    var xiaDeltaLng = xiaToRad(xiaLng2 - xiaLng1);
    var xiaA =
      Math.sin(xiaDeltaLat / 2) * Math.sin(xiaDeltaLat / 2) +
      Math.cos(xiaLatA) * Math.cos(xiaLatB) *
        Math.sin(xiaDeltaLng / 2) * Math.sin(xiaDeltaLng / 2);
    var xiaC = 2 * Math.atan2(Math.sqrt(xiaA), Math.sqrt(1 - xiaA));
    return xiaRound(XIA_EARTH_RADIUS_KM * xiaC);
  }

  /**
   * 经纬度归一化到画布坐标（经度 → x，纬度 → y 并上下翻转）
   * @param {Array<object>} xiaPoints 游玩点数组（含 latitude / longitude）
   * @param {number} xiaWidth 画布宽（默认 300）
   * @param {number} xiaHeight 画布高（默认 120）
   * @param {number} xiaPadding 四周留白（默认 22）
   * @returns {Array<object>} 归一化后的点：{ x, y, index, label, latitude, longitude }
   */
  function xiaNormalizePoints(xiaPoints, xiaWidth, xiaHeight, xiaPadding) {
    var xiaList = Array.isArray(xiaPoints) ? xiaPoints : [];
    var xiaW = Number(xiaWidth) > 0 ? Number(xiaWidth) : 300;
    var xiaH = Number(xiaHeight) > 0 ? Number(xiaHeight) : 120;
    var xiaPad = Number(xiaPadding) >= 0 ? Number(xiaPadding) : 22;

    var xiaValid = [];
    xiaList.forEach(function (xiaPoint) {
      if (!xiaPoint) {
        return;
      }
      var xiaLat = xiaToNumber(
        xiaPoint.latitude !== undefined ? xiaPoint.latitude : xiaPoint.lat
      );
      var xiaLng = xiaToNumber(
        xiaPoint.longitude !== undefined ? xiaPoint.longitude : xiaPoint.lng
      );
      if (xiaLat === null || xiaLng === null) {
        return;
      }
      xiaValid.push({
        latitude: xiaLat,
        longitude: xiaLng,
        name: String(xiaPoint.name || ''),
        source: xiaPoint
      });
    });

    if (xiaValid.length === 0) {
      return [];
    }

    var xiaMinLat = xiaValid[0].latitude;
    var xiaMaxLat = xiaValid[0].latitude;
    var xiaMinLng = xiaValid[0].longitude;
    var xiaMaxLng = xiaValid[0].longitude;
    xiaValid.forEach(function (xiaPoint) {
      xiaMinLat = Math.min(xiaMinLat, xiaPoint.latitude);
      xiaMaxLat = Math.max(xiaMaxLat, xiaPoint.latitude);
      xiaMinLng = Math.min(xiaMinLng, xiaPoint.longitude);
      xiaMaxLng = Math.max(xiaMaxLng, xiaPoint.longitude);
    });

    var xiaSpanLat = xiaMaxLat - xiaMinLat;
    var xiaSpanLng = xiaMaxLng - xiaMinLng;
    var xiaInnerW = Math.max(1, xiaW - xiaPad * 2);
    var xiaInnerH = Math.max(1, xiaH - xiaPad * 2);

    return xiaValid.map(function (xiaPoint, xiaIndex) {
      var xiaRatioX = xiaSpanLng < 1e-9 ? 0.5 : (xiaPoint.longitude - xiaMinLng) / xiaSpanLng;
      var xiaRatioY = xiaSpanLat < 1e-9 ? 0.5 : (xiaPoint.latitude - xiaMinLat) / xiaSpanLat;
      return {
        x: xiaRound(xiaPad + xiaRatioX * xiaInnerW),
        y: xiaRound(xiaPad + (1 - xiaRatioY) * xiaInnerH),
        index: xiaIndex,
        label: xiaIndex + 1,
        latitude: xiaPoint.latitude,
        longitude: xiaPoint.longitude,
        name: xiaPoint.name,
        source: xiaPoint.source
      };
    });
  }

  /**
   * 归一化点集 → SVG 折线路径字符串（M / L 指令）
   * @param {Array<object>} xiaPoints 归一化后的点（{x,y}）
   * @returns {string} path 的 d 属性值
   */
  function xiaBuildPolyline(xiaPoints) {
    var xiaList = Array.isArray(xiaPoints) ? xiaPoints : [];
    if (xiaList.length === 0) {
      return '';
    }
    var xiaD = 'M ' + xiaRound(xiaList[0].x) + ' ' + xiaRound(xiaList[0].y);
    for (var xiaI = 1; xiaI < xiaList.length; xiaI += 1) {
      xiaD += ' L ' + xiaRound(xiaList[xiaI].x) + ' ' + xiaRound(xiaList[xiaI].y);
    }
    return xiaD;
  }

  /** 判断是否偏好减弱动效 */
  function xiaReduceMotion() {
    return !!(
      typeof xiaRoot !== 'undefined' &&
      xiaRoot.matchMedia &&
      xiaRoot.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  /**
   * SVG 路径描绘动画：stroke-dasharray / stroke-dashoffset 从全长渐变到 0
   * @param {SVGPathElement} xiaPathEl 路径元素
   * @param {object} [xiaOptions] { duration: 毫秒, delay: 毫秒 }
   * @returns {Promise<boolean>} 动画结束（或直接显示）后 resolve
   */
  function xiaAnimatePath(xiaPathEl, xiaOptions) {
    var xiaOpts = xiaOptions || {};
    var xiaDuration = Number(xiaOpts.duration) > 0 ? Number(xiaOpts.duration) : 1300;
    var xiaDelay = Number(xiaOpts.delay) > 0 ? Number(xiaOpts.delay) : 0;

    if (!xiaPathEl || typeof xiaPathEl.getTotalLength !== 'function') {
      return Promise.resolve(false);
    }

    var xiaLength = 0;
    try {
      xiaLength = xiaPathEl.getTotalLength();
    } catch (xiaErr) {
      xiaLength = 0;
    }
    if (!isFinite(xiaLength) || xiaLength <= 0) {
      xiaPathEl.style.strokeDasharray = 'none';
      xiaPathEl.style.strokeDashoffset = '0';
      return Promise.resolve(true);
    }

    xiaPathEl.style.strokeDasharray = xiaLength + ' ' + xiaLength;
    if (xiaReduceMotion()) {
      xiaPathEl.style.strokeDashoffset = '0';
      return Promise.resolve(true);
    }

    xiaPathEl.style.strokeDashoffset = String(xiaLength);

    return new Promise(function (xiaResolve) {
      window.setTimeout(function () {
        var xiaStart = 0;
        var xiaStep = function (xiaNow) {
          if (!xiaStart) {
            xiaStart = xiaNow;
          }
          var xiaProgress = Math.min(1, (xiaNow - xiaStart) / xiaDuration);
          /* easeOutCubic：先快后慢，模拟手绘收笔 */
          var xiaEase = 1 - Math.pow(1 - xiaProgress, 3);
          xiaPathEl.style.strokeDashoffset = String(xiaLength * (1 - xiaEase));
          if (xiaProgress < 1) {
            window.requestAnimationFrame(xiaStep);
          } else {
            xiaPathEl.style.strokeDasharray = 'none';
            xiaPathEl.style.strokeDashoffset = '0';
            xiaResolve(true);
          }
        };
        window.requestAnimationFrame(xiaStep);
      }, xiaDelay);
    });
  }

  var xiaIslandRoute = {
    xiaHaversine: xiaHaversine,
    xiaNormalizePoints: xiaNormalizePoints,
    xiaBuildPolyline: xiaBuildPolyline,
    xiaAnimatePath: xiaAnimatePath
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = xiaIslandRoute;
  }
  if (xiaRoot && typeof xiaRoot === 'object') {
    xiaRoot.xiaIslandRoute = xiaIslandRoute;
  }
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);

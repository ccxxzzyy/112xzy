/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/common/sort.js
 * 说明：排序纯函数：贝叶斯平均评分 + 民宿列表排序（bayes / price-asc / price-desc / rating）
 *       可在浏览器直接使用，也可在 Node 中 require 后单元测试
 */
(function (xiaRoot) {
  'use strict';

  var xiaSort = {
    /**
     * 贝叶斯平均：(rating * count + priorMean * priorCount) / (count + priorCount)
     * 评价数少的民宿会被拉回先验均值，避免评分虚高
     */
    xiaBayesAverage: function (xiaRating, xiaReviewCount, xiaPriorMean, xiaPriorCount) {
      var xiaR = Number(xiaRating);
      var xiaC = Number(xiaReviewCount);
      var xiaM = xiaPriorMean === undefined ? 4.3 : Number(xiaPriorMean);
      var xiaP = xiaPriorCount === undefined ? 10 : Number(xiaPriorCount);

      if (!isFinite(xiaR) || xiaR < 0) {
        xiaR = 0;
      }
      if (!isFinite(xiaC) || xiaC < 0) {
        xiaC = 0;
      }
      if (!isFinite(xiaM)) {
        xiaM = 4.3;
      }
      if (!isFinite(xiaP) || xiaP < 0) {
        xiaP = 10;
      }
      if (xiaC + xiaP <= 0) {
        return 0;
      }
      return (xiaR * xiaC + xiaM * xiaP) / (xiaC + xiaP);
    },

    /**
     * 民宿列表排序（不修改原数组）
     * @param {Array} xiaList 民宿列表
     * @param {string} xiaMode bayes | price-asc | price-desc | rating
     * @returns {Array}
     */
    xiaSortHomestays: function (xiaList, xiaMode) {
      var xiaArr = Array.isArray(xiaList) ? xiaList.slice() : [];
      var xiaKind = xiaMode || 'bayes';

      var xiaPrice = function (xiaItem) {
        var xiaVal = Number(xiaItem && xiaItem.price);
        return isFinite(xiaVal) ? xiaVal : 0;
      };
      var xiaRating = function (xiaItem) {
        var xiaVal = Number(xiaItem && xiaItem.rating);
        return isFinite(xiaVal) ? xiaVal : 0;
      };
      var xiaCount = function (xiaItem) {
        if (!xiaItem) {
          return 0;
        }
        var xiaRaw = xiaItem.reviewCount;
        if (xiaRaw === undefined) {
          xiaRaw = xiaItem.rating_count;
        }
        if (xiaRaw === undefined) {
          xiaRaw = xiaItem.ratingCount;
        }
        var xiaVal = Number(xiaRaw);
        return isFinite(xiaVal) ? xiaVal : 0;
      };

      if (xiaKind === 'price-asc') {
        xiaArr.sort(function (xiaA, xiaB) {
          return xiaPrice(xiaA) - xiaPrice(xiaB);
        });
      } else if (xiaKind === 'price-desc') {
        xiaArr.sort(function (xiaA, xiaB) {
          return xiaPrice(xiaB) - xiaPrice(xiaA);
        });
      } else if (xiaKind === 'rating') {
        xiaArr.sort(function (xiaA, xiaB) {
          return xiaRating(xiaB) - xiaRating(xiaA) || xiaCount(xiaB) - xiaCount(xiaA);
        });
      } else {
        /* 默认：贝叶斯平均降序，同分再比较评价数 */
        xiaArr.sort(function (xiaA, xiaB) {
          var xiaScoreA = xiaSort.xiaBayesAverage(xiaRating(xiaA), xiaCount(xiaA));
          var xiaScoreB = xiaSort.xiaBayesAverage(xiaRating(xiaB), xiaCount(xiaB));
          return xiaScoreB - xiaScoreA || xiaCount(xiaB) - xiaCount(xiaA);
        });
      }

      return xiaArr;
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = xiaSort;
  }
  if (xiaRoot && typeof xiaRoot === 'object') {
    xiaRoot.xiaSort = xiaSort;
  }
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);

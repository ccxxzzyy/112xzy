/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/admin/xia_admin_dashboard.js
 * 说明：后台仪表盘：概览指标卡渲染、三个 ECharts 图表（趋势 / 海岛占比 / 价格区间）
 */
(function (xiaGlobal) {
  'use strict';

  var xiaDoc = xiaGlobal.document;
  var xiaCharts = {};

  /** 写入文本 */
  function xiaSetText(xiaId, xiaText) {
    var xiaEl = xiaDoc.getElementById(xiaId);
    if (xiaEl) {
      xiaEl.textContent = xiaText;
    }
  }

  /** 初始化图表实例 */
  function xiaGetChart(xiaId) {
    var xiaEl = xiaDoc.getElementById(xiaId);
    if (!xiaEl || !xiaGlobal.echarts) {
      return null;
    }
    if (!xiaCharts[xiaId]) {
      xiaCharts[xiaId] = xiaGlobal.echarts.init(xiaEl);
    }
    return xiaCharts[xiaId];
  }

  /** 图表容器错误提示 */
  function xiaChartError(xiaId, xiaMsg) {
    var xiaEl = xiaDoc.getElementById(xiaId);
    if (xiaEl) {
      xiaEl.innerHTML = '<div class="xia-admin-empty">' +
        xiaGlobal.xiaUI.xiaEscapeHtml(xiaMsg || '图表数据加载失败') + '</div>';
    }
    console.error('[xiaAdminDashboard] 图表异常', xiaId, xiaMsg);
  }

  /** 渲染概览指标 */
  function xiaRenderOverview(xiaData) {
    var xiaOverview = xiaData || {};
    console.log('[xiaAdminDashboard] 概览数据', xiaOverview);

    xiaSetText('xiaStatUsers', Number(xiaOverview.userCount) || 0);
    xiaSetText('xiaStatHomestays', Number(xiaOverview.onlineHomestays) || 0);
    xiaSetText('xiaStatHomestaysTotal', '/ ' + (Number(xiaOverview.homestayCount) || 0) + ' 家');
    xiaSetText('xiaStatRating', '平均评分 ' + (Number(xiaOverview.avgRating) || 0));
    xiaSetText('xiaStatOrders', Number(xiaOverview.orderCount) || 0);
    xiaSetText('xiaStatToday', '今日新增 ' + (Number(xiaOverview.todayOrders) || 0) +
      ' · 待确认 ' + (Number(xiaOverview.pendingOrders) || 0));
    xiaSetText('xiaStatRevenue', xiaGlobal.xiaUI.xiaFormatPrice(xiaOverview.totalRevenue || 0));
  }

  /** 近 7 天趋势：柱状（订单量）+ 折线（营收） */
  function xiaRenderTrend(xiaTrend) {
    var xiaChart = xiaGetChart('xiaTrendChart');
    if (!xiaChart) {
      xiaChartError('xiaTrendChart', 'ECharts 未加载');
      return;
    }
    var xiaData = xiaTrend || {};
    var xiaDates = xiaData.dates || [];
    var xiaOrders = xiaData.orderCounts || [];
    var xiaRevenues = xiaData.revenues || [];
    console.log('[xiaAdminDashboard] 趋势数据', xiaDates, xiaOrders, xiaRevenues);

    xiaChart.setOption({
      color: ['#12819d', '#ff7a59'],
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: ['订单量', '营收(元)'], right: 0, top: 0, textStyle: { color: '#455f68' } },
      grid: { left: 8, right: 12, top: 46, bottom: 6, containLabel: true },
      xAxis: {
        type: 'category',
        data: xiaDates,
        axisLine: { lineStyle: { color: '#e8e3d8' } },
        axisTick: { show: false },
        axisLabel: { color: '#7b9099' }
      },
      yAxis: [
        {
          type: 'value',
          name: '订单量',
          minInterval: 1,
          nameTextStyle: { color: '#7b9099' },
          axisLabel: { color: '#7b9099' },
          splitLine: { lineStyle: { color: '#f0ece3' } }
        },
        {
          type: 'value',
          name: '营收',
          nameTextStyle: { color: '#7b9099' },
          axisLabel: { color: '#7b9099' },
          splitLine: { show: false }
        }
      ],
      series: [
        {
          name: '订单量',
          type: 'bar',
          data: xiaOrders,
          barWidth: 22,
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: new xiaGlobal.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#1aa3c0' },
              { offset: 1, color: '#0a4f63' }
            ])
          }
        },
        {
          name: '营收(元)',
          type: 'line',
          yAxisIndex: 1,
          data: xiaRevenues,
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 3 },
          itemStyle: { color: '#ff7a59' },
          areaStyle: { opacity: 0.12 }
        }
      ]
    });
  }

  /** 海岛订单占比环形图 */
  function xiaRenderIslandShare(xiaShare) {
    var xiaChart = xiaGetChart('xiaIslandChart');
    if (!xiaChart) {
      xiaChartError('xiaIslandChart', 'ECharts 未加载');
      return;
    }
    var xiaList = Array.isArray(xiaShare) ? xiaShare : [];
    console.log('[xiaAdminDashboard] 海岛占比', xiaList);
    if (xiaList.length === 0) {
      xiaChartError('xiaIslandChart', '暂无订单分布数据');
      return;
    }

    xiaChart.setOption({
      color: ['#0e7490', '#ff7a59', '#3d8ea8', '#d99a45', '#2e9e6b', '#8a6fb0'],
      tooltip: { trigger: 'item', formatter: '{b}：{c} 单（{d}%）' },
      legend: {
        bottom: 0,
        left: 'center',
        icon: 'circle',
        itemWidth: 9,
        itemHeight: 9,
        textStyle: { color: '#455f68', fontSize: 11 }
      },
      series: [
        {
          name: '海岛订单',
          type: 'pie',
          radius: ['46%', '68%'],
          center: ['50%', '45%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: '#ffffff', borderWidth: 2 },
          label: { color: '#455f68', fontSize: 11, formatter: '{b}\n{d}%' },
          labelLine: { length: 8, length2: 8 },
          data: xiaList
        }
      ]
    });
  }

  /** 民宿价格区间柱状图 */
  function xiaRenderPriceBuckets(xiaBuckets) {
    var xiaChart = xiaGetChart('xiaPriceChart');
    if (!xiaChart) {
      xiaChartError('xiaPriceChart', 'ECharts 未加载');
      return;
    }
    var xiaList = Array.isArray(xiaBuckets) ? xiaBuckets : [];
    var xiaNames = xiaList.map(function (xiaItem) {
      return xiaItem.name;
    });
    var xiaValues = xiaList.map(function (xiaItem) {
      return Number(xiaItem.value) || 0;
    });
    console.log('[xiaAdminDashboard] 价格区间', xiaNames, xiaValues);

    xiaChart.setOption({
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: '{b} 元：{c} 家' },
      grid: { left: 8, right: 12, top: 24, bottom: 6, containLabel: true },
      xAxis: {
        type: 'category',
        data: xiaNames,
        axisLine: { lineStyle: { color: '#e8e3d8' } },
        axisTick: { show: false },
        axisLabel: { color: '#7b9099', fontSize: 11 }
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: '#7b9099' },
        splitLine: { lineStyle: { color: '#f0ece3' } }
      },
      series: [
        {
          name: '民宿数量',
          type: 'bar',
          data: xiaValues,
          barWidth: '48%',
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: new xiaGlobal.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#3d8ea8' },
              { offset: 1, color: '#0a4f63' }
            ])
          }
        }
      ]
    });
  }

  /** 绑定自适应 */
  function xiaBindResize() {
    var xiaResize = xiaGlobal.xiaUI.xiaDebounce(function () {
      Object.keys(xiaCharts).forEach(function (xiaKey) {
        if (xiaCharts[xiaKey]) {
          xiaCharts[xiaKey].resize();
        }
      });
    }, 180);
    xiaGlobal.addEventListener('resize', xiaResize);
  }

  /** 加载仪表盘数据 */
  function xiaLoadDashboard() {
    Promise.all([
      xiaGlobal.xiaGet('/admin/stat/overview'),
      xiaGlobal.xiaGet('/admin/stat/trend')
    ]).then(function (xiaResult) {
      xiaRenderOverview(xiaResult[0]);
      var xiaTrend = xiaResult[1] || {};
      xiaRenderTrend(xiaTrend);
      xiaRenderIslandShare(xiaTrend.islandShare);
      xiaRenderPriceBuckets(xiaTrend.priceBuckets);
      xiaBindResize();
    }).catch(function (xiaErr) {
      console.error('[xiaAdminDashboard] 数据加载失败', xiaErr);
      xiaGlobal.xiaUI.xiaToast((xiaErr && xiaErr.message) || '仪表盘数据加载失败', 'error');
      xiaChartError('xiaTrendChart', '近 7 天趋势加载失败');
      xiaChartError('xiaIslandChart', '海岛占比加载失败');
      xiaChartError('xiaPriceChart', '价格区间加载失败');
    });
  }

  /** 初始化 */
  function xiaInit() {
    var xiaUser = xiaGlobal.xiaAdmin.xiaAdminGuard();
    if (!xiaUser) {
      return;
    }
    xiaGlobal.xiaAdmin.xiaAdminInitShell();
    xiaLoadDashboard();
  }

  if (xiaDoc.readyState === 'loading') {
    xiaDoc.addEventListener('DOMContentLoaded', xiaInit);
  } else {
    xiaInit();
  }
})(window);

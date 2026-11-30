/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 *
 * 健康检查控制器。
 */
const xiaGetHealth = (xiaReq, xiaRes) => {
  xiaRes.json({
    code: 0,
    msg: '服务运行正常',
    data: {
      service: 'xia-web-design-backend',
      port: Number(process.env.PORT) || 9112,
      time: new Date().toISOString()
    }
  });
};

module.exports = { xiaGetHealth };
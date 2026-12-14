/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-14 | 大模型：DeepSeek-V4.1-Flash
 *
 * 观景时刻计算：基于 NOAA 太阳位置算法的纯函数实现，不依赖任何第三方库。
 * 输入日期与经纬度，输出日出、日落、正午高度角、黄金时刻、蓝调时刻与倒计时目标（统一东八区）。
 */

const XIA_RAD = Math.PI / 180;
const XIA_TZ_MIN = 480;          // 东八区
const XIA_ZENITH = 90.833;       // 含大气折射与日面半径的日出日落天顶角
const XIA_GOLDEN_ZENITH = 84;    // 太阳高度 +6°，摄影黄金时刻
const XIA_BLUE_ZENITH = 96;      // 太阳高度 -6°，蓝调时刻

/** 把 YYYY-MM-DD 拆成日期与该年第几天 */
function xiaParseDate(xiaDateText) {
  const xiaParts = String(xiaDateText).split('-').map(Number);
  const xiaYear = xiaParts[0];
  const xiaMonth = xiaParts[1];
  const xiaDay = xiaParts[2];
  return {
    xiaYear: xiaYear,
    xiaMonth: xiaMonth,
    xiaDay: xiaDay,
    xiaDayOfYear: Math.floor((Date.UTC(xiaYear, xiaMonth - 1, xiaDay) - Date.UTC(xiaYear, 0, 1)) / 86400000) + 1
  };
}

/** 由一年中的第几天计算均时差（分钟）与太阳赤纬（弧度） */
function xiaSolarTerms(xiaDayOfYear) {
  const xiaGamma = (2 * Math.PI / 365) * (xiaDayOfYear - 1);
  const xiaEqTime = 229.18 * (
    0.000075
    + 0.001868 * Math.cos(xiaGamma)
    - 0.032077 * Math.sin(xiaGamma)
    - 0.014615 * Math.cos(2 * xiaGamma)
    - 0.040849 * Math.sin(2 * xiaGamma)
  );
  const xiaDecl = 0.006918
    - 0.399912 * Math.cos(xiaGamma)
    + 0.070257 * Math.sin(xiaGamma)
    - 0.006758 * Math.cos(2 * xiaGamma)
    + 0.000907 * Math.sin(2 * xiaGamma)
    - 0.002697 * Math.cos(3 * xiaGamma)
    + 0.00148 * Math.sin(3 * xiaGamma);
  return { xiaEqTime: xiaEqTime, xiaDecl: xiaDecl };
}

/** 求太阳到达指定天顶角时的时角（度），极昼返回 180，极夜返回 null */
function xiaHourAngleDeg(xiaLat, xiaDecl, xiaZenith) {
  const xiaCosHa = (
    Math.cos(xiaZenith * XIA_RAD) - Math.sin(xiaLat * XIA_RAD) * Math.sin(xiaDecl)
  ) / (Math.cos(xiaLat * XIA_RAD) * Math.cos(xiaDecl));
  if (xiaCosHa >= 1) return null;
  if (xiaCosHa <= -1) return 180;
  return Math.acos(xiaCosHa) / XIA_RAD;
}

/** 计算某天太阳事件的绝对时间戳：morning 取东侧时角，evening 取西侧 */
function xiaEventTs(xiaBaseTs, xiaLat, xiaLng, xiaDecl, xiaEqTime, xiaZenith, xiaEvening) {
  const xiaHa = xiaHourAngleDeg(xiaLat, xiaDecl, xiaZenith);
  if (xiaHa === null) return null;
  const xiaUtcMinute = 720 - 4 * (xiaLng + (xiaEvening ? -xiaHa : xiaHa)) - xiaEqTime;
  return xiaBaseTs + xiaUtcMinute * 60000;
}

/** 时间戳格式化为 HH:mm（东八区） */
function xiaFormatTime(xiaTs) {
  if (!xiaTs) return null;
  const xiaLocal = new Date(xiaTs + XIA_TZ_MIN * 60000);
  const xiaHour = String(xiaLocal.getUTCHours()).padStart(2, '0');
  const xiaMinute = String(xiaLocal.getUTCMinutes()).padStart(2, '0');
  return xiaHour + ':' + xiaMinute;
}

/** 分钟差格式化为「x 小时 y 分」 */
function xiaFormatDuration(xiaMinutes) {
  const xiaTotal = Math.max(0, Math.round(xiaMinutes));
  const xiaHour = Math.floor(xiaTotal / 60);
  const xiaMinute = xiaTotal % 60;
  if (xiaHour <= 0) return xiaMinute + ' 分';
  return xiaHour + ' 小时 ' + String(xiaMinute).padStart(2, '0') + ' 分';
}

/**
 * 主函数：按日期与经纬度推算当天的观景时刻
 * @param {string} xiaDateText YYYY-MM-DD
 * @param {number} xiaLat 纬度
 * @param {number} xiaLng 经度
 * @param {number} [xiaNowTs] 便于测试的当前时间戳
 */
function xiaCalcSunlight(xiaDateText, xiaLat, xiaLng, xiaNowTs) {
  const xiaInfo = xiaParseDate(xiaDateText);
  const xiaTerms = xiaSolarTerms(xiaInfo.xiaDayOfYear);
  const xiaBaseTs = Date.UTC(xiaInfo.xiaYear, xiaInfo.xiaMonth - 1, xiaInfo.xiaDay);

  const xiaSunriseTs = xiaEventTs(xiaBaseTs, xiaLat, xiaLng, xiaTerms.xiaDecl, xiaTerms.xiaEqTime, XIA_ZENITH, false);
  const xiaSunsetTs = xiaEventTs(xiaBaseTs, xiaLat, xiaLng, xiaTerms.xiaDecl, xiaTerms.xiaEqTime, XIA_ZENITH, true);
  const xiaGoldenEndTs = xiaEventTs(xiaBaseTs, xiaLat, xiaLng, xiaTerms.xiaDecl, xiaTerms.xiaEqTime, XIA_GOLDEN_ZENITH, false);
  const xiaGoldenStartTs = xiaEventTs(xiaBaseTs, xiaLat, xiaLng, xiaTerms.xiaDecl, xiaTerms.xiaEqTime, XIA_GOLDEN_ZENITH, true);
  const xiaBlueStartTs = xiaEventTs(xiaBaseTs, xiaLat, xiaLng, xiaTerms.xiaDecl, xiaTerms.xiaEqTime, XIA_BLUE_ZENITH, false);
  const xiaBlueEndTs = xiaEventTs(xiaBaseTs, xiaLat, xiaLng, xiaTerms.xiaDecl, xiaTerms.xiaEqTime, XIA_BLUE_ZENITH, true);

  if (!xiaSunriseTs || !xiaSunsetTs) {
    return { xiaAvailable: false, xiaReason: '当前日期该纬度处于极昼或极夜，无法给出日出日落时刻' };
  }

  const xiaNow = xiaNowTs || Date.now();
  const xiaDayLengthMin = (xiaSunsetTs - xiaSunriseTs) / 60000;
  const xiaNoonDeclination = xiaTerms.xiaDecl / XIA_RAD;
  const xiaNoonAltitude = 90 - Math.abs(xiaLat - xiaNoonDeclination);
  const xiaNoonTs = (xiaSunriseTs + xiaSunsetTs) / 2;

  let xiaState = 'day';
  let xiaProgress = 0;
  if (xiaNow < xiaSunriseTs) {
    xiaState = 'before-sunrise';
  } else if (xiaNow > xiaSunsetTs) {
    xiaState = 'after-sunset';
    xiaProgress = 1;
  } else {
    xiaProgress = (xiaNow - xiaSunriseTs) / (xiaSunsetTs - xiaSunriseTs);
  }

  // 夜间倒计时指向次日日出，白天指向日落
  let xiaCountdownTarget = xiaState === 'day' ? 'sunset' : 'sunrise';
  let xiaCountdownTs = xiaState === 'day' ? xiaSunsetTs : xiaSunriseTs;
  if (xiaState === 'after-sunset') {
    const xiaTomorrow = new Date(xiaBaseTs + 86400000);
    const xiaTomorrowText = [
      xiaTomorrow.getUTCFullYear(),
      String(xiaTomorrow.getUTCMonth() + 1).padStart(2, '0'),
      String(xiaTomorrow.getUTCDate()).padStart(2, '0')
    ].join('-');
    const xiaTomorrowInfo = xiaParseDate(xiaTomorrowText);
    const xiaTomorrowTerms = xiaSolarTerms(xiaTomorrowInfo.xiaDayOfYear);
    const xiaTomorrowBase = Date.UTC(xiaTomorrow.getUTCFullYear(), xiaTomorrow.getUTCMonth(), xiaTomorrow.getUTCDate());
    xiaCountdownTs = xiaEventTs(xiaTomorrowBase, xiaLat, xiaLng, xiaTomorrowTerms.xiaDecl, xiaTomorrowTerms.xiaEqTime, XIA_ZENITH, false);
    xiaCountdownTarget = 'sunrise';
  }

  return {
    xiaAvailable: true,
    xiaState: xiaState,
    xiaProgress: Math.min(1, Math.max(0, xiaProgress)),
    xiaSunrise: xiaFormatTime(xiaSunriseTs),
    xiaSunset: xiaFormatTime(xiaSunsetTs),
    xiaSolarNoon: xiaFormatTime(xiaNoonTs),
    xiaSunriseIso: new Date(xiaSunriseTs).toISOString(),
    xiaSunsetIso: new Date(xiaSunsetTs).toISOString(),
    xiaDayLength: xiaFormatDuration(xiaDayLengthMin),
    xiaDayLengthMinutes: Math.round(xiaDayLengthMin),
    xiaNoonAltitude: Math.round(xiaNoonAltitude * 10) / 10,
    xiaGoldenMorning: { xiaStart: xiaFormatTime(xiaSunriseTs), xiaEnd: xiaFormatTime(xiaGoldenEndTs) },
    xiaGoldenEvening: { xiaStart: xiaFormatTime(xiaGoldenStartTs), xiaEnd: xiaFormatTime(xiaSunsetTs) },
    xiaBlueMorning: { xiaStart: xiaFormatTime(xiaBlueStartTs), xiaEnd: xiaFormatTime(xiaSunriseTs) },
    xiaBlueEvening: { xiaStart: xiaFormatTime(xiaSunsetTs), xiaEnd: xiaFormatTime(xiaBlueEndTs) },
    xiaCountdown: {
      xiaTarget: xiaCountdownTarget,
      xiaMinutes: Math.max(0, Math.round((xiaCountdownTs - xiaNow) / 60000)),
      xiaText: xiaFormatDuration((xiaCountdownTs - xiaNow) / 60000),
      xiaAt: xiaFormatTime(xiaCountdownTs)
    }
  };
}

module.exports = { xiaCalcSunlight: xiaCalcSunlight, xiaFormatDuration: xiaFormatDuration };

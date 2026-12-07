/**
 * 姓名：夏志远 | 学号：24001010112 |
 * 时间：2026-12-07 | 大模型：DeepSeek-V4.1-Flash
 * 文件：frontend/js/pages/xia_booking.js
 * 说明：预订页：民宿信息加载、手写双月日历区间选择、人数步进、
 *       联系人信息校验、价格实时计算与订单提交
 */
(function () {
  'use strict';

  var xiaDoc = document;
  var xiaUI = window.xiaUI;

  var xiaPhoneReg = /^1[3-9]\d{9}$/;
  var xiaDayMs = 24 * 60 * 60 * 1000;

  var xiaHomestayId = Number(xiaUI.xiaGetQuery('hid')) || 0;
  var xiaHomestay = null;
  var xiaCheckIn = '';
  var xiaCheckOut = '';
  var xiaGuests = 1;
  var xiaMaxGuests = 1;
  var xiaPrice = 0;

  function xiaById(xiaId) {
    return xiaDoc.getElementById(xiaId);
  }

  var xiaEl = {
    loading: xiaById('xiaBookingLoading'),
    main: xiaById('xiaBookingMain'),
    empty: xiaById('xiaBookingEmpty'),
    back: xiaById('xiaBookingBack'),
    cover: xiaById('xiaBookCover'),
    name: xiaById('xiaBookName'),
    rating: xiaById('xiaBookRating'),
    island: xiaById('xiaBookIsland'),
    addr: xiaById('xiaBookAddr'),
    nights: xiaById('xiaBookNights'),
    checkInCell: xiaById('xiaBookCheckInCell'),
    checkOutCell: xiaById('xiaBookCheckOutCell'),
    months: xiaById('xiaBookMonths'),
    calTip: xiaById('xiaBookCalTip'),
    guestsHint: xiaById('xiaBookGuestsHint'),
    guestsValue: xiaById('xiaBookGuests'),
    guestMinus: xiaById('xiaBookGuestMinus'),
    guestPlus: xiaById('xiaBookGuestPlus'),
    contactName: xiaById('xiaBookContactName'),
    contactPhone: xiaById('xiaBookContactPhone'),
    nameErr: xiaById('xiaBookNameErr'),
    phoneErr: xiaById('xiaBookPhoneErr'),
    remark: xiaById('xiaBookRemark'),
    remarkCount: xiaById('xiaBookRemarkCount'),
    nightUnit: xiaById('xiaBookNightUnit'),
    roomFee: xiaById('xiaBookRoomFee'),
    total: xiaById('xiaBookTotal'),
    submit: xiaById('xiaBookSubmit')
  };

  /* ========================================================================
     01. 日期工具
     ===================================================================== */
  function xiaPad(xiaNum) {
    return xiaNum < 10 ? '0' + xiaNum : String(xiaNum);
  }

  function xiaFmtDate(xiaYear, xiaMonthIndex, xiaDay) {
    return xiaYear + '-' + xiaPad(xiaMonthIndex + 1) + '-' + xiaPad(xiaDay);
  }

  function xiaParseDate(xiaStr) {
    var xiaParts = String(xiaStr).split('-');
    return new Date(Number(xiaParts[0]), Number(xiaParts[1]) - 1, Number(xiaParts[2]));
  }

  function xiaStartOfDay(xiaDate) {
    return new Date(xiaDate.getFullYear(), xiaDate.getMonth(), xiaDate.getDate());
  }

  function xiaDiffDays(xiaFrom, xiaTo) {
    return Math.round((xiaParseDate(xiaTo).getTime() - xiaParseDate(xiaFrom).getTime()) / xiaDayMs);
  }

  /** 2026-12-08 → 12月08日 */
  function xiaShortDate(xiaStr) {
    if (!xiaStr) {
      return '';
    }
    var xiaParts = xiaStr.split('-');
    return Number(xiaParts[1]) + '月' + xiaParts[2] + '日';
  }

  function xiaNights() {
    if (!xiaCheckIn || !xiaCheckOut) {
      return 0;
    }
    return xiaDiffDays(xiaCheckIn, xiaCheckOut);
  }

  function xiaFmtMoney(xiaValue) {
    var xiaNum = Number(xiaValue) || 0;
    return xiaNum % 1 === 0 ? String(xiaNum) : xiaNum.toFixed(2);
  }

  /* ========================================================================
     02. 双月日历渲染
     ===================================================================== */
  function xiaRenderMonth(xiaYear, xiaMonthIndex, xiaBadge) {
    var xiaFirstDay = new Date(xiaYear, xiaMonthIndex, 1);
    var xiaOffset = (xiaFirstDay.getDay() + 6) % 7;
    var xiaTotalDays = new Date(xiaYear, xiaMonthIndex + 1, 0).getDate();
    var xiaTodayTime = xiaStartOfDay(new Date()).getTime();
    var xiaInTime = xiaCheckIn ? xiaParseDate(xiaCheckIn).getTime() : 0;
    var xiaOutTime = xiaCheckOut ? xiaParseDate(xiaCheckOut).getTime() : 0;
    var xiaHtml = '';

    xiaHtml += '<div class="xia-calendar">';
    xiaHtml += '<div class="xia-calendar-head">' +
      '<span class="xia-calendar-title">' + xiaYear + ' 年 ' + (xiaMonthIndex + 1) + ' 月</span>' +
      '<span class="xia-hint">' + xiaBadge + '</span>' +
      '</div>';
    xiaHtml += '<div class="xia-calendar-week">' +
      '<span>一</span><span>二</span><span>三</span><span>四</span>' +
      '<span>五</span><span>六</span><span>日</span>' +
      '</div>';
    xiaHtml += '<div class="xia-calendar-grid">';

    for (var xiaBlank = 0; xiaBlank < xiaOffset; xiaBlank += 1) {
      xiaHtml += '<span class="xia-cal-day xia-cal-day--muted" aria-hidden="true"></span>';
    }

    for (var xiaDay = 1; xiaDay <= xiaTotalDays; xiaDay += 1) {
      var xiaDateStr = xiaFmtDate(xiaYear, xiaMonthIndex, xiaDay);
      var xiaTime = new Date(xiaYear, xiaMonthIndex, xiaDay).getTime();
      var xiaDisabled = xiaTime < xiaTodayTime;
      var xiaClass = 'xia-cal-day';

      if (xiaDisabled) {
        xiaClass += ' xia-cal-day--disabled';
      } else if (xiaDateStr === xiaCheckIn || xiaDateStr === xiaCheckOut) {
        xiaClass += ' xia-cal-day--selected';
      } else if (xiaInTime && xiaOutTime && xiaTime > xiaInTime && xiaTime < xiaOutTime) {
        xiaClass += ' xia-cal-day--in-range';
      }

      xiaHtml += '<button type="button" class="' + xiaClass + '" data-date="' + xiaDateStr + '"' +
        (xiaDisabled ? ' disabled aria-disabled="true"' : '') + '>' +
        '<span>' + xiaDay + '</span></button>';
    }

    xiaHtml += '</div></div>';
    return xiaHtml;
  }

  function xiaRenderCalendars() {
    if (!xiaEl.months) {
      return;
    }
    var xiaNow = new Date();
    var xiaNextMonth = new Date(xiaNow.getFullYear(), xiaNow.getMonth() + 1, 1);
    xiaEl.months.innerHTML =
      xiaRenderMonth(xiaNow.getFullYear(), xiaNow.getMonth(), '本月') +
      xiaRenderMonth(xiaNextMonth.getFullYear(), xiaNextMonth.getMonth(), '下月');
  }

  function xiaRenderRangeCells() {
    if (xiaEl.checkInCell) {
      xiaEl.checkInCell.classList.toggle('xia-book-range-cell--empty', !xiaCheckIn);
      xiaEl.checkInCell.querySelector('b').textContent = xiaCheckIn ? xiaShortDate(xiaCheckIn) : '请选择';
    }
    if (xiaEl.checkOutCell) {
      xiaEl.checkOutCell.classList.toggle('xia-book-range-cell--empty', !xiaCheckOut);
      xiaEl.checkOutCell.querySelector('b').textContent = xiaCheckOut ? xiaShortDate(xiaCheckOut) : '请选择';
    }
  }

  function xiaRenderCalTip() {
    if (!xiaEl.calTip) {
      return;
    }
    if (!xiaCheckIn) {
      xiaEl.calTip.textContent = '先选入住日期，再选离店日期；离店需晚于入住，可重新点击调整。';
      xiaEl.calTip.classList.remove('xia-calendar-tip--accent');
    } else if (!xiaCheckOut) {
      xiaEl.calTip.textContent = '已选入住 ' + xiaShortDate(xiaCheckIn) + '，请继续选择离店日期。';
      xiaEl.calTip.classList.add('xia-calendar-tip--accent');
    } else {
      xiaEl.calTip.textContent = '已选 ' + xiaShortDate(xiaCheckIn) + ' 至 ' + xiaShortDate(xiaCheckOut) +
        '，共 ' + xiaNights() + ' 晚；重新点击日期可调整。';
      xiaEl.calTip.classList.add('xia-calendar-tip--accent');
    }
  }

  /* ========================================================================
     03. 价格与人数
     ===================================================================== */
  function xiaSyncPrice() {
    var xiaNightCount = xiaNights();
    var xiaRoomFee = xiaPrice * xiaNightCount;
    if (xiaEl.nights) {
      xiaEl.nights.textContent = '共 ' + xiaNightCount + ' 晚';
    }
    if (xiaEl.nightUnit) {
      xiaEl.nightUnit.textContent = '¥' + xiaFmtMoney(xiaPrice) + ' × ' + xiaNightCount + ' 晚';
    }
    if (xiaEl.roomFee) {
      xiaEl.roomFee.textContent = '¥' + xiaFmtMoney(xiaRoomFee);
    }
    if (xiaEl.total) {
      xiaEl.total.textContent = '¥' + xiaFmtMoney(xiaRoomFee);
    }
  }

  function xiaSyncGuests() {
    if (xiaEl.guestsValue) {
      xiaEl.guestsValue.textContent = String(xiaGuests);
    }
    if (xiaEl.guestMinus) {
      xiaEl.guestMinus.disabled = xiaGuests <= 1;
    }
    if (xiaEl.guestPlus) {
      xiaEl.guestPlus.disabled = xiaGuests >= xiaMaxGuests;
    }
  }

  /* ========================================================================
     04. 交互绑定
     ===================================================================== */
  function xiaOnCalendarClick(xiaEvent) {
    var xiaBtn = xiaEvent.target.closest('.xia-cal-day[data-date]');
    if (!xiaBtn || xiaBtn.disabled) {
      return;
    }
    var xiaDate = xiaBtn.getAttribute('data-date');
    var xiaTime = xiaParseDate(xiaDate).getTime();

    if (!xiaCheckIn || (xiaCheckIn && xiaCheckOut)) {
      xiaCheckIn = xiaDate;
      xiaCheckOut = '';
    } else if (xiaTime > xiaParseDate(xiaCheckIn).getTime()) {
      xiaCheckOut = xiaDate;
    } else {
      xiaCheckIn = xiaDate;
      xiaCheckOut = '';
    }

    xiaRenderCalendars();
    xiaRenderRangeCells();
    xiaRenderCalTip();
    xiaSyncPrice();
  }

  if (xiaEl.months) {
    xiaEl.months.addEventListener('click', xiaOnCalendarClick);
  }

  if (xiaEl.guestMinus) {
    xiaEl.guestMinus.addEventListener('click', function () {
      if (xiaGuests > 1) {
        xiaGuests -= 1;
        xiaSyncGuests();
        xiaSyncPrice();
      }
    });
  }

  if (xiaEl.guestPlus) {
    xiaEl.guestPlus.addEventListener('click', function () {
      if (xiaGuests < xiaMaxGuests) {
        xiaGuests += 1;
        xiaSyncGuests();
        xiaSyncPrice();
      } else {
        xiaUI.xiaToast('该民宿最多入住 ' + xiaMaxGuests + ' 人');
      }
    });
  }

  if (xiaEl.remark) {
    xiaEl.remark.addEventListener('input', function () {
      if (xiaEl.remarkCount) {
        xiaEl.remarkCount.textContent = xiaEl.remark.value.length + ' / 255';
      }
    });
  }

  function xiaShowFieldError(xiaErrEl, xiaMsg) {
    if (xiaErrEl) {
      xiaErrEl.textContent = xiaMsg;
      xiaErrEl.classList.remove('xia-hidden');
    }
  }

  function xiaClearFieldError(xiaErrEl) {
    if (xiaErrEl) {
      xiaErrEl.textContent = '';
      xiaErrEl.classList.add('xia-hidden');
    }
  }

  /* ========================================================================
     05. 提交订单
     ===================================================================== */
  function xiaValidateForm() {
    xiaClearFieldError(xiaEl.nameErr);
    xiaClearFieldError(xiaEl.phoneErr);
    var xiaOk = true;

    if (!xiaCheckIn || !xiaCheckOut) {
      xiaUI.xiaToast('请先选择入住与离店日期');
      xiaOk = false;
    }

    if (!xiaEl.contactName.value.trim()) {
      xiaShowFieldError(xiaEl.nameErr, '请填写联系人姓名');
      xiaOk = false;
    }
    if (!xiaPhoneReg.test(xiaEl.contactPhone.value.trim())) {
      xiaShowFieldError(xiaEl.phoneErr, '请填写正确的 11 位手机号');
      xiaOk = false;
    }
    return xiaOk;
  }

  function xiaSubmitBooking() {
    if (!xiaHomestay || !xiaValidateForm()) {
      return;
    }
    var xiaBody = {
      homestayId: xiaHomestay.id,
      checkIn: xiaCheckIn,
      checkOut: xiaCheckOut,
      guests: xiaGuests,
      contactName: xiaEl.contactName.value.trim(),
      contactPhone: xiaEl.contactPhone.value.trim(),
      remark: xiaEl.remark ? xiaEl.remark.value.trim() : ''
    };

    xiaUI.xiaLoading(xiaEl.submit, true);
    xiaPost('/bookings', xiaBody).then(function (xiaData) {
      console.log('[xiaBooking] 创建订单成功：', xiaData);
      xiaUI.xiaToast('预订成功，等待商家确认', 'success');
      setTimeout(function () {
        window.location.replace('./orders.html');
      }, 720);
    }).catch(function (xiaErr) {
      console.error('[xiaBooking] 创建订单失败：', xiaErr);
      xiaUI.xiaLoading(xiaEl.submit, false);
      xiaUI.xiaToast(xiaErr && xiaErr.message ? xiaErr.message : '预订失败，请稍后重试', 'error');
    });
  }

  if (xiaEl.submit) {
    xiaEl.submit.addEventListener('click', xiaSubmitBooking);
  }

  if (xiaEl.contactName) {
    xiaEl.contactName.addEventListener('input', function () {
      xiaClearFieldError(xiaEl.nameErr);
    });
  }
  if (xiaEl.contactPhone) {
    xiaEl.contactPhone.addEventListener('input', function () {
      xiaClearFieldError(xiaEl.phoneErr);
    });
  }

  /* ========================================================================
     06. 初始化
     ===================================================================== */
  function xiaShowEmpty(xiaTitle, xiaText) {
    if (xiaEl.loading) {
      xiaEl.loading.classList.add('xia-hidden');
    }
    if (xiaEl.main) {
      xiaEl.main.classList.add('xia-hidden');
    }
    if (!xiaEl.empty) {
      return;
    }
    xiaEl.empty.classList.remove('xia-hidden');
    xiaEl.empty.innerHTML = xiaUI.xiaEmpty(xiaText, xiaTitle) +
      '<a class="xia-btn xia-btn--primary xia-btn--sm" href="./list.html">返回民宿列表</a>';
  }

  function xiaFillHomestay() {
    if (xiaEl.cover) {
      xiaEl.cover.src = xiaHomestay.cover || './images/ui/ui-placeholder.svg';
      xiaEl.cover.alt = xiaHomestay.name + ' 封面';
    }
    if (xiaEl.name) {
      xiaEl.name.textContent = xiaHomestay.name;
    }
    if (xiaEl.rating) {
      xiaEl.rating.textContent = (Number(xiaHomestay.rating) || 0).toFixed(1) + ' 分 · ' +
        (Number(xiaHomestay.reviewCount) || 0) + ' 条评价';
    }
    if (xiaEl.island) {
      xiaEl.island.textContent = (xiaHomestay.island && xiaHomestay.island.name) || '海岛';
    }
    if (xiaEl.addr) {
      xiaEl.addr.textContent = xiaHomestay.address || '地址待补充';
    }
    if (xiaEl.back) {
      xiaEl.back.href = './detail.html?id=' + xiaHomestay.id;
    }
  }

  function xiaInitFormDefaults() {
    var xiaUser = window.xiaAuth ? window.xiaAuth.xiaGetUser() : null;
    if (!xiaUser) {
      return;
    }
    if (xiaEl.contactName && !xiaEl.contactName.value) {
      xiaEl.contactName.value = xiaUser.username || '';
    }
    if (xiaEl.contactPhone && !xiaEl.contactPhone.value) {
      xiaEl.contactPhone.value = xiaUser.phone || '';
    }
  }

  function xiaLoadHomestay() {
    if (!xiaHomestayId) {
      xiaShowEmpty('缺少民宿信息', '链接中未包含民宿编号，请从民宿列表重新进入预订。');
      return;
    }
    xiaGet('/homestays/' + xiaHomestayId).then(function (xiaData) {
      console.log('[xiaBooking] 民宿详情：', xiaData);
      xiaHomestay = xiaData;
      xiaPrice = Number(xiaData.price) || 0;
      xiaMaxGuests = Math.max(1, Number(xiaData.maxGuests) || 1);
      xiaGuests = 1;

      xiaFillHomestay();
      if (xiaEl.guestsHint) {
        xiaEl.guestsHint.textContent = '最多可住 ' + xiaMaxGuests + ' 人';
      }
      xiaRenderCalendars();
      xiaRenderRangeCells();
      xiaRenderCalTip();
      xiaSyncGuests();
      xiaSyncPrice();
      xiaInitFormDefaults();

      if (xiaEl.loading) {
        xiaEl.loading.classList.add('xia-hidden');
      }
      if (xiaEl.main) {
        xiaEl.main.classList.remove('xia-hidden');
      }
    }).catch(function (xiaErr) {
      console.error('[xiaBooking] 民宿详情加载失败：', xiaErr);
      xiaShowEmpty('民宿信息加载失败', '该民宿可能已下架或不存在，换一间海岛小院看看吧。');
    });
  }

  xiaLoadHomestay();
})();

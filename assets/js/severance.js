/* 퇴직금 · 실업급여 계산기 */
(function () {
  'use strict';
  var K = window.KCalc;

  var form = document.getElementById('sev-form');
  if (!form) return;

  /* 2026년 1월 1일 이후 이직자 기준 */
  var CAP_BASE = 113500;      /* 기초일액 상한 */
  var MAX_DAILY = 68100;      /* 113,500 × 60% */
  var MIN_DAILY = 66048;      /* 최저임금 10,320원 × 8시간 × 80% */
  var DAY = 86400000;

  var el = {
    join: document.getElementById('join'),
    leave: document.getElementById('leave'),
    salary: document.getElementById('salary'),
    bonus: document.getElementById('bonus'),
    age: document.getElementById('age')
  };

  var out = {
    sev: document.getElementById('r-sev'),
    sevSub: document.getElementById('r-sev-sub'),
    badge: document.getElementById('r-badge'),
    avg: document.getElementById('r-avg'),
    daily: document.getElementById('r-daily'),
    dailySub: document.getElementById('r-daily-sub'),
    days: document.getElementById('r-days'),
    daysSub: document.getElementById('r-days-sub'),
    total: document.getElementById('r-total'),
    dDays: document.getElementById('d-days'),
    dWage: document.getElementById('d-wage'),
    dPeriod: document.getElementById('d-period'),
    dAvg: document.getElementById('d-avg'),
    dSev: document.getElementById('d-sev'),
    dDaily: document.getElementById('d-daily'),
    dTotal: document.getElementById('d-total'),
    warning: document.getElementById('r-warning')
  };

  K.bindMoneyInputs(form);

  function parseDate(v) {
    if (!v) return null;
    var p = v.split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }

  function yearsMonths(days) {
    var y = Math.floor(days / 365);
    var rest = days - y * 365;
    var m = Math.floor(rest / 30.4);
    var out = [];
    if (y > 0) out.push(y + '년');
    if (m > 0) out.push(m + '개월');
    if (!out.length) out.push(days + '일');
    return out.join(' ');
  }

  function benefitDays(days, age) {
    var y = days / 365;
    var over50 = age >= 50;
    if (y < 1) return 120;
    if (y < 3) return over50 ? 180 : 150;
    if (y < 5) return over50 ? 210 : 180;
    if (y < 10) return over50 ? 240 : 210;
    return over50 ? 270 : 240;
  }

  function compute() {
    var join = parseDate(el.join.value);
    var leave = parseDate(el.leave.value);
    var wage3 = K.parse(el.salary.value) + K.parse(el.bonus.value);
    var salary3 = K.parse(el.salary.value);
    var age = Number(el.age.value) || 0;

    if (!join || !leave || leave <= join) {
      return { invalid: true, wage3: wage3 };
    }

    var days = Math.round((leave - join) / DAY);
    var from = new Date(leave.getFullYear(), leave.getMonth() - 3, leave.getDate());
    var periodDays = Math.round((leave - from) / DAY);

    var avgDaily = periodDays > 0 ? wage3 / periodDays : 0;
    var severance = days >= 365 ? avgDaily * 30 * (days / 365) : 0;

    var base = Math.min(avgDaily, CAP_BASE);
    var raw = base * 0.6;
    var daily = Math.floor(Math.max(raw, MIN_DAILY));
    if (daily > MAX_DAILY) daily = MAX_DAILY;

    var bDays = benefitDays(days, age);

    return {
      invalid: false,
      days: days,
      periodDays: periodDays,
      wage3: wage3,
      salary3: salary3,
      avgDaily: avgDaily,
      severance: severance,
      daily: daily,
      rawDaily: raw,
      applied: raw < MIN_DAILY ? 'min' : avgDaily > CAP_BASE ? 'max' : 'normal',
      benefitDays: bDays,
      totalBenefit: daily * bDays,
      age: age
    };
  }

  function render(d) {
    if (!d) return;

    if (d.invalid) {
      out.sev.innerHTML = '—';
      out.sevSub.textContent = '입사일과 퇴사일을 확인해 주세요';
      out.badge.className = 'badge warn';
      out.badge.textContent = '날짜 확인 필요';
      out.avg.textContent = '—';
      out.daily.textContent = '—';
      out.days.textContent = '—';
      out.total.textContent = '—';
      out.warning.hidden = false;
      out.warning.innerHTML = '<span aria-hidden="true">!</span><span>퇴사일이 입사일보다 빠릅니다. 날짜를 다시 확인해 주세요.</span>';
      return;
    }

    out.sev.innerHTML = K.wonShort(Math.round(d.severance));
    out.sevSub.textContent = '1일 평균임금 ' + K.won(Math.round(d.avgDaily)) + ' · 재직 ' + yearsMonths(d.days);

    if (d.days >= 365) {
      out.badge.className = 'badge ok';
      out.badge.textContent = '법정 퇴직금 지급 대상';
    } else {
      out.badge.className = 'badge warn';
      out.badge.textContent = '재직 1년 미만 — 법정 퇴직금 없음';
    }

    out.avg.textContent = K.won(Math.round(d.avgDaily));
    out.daily.textContent = K.comma(d.daily) + '원';
    out.dailySub.textContent = d.applied === 'min' ? '하한액 적용' : d.applied === 'max' ? '상한액 적용' : '평균임금의 60%';
    out.days.innerHTML = d.benefitDays + '<small>일</small>';
    out.daysSub.textContent = (d.age >= 50 ? '50세 이상' : '50세 미만') + ' · ' + yearsMonths(d.days);
    out.total.textContent = K.wonShort(d.totalBenefit);

    out.dDays.textContent = K.comma(d.days) + '일 (' + yearsMonths(d.days) + ')';
    out.dWage.textContent = K.won(d.wage3);
    out.dPeriod.textContent = d.periodDays + '일';
    out.dAvg.textContent = K.won(Math.round(d.avgDaily));
    out.dSev.textContent = K.won(Math.round(d.severance));
    out.dDaily.textContent = K.comma(d.daily) + '원';
    out.dTotal.textContent = K.won(d.totalBenefit);

    var msgs = [];
    if (d.wage3 <= 0) msgs.push('최근 3개월 급여가 0원입니다. 급여 총액을 입력해 주세요.');
    if (d.days < 365) msgs.push('재직기간이 1년 미만이라 법정 퇴직금은 발생하지 않습니다. 다만 사내 규정에 따라 지급되는 경우가 있으니 취업규칙을 확인하세요.');
    if (d.applied === 'max') msgs.push('1일 평균임금이 기초일액 상한(113,500원)을 넘어 상한액 68,100원이 적용되었습니다.');
    if (d.applied === 'min') msgs.push('평균임금의 60%가 하한액보다 낮아 2026년 하한액 66,048원이 적용되었습니다.');
    if (d.days < 180 && d.days >= 365) msgs.push('가입기간이 180일을 넘으므로 피보험 단위기간 요건(이직 전 18개월 중 180일)은 충족할 가능성이 큽니다. 다만 여러 사업장 이력이 있으면 합산해 확인하세요.');
    if (d.days < 180) msgs.push('고용보험 피보험 단위기간이 180일 미만이면 실업급여 수급 자격이 되지 않을 수 있습니다.');

    if (msgs.length) {
      out.warning.hidden = false;
      out.warning.innerHTML = '<span aria-hidden="true">!</span><span>' + msgs.join('<br>') + '</span>';
    } else {
      out.warning.hidden = true;
      out.warning.innerHTML = '';
    }
  }

  K.autoCalc(form, function () {
    render(compute());
  });
})();

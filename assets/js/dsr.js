/* 부동산 대출 DSR · 월 상환액 계산기 */
(function () {
  'use strict';
  var K = window.KCalc;

  var form = document.getElementById('dsr-form');
  if (!form) return;

  var el = {
    income: document.getElementById('income'),
    existing: document.getElementById('existing'),
    principal: document.getElementById('principal'),
    rate: document.getElementById('rate'),
    years: document.getElementById('years')
  };

  var out = {
    dsr: document.getElementById('r-dsr'),
    dsrSub: document.getElementById('r-dsr-sub'),
    badge: document.getElementById('r-badge'),
    gaugeLabel: document.getElementById('r-gauge-label'),
    gauge: document.getElementById('r-gauge'),
    monthly: document.getElementById('r-monthly'),
    monthlySub: document.getElementById('r-monthly-sub'),
    interest: document.getElementById('r-interest'),
    annual: document.getElementById('r-annual'),
    room: document.getElementById('r-room'),
    dIncome: document.getElementById('d-income'),
    dExisting: document.getElementById('d-existing'),
    dNew: document.getElementById('d-new'),
    dTotal: document.getElementById('d-total'),
    dMaxloan: document.getElementById('d-maxloan'),
    dRoom: document.getElementById('d-room'),
    warning: document.getElementById('r-warning')
  };

  var method = 'annuity';
  K.bindMoneyInputs(form);
  K.bindSegments('.seg[data-name="method"]', function (name, value) {
    method = value;
    render(compute());
  });

  function annuityMonthly(P, r, n) {
    if (r === 0) return P / n;
    var pow = Math.pow(1 + r, n);
    return (P * r * pow) / (pow - 1);
  }

  function annuityFactor(r, n) {
    if (r === 0) return 12 / n;
    var pow = Math.pow(1 + r, n);
    return (12 * r * pow) / (pow - 1);
  }

  function principalFactor(r, n) {
    return 12 / n + r * (12 - 66 / n);
  }

  function compute() {
    var income = K.parse(el.income.value);
    var existing = K.parse(el.existing.value);
    var P = K.parse(el.principal.value);
    var ratePct = Math.max(0, Number(el.rate.value) || 0);
    var years = Math.max(1, Math.min(50, Number(el.years.value) || 1));
    var r = ratePct / 100 / 12;
    var n = Math.round(years * 12);

    var monthly, totalInterest, annualNew, firstMonthly;
    if (method === 'principal') {
      var principalPay = P / n;
      var firstInterest = P * r;
      monthly = principalPay + firstInterest;   /* 첫 달 */
      firstMonthly = monthly;
      totalInterest = P * r * (n + 1) / 2;
      annualNew = P * principalFactor(r, n);
    } else {
      monthly = annuityMonthly(P, r, n);
      firstMonthly = monthly;
      totalInterest = monthly * n - P;
      annualNew = monthly * 12;
    }

    var annualTotal = existing + annualNew;
    var dsr = income > 0 ? (annualTotal / income) * 100 : 0;

    /* 40% 기준 추가로 쓸 수 있는 연간 원리금 */
    var budget = income * 0.4 - existing;
    var factor = method === 'principal' ? principalFactor(r, n) : annuityFactor(r, n);
    var maxLoan = budget > 0 && factor > 0 ? budget / factor : 0;

    return {
      income: income,
      existing: existing,
      P: P,
      rate: ratePct,
      years: years,
      monthly: monthly,
      totalInterest: Math.max(0, totalInterest),
      annualNew: annualNew,
      annualTotal: annualTotal,
      dsr: dsr,
      budget: budget,
      maxLoan: maxLoan,
      room: maxLoan - P,
      totalPay: P + Math.max(0, totalInterest)
    };
  }

  function render(d) {
    if (!d) return;

    if (d.income <= 0) {
      out.dsr.innerHTML = '—';
      out.dsrSub.textContent = '연소득을 입력해 주세요';
    } else {
      out.dsr.innerHTML = K.comma(d.dsr, 1) + '<small>%</small>';
      out.dsrSub.textContent = '연간 원리금 ' + K.wonShort(Math.round(d.annualTotal)) + ' / 연소득 ' + K.wonShort(d.income);
    }

    var status = d.dsr <= 40 ? 'ok' : d.dsr <= 50 ? 'warn' : 'danger';
    out.badge.className = 'badge ' + status;
    out.badge.textContent = d.dsr <= 40
      ? '40% 규제선 이내'
      : d.dsr <= 50 ? '40% 초과 — 한도 조정 필요' : '40% 크게 초과 — 대출 어려움';

    out.gaugeLabel.textContent = K.pct(d.dsr) + ' / 40%';
    out.gauge.style.width = Math.min(100, Math.max(0, (d.dsr / 60) * 100)) + '%';
    out.gauge.className = 'gauge-fill' + (status === 'warn' ? ' warn' : status === 'danger' ? ' danger' : '');

    out.monthly.textContent = K.wonShort(Math.round(d.monthly));
    out.monthlySub.textContent = method === 'principal' ? '첫 달 기준 (이후 감소)' : '매달 동일';
    out.interest.textContent = K.wonShort(Math.round(d.totalInterest));
    out.annual.textContent = K.wonShort(Math.round(d.annualNew));
    out.room.textContent = d.room > 0 ? K.wonShort(Math.round(d.room)) : '0원';

    out.dIncome.textContent = K.won(d.income);
    out.dExisting.textContent = K.won(d.existing);
    out.dNew.textContent = K.won(Math.round(d.annualNew));
    out.dTotal.textContent = K.wonShort(Math.round(d.totalPay));
    out.dMaxloan.textContent = d.maxLoan > 0 ? K.wonShort(Math.round(d.maxLoan)) : '0원';
    out.dRoom.textContent = d.room > 0 ? K.wonShort(Math.round(d.room)) : '여유 없음';

    var msgs = [];
    if (d.income <= 0) msgs.push('연소득이 0원입니다. DSR을 계산하려면 연소득을 입력해 주세요.');
    if (d.budget <= 0 && d.income > 0) msgs.push('기존 대출의 연간 원리금만으로 이미 연소득의 40%를 넘었습니다. 새 대출을 받으려면 기존 대출을 먼저 줄여야 합니다.');
    if (d.P <= 0) msgs.push('신규 대출 금액이 0원입니다. 금액을 입력하면 상환액과 DSR이 계산됩니다.');
    if (d.dsr > 40 && d.dsr <= 50) {
      var cut = d.annualTotal - d.income * 0.4;
      msgs.push('규제선 40%를 넘으려면 연간 원리금을 약 ' + K.wonShort(Math.round(cut)) + ' 줄이거나 소득을 늘려야 합니다. 만기를 늘리거나 기존 대출을 정리하는 방법이 있습니다.');
    }
    if (d.dsr > 50) msgs.push('이 조건으로는 은행권 심사를 통과하기 어렵습니다. 대출 금액을 줄이거나 만기를 늘려 다시 계산해 보세요.');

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

  var resetBtn = document.getElementById('dsr-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      setTimeout(function () {
        method = 'annuity';
        var group = document.querySelector('.seg[data-name="method"]');
        if (group) {
          Array.prototype.forEach.call(group.querySelectorAll('button'), function (b) {
            b.setAttribute('aria-pressed', b.getAttribute('data-value') === 'annuity' ? 'true' : 'false');
          });
        }
        render(compute());
      }, 0);
    });
  }
})();

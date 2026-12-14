/* 개인회생 변제금 자가진단기 */
(function () {
  'use strict';
  var K = window.KCalc;

  /* 2026년 기준 중위소득 (보건복지부 고시 제2025-135호) */
  var MEDIAN_2026 = { 1: 2564238, 2: 4199292, 3: 5359036, 4: 6494738, 5: 7556719, 6: 8555952, 7: 9515150 };

  var form = document.getElementById('rehab-form');
  if (!form) return;

  var el = {
    income: document.getElementById('income'),
    family: document.getElementById('family'),
    unsecured: document.getElementById('unsecured'),
    secured: document.getElementById('secured'),
    assets: document.getElementById('assets'),
    exempt: document.getElementById('exempt')
  };

  var out = {
    planLabel: document.getElementById('plan-label'),
    monthly: document.getElementById('r-monthly'),
    sub: document.getElementById('r-sub'),
    badge: document.getElementById('r-badge'),
    total: document.getElementById('r-total'),
    totalSub: document.getElementById('r-total-sub'),
    rate: document.getElementById('r-rate'),
    discharge: document.getElementById('r-discharge'),
    available: document.getElementById('r-available'),
    ratePct: document.getElementById('r-rate-pct'),
    gauge: document.getElementById('r-gauge'),
    living: document.getElementById('d-living'),
    dAvailable: document.getElementById('d-available'),
    dDebt: document.getElementById('d-debt'),
    dLiquidation: document.getElementById('d-liquidation'),
    dLiq36: document.getElementById('d-liq-36'),
    dLiq60: document.getElementById('d-liq-60'),
    dMinpay: document.getElementById('d-minpay'),
    dUnsecRate: document.getElementById('d-unsec-rate'),
    warning: document.getElementById('r-warning')
  };

  var months = 36;
  var tabs = [document.getElementById('tab-36'), document.getElementById('tab-60')];

  K.bindMoneyInputs(form);

  tabs.forEach(function (t) {
    if (!t) return;
    t.addEventListener('click', function () {
      months = Number(t.getAttribute('data-months'));
      tabs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === t)); });
      render(last);
    });
  });

  function planOf(m, ctx) {
    var need = ctx.liquidation > 0 ? ctx.liquidation / m : 0;
    var pay = Math.max(ctx.available, need);
    var capped = false;
    if (ctx.debtTotal > 0 && pay * m > ctx.debtTotal) {
      pay = ctx.debtTotal / m;
      capped = true;
    }
    pay = Math.ceil(pay);
    var total = Math.round(pay * m);
    return {
      months: m,
      monthly: pay,
      total: total,
      rate: ctx.debtTotal > 0 ? (total / ctx.debtTotal) * 100 : 0,
      meetsLiq: total + 1 >= ctx.liquidation,
      cappedByDebt: capped,
      needMonthly: Math.ceil(need)
    };
  }

  var last = null;

  function compute() {
    var income = K.parse(el.income.value);
    var family = Number(el.family.value) || 1;
    var unsecured = K.parse(el.unsecured.value);
    var secured = K.parse(el.secured.value);
    var assets = K.parse(el.assets.value);
    var exempt = K.parse(el.exempt.value);

    var living = Math.floor((MEDIAN_2026[family] || MEDIAN_2026[7]) * 0.6);
    var available = Math.max(0, income - living);
    var liquidation = Math.max(0, assets - exempt);
    var debtTotal = unsecured + secured;
    var minPay = debtTotal <= 0 ? 0 : (debtTotal < 50000000 ? debtTotal * 0.05 : Math.min(30000000, debtTotal * 0.03 + 1000000));

    var ctx = { available: available, liquidation: liquidation, debtTotal: debtTotal };
    var p36 = planOf(36, ctx);
    var p60 = planOf(60, ctx);

    return {
      income: income,
      family: family,
      living: living,
      available: available,
      liquidation: liquidation,
      debtTotal: debtTotal,
      unsecured: unsecured,
      secured: secured,
      minPay: minPay,
      p36: p36,
      p60: p60,
      recommended: p36.meetsLiq ? 36 : 60
    };
  }

  function render(data) {
    if (!data) return;
    last = data;
    var p = months === 36 ? data.p36 : data.p60;

    out.planLabel.textContent = months + '개월';
    out.monthly.innerHTML = K.comma(p.monthly) + '<small>원</small>';
    out.sub.textContent = '총 변제액 ' + K.wonShort(p.total) + ' · 변제율 ' + K.pct(p.rate);
    out.total.textContent = K.wonShort(p.total);
    out.totalSub.textContent = months + '개월 기준';
    out.rate.textContent = K.pct(p.rate);
    out.discharge.textContent = K.wonShort(Math.max(0, data.debtTotal - p.total));
    out.available.textContent = K.wonShort(data.available);

    out.ratePct.textContent = K.pct(p.rate);
    out.gauge.style.width = Math.min(100, Math.max(0, p.rate)) + '%';
    out.gauge.className = 'gauge-fill' + (p.rate >= 70 ? '' : p.rate >= 40 ? ' warn' : ' danger');

    if (p.meetsLiq) {
      out.badge.className = 'badge ok';
      out.badge.textContent = '청산가치 보장 충족';
    } else {
      out.badge.className = 'badge danger';
      out.badge.textContent = '청산가치 미달 — 기간·금액 조정 필요';
    }

    out.living.textContent = K.won(data.living) + ' (' + data.family + '인)';
    out.dAvailable.textContent = K.won(data.available);
    out.dDebt.textContent = K.won(data.debtTotal);
    out.dLiquidation.textContent = K.won(data.liquidation);
    out.dLiq36.textContent = K.won(data.p36.needMonthly);
    out.dLiq60.textContent = K.won(data.p60.needMonthly);
    out.dMinpay.textContent = data.minPay > 0 ? K.won(data.minPay) : '—';
    out.dUnsecRate.textContent = data.unsecured > 0 ? K.pct((p.total / data.unsecured) * 100) : '—';

    /* 경고·안내 */
    var msgs = [];
    if (data.debtTotal <= 0) {
      msgs.push('채무가 0원으로 입력되었습니다. 채무액을 확인해 주세요.');
    }
    if (data.available <= 0 && data.debtTotal > 0) {
      msgs.push('가용소득이 0원입니다. 실무에서는 생계비를 실제 지출 수준으로 낮춰 최저변제액 이상의 계획을 세우므로, 실제 변제금은 이보다 높아질 수 있습니다.');
    }
    if (!data.p60.meetsLiq && data.liquidation > 0) {
      msgs.push('60개월로도 청산가치(' + K.wonShort(data.liquidation) + ')를 채우지 못합니다. 재산 처분이나 월 변제금 상향을 검토해야 합니다.');
    }
    if (data.minPay > 0 && p.total < data.minPay) {
      msgs.push('총변제액이 법정 최저변제액 ' + K.wonShort(data.minPay) + '보다 적습니다. 채권자·회생위원이 이의를 제기하면 인가를 위해 금액을 올려야 할 수 있습니다.');
    }
    if (p.cappedByDebt) {
      msgs.push('채무 원금을 모두 갚는 금액으로 계산되었습니다. 이 경우 남는 채무가 없어 면책 대상이 없습니다.');
    }
    if (data.recommended !== months && data.liquidation > 0) {
      msgs.push('입력하신 조건에서는 ' + data.recommended + '개월 계획이 청산가치를 충족합니다. 위 탭에서 기간을 바꿔 확인해 보세요.');
    }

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

  var resetBtn = document.getElementById('rehab-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      setTimeout(function () {
        months = 36;
        tabs.forEach(function (x) {
          if (x) x.setAttribute('aria-pressed', x.getAttribute('data-months') === '36' ? 'true' : 'false');
        });
        render(compute());
      }, 0);
    });
  }
})();

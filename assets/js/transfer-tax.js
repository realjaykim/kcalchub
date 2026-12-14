/* 부동산 양도소득세 간이 계산기 */
(function () {
  'use strict';
  var K = window.KCalc;

  var form = document.getElementById('tt-form');
  if (!form) return;

  var HIGH_PRICE = 1200000000;   /* 1세대 1주택 비과세 기준 12억원 */
  var BASIC_DEDUCTION = 2500000; /* 양도소득 기본공제 */

  var el = {
    sell: document.getElementById('sell'),
    buy: document.getElementById('buy'),
    expense: document.getElementById('expense'),
    holdY: document.getElementById('hold-y'),
    holdM: document.getElementById('hold-m'),
    liveY: document.getElementById('live-y'),
    liveM: document.getElementById('live-m')
  };

  var out = {
    total: document.getElementById('r-total'),
    totalSub: document.getElementById('r-total-sub'),
    badge: document.getElementById('r-badge'),
    gain: document.getElementById('r-gain'),
    taxableGain: document.getElementById('r-taxable-gain'),
    taxableNote: document.getElementById('r-taxable-note'),
    lthdRate: document.getElementById('r-lthd-rate'),
    base: document.getElementById('r-base'),
    rate: document.getElementById('r-rate'),
    dSell: document.getElementById('d-sell'),
    dBuy: document.getElementById('d-buy'),
    dExpense: document.getElementById('d-expense'),
    dGain: document.getElementById('d-gain'),
    dTaxableGain: document.getElementById('d-taxable-gain'),
    dLthd: document.getElementById('d-lthd'),
    dIncome: document.getElementById('d-income'),
    dBase: document.getElementById('d-base'),
    dCalc: document.getElementById('d-calc'),
    dLocal: document.getElementById('d-local'),
    dTotal: document.getElementById('d-total'),
    warning: document.getElementById('r-warning')
  };

  var BRACKETS = [
    { upTo: 14000000, rate: 0.06, prog: 0 },
    { upTo: 50000000, rate: 0.15, prog: 1260000 },
    { upTo: 88000000, rate: 0.24, prog: 5760000 },
    { upTo: 150000000, rate: 0.35, prog: 15440000 },
    { upTo: 300000000, rate: 0.38, prog: 19940000 },
    { upTo: 500000000, rate: 0.40, prog: 25940000 },
    { upTo: 1000000000, rate: 0.42, prog: 35940000 },
    { upTo: Infinity, rate: 0.45, prog: 65940000 }
  ];

  function bracketOf(base) {
    for (var i = 0; i < BRACKETS.length; i++) {
      if (base <= BRACKETS[i].upTo) return BRACKETS[i];
    }
    return BRACKETS[BRACKETS.length - 1];
  }

  K.bindMoneyInputs(form);
  K.bindSegments('.seg[data-name="onehouse"]', function () { render(compute()); });

  function fullYears(y, m) {
    var yy = Math.max(0, Number(y) || 0);
    var mm = Math.max(0, Math.min(11, Number(m) || 0));
    return yy + mm / 12;
  }

  /* 장기보유특별공제율 */
  function lthdRate(holdYears, liveYears, oneHouse) {
    var hy = Math.floor(holdYears);
    var ly = Math.min(Math.floor(liveYears), hy);
    if (oneHouse && hy >= 3 && ly >= 2) {
      return {
        rate: Math.min(40, hy * 4) + Math.min(40, ly * 4),
        type: '1세대 1주택 (보유 ' + Math.min(40, hy * 4) + '% + 거주 ' + Math.min(40, ly * 4) + '%)'
      };
    }
    if (hy >= 3) {
      return { rate: Math.min(30, 6 + (hy - 3) * 2), type: '일반 (보유 ' + hy + '년)' };
    }
    return { rate: 0, type: '3년 미만 — 공제 없음' };
  }

  function compute() {
    var sell = K.parse(el.sell.value);
    var buy = K.parse(el.buy.value);
    var expense = K.parse(el.expense.value);
    var holdYears = fullYears(el.holdY.value, el.holdM.value);
    var liveYears = fullYears(el.liveY.value, el.liveM.value);
    var oneHouse = K.segValue('.seg[data-name="onehouse"]') === 'yes';
    var holdMonths = Math.round(holdYears * 12);

    var gain = sell - buy - expense;
    var exempt = oneHouse && sell > 0 && sell <= HIGH_PRICE && holdMonths >= 24;
    var highPrice = oneHouse && sell > HIGH_PRICE;

    /* 1세대 1주택 고가주택: 12억 초과분 비율만 과세 */
    var taxedGain = gain;
    var sharePct = 100;
    if (highPrice && sell > 0) {
      sharePct = ((sell - HIGH_PRICE) / sell) * 100;
      taxedGain = gain * (sharePct / 100);
    }
    if (exempt) taxedGain = 0;

    var lr = lthdRate(holdYears, liveYears, oneHouse);
    var lthd = Math.max(0, taxedGain) * (lr.rate / 100);
    var income = Math.max(0, taxedGain) - lthd;
    var base = Math.max(0, income - BASIC_DEDUCTION);

    var ratePct;
    var calcTax;
    if (holdMonths < 12 && holdMonths >= 0 && taxedGain > 0) {
      ratePct = 70;
      calcTax = base * 0.7;
    } else if (holdMonths < 24 && taxedGain > 0) {
      ratePct = 60;
      calcTax = base * 0.6;
    } else {
      var br = bracketOf(base);
      ratePct = br.rate * 100;
      calcTax = Math.max(0, base * br.rate - br.prog);
    }
    var local = Math.round(calcTax * 0.1);
    var total = calcTax + local;

    return {
      sell: sell, buy: buy, expense: expense,
      gain: gain, taxedGain: taxedGain, exempt: exempt, highPrice: highPrice, sharePct: sharePct,
      holdYears: holdYears, liveYears: liveYears, holdMonths: holdMonths,
      oneHouse: oneHouse, lthdRate: lr.rate, lthdType: lr.type, lthd: lthd,
      income: income, base: base, ratePct: ratePct, calcTax: calcTax,
      local: local, total: total
    };
  }

  function render(d) {
    if (!d) return;

    var invalid = d.sell <= 0 || d.buy < 0 || d.gain <= 0;
    if (d.sell <= 0) {
      out.total.innerHTML = '—';
      out.totalSub.textContent = '양도가액을 입력해 주세요';
      out.badge.className = 'badge warn';
      out.badge.textContent = '입력값 확인 필요';
      out.warning.hidden = false;
      out.warning.innerHTML = '<span aria-hidden="true">!</span><span>양도가액을 0원보다 크게 입력해 주세요.</span>';
      return;
    }

    if (d.exempt) {
      out.total.innerHTML = '0원';
      out.totalSub.textContent = '1세대 1주택 · 양도가액 12억원 이하 비과세';
      out.badge.className = 'badge ok';
      out.badge.textContent = '양도소득세 비과세';
    } else if (d.gain <= 0) {
      out.total.innerHTML = '0원';
      out.totalSub.textContent = '양도차익이 없어 과세 대상이 아닙니다';
      out.badge.className = 'badge warn';
      out.badge.textContent = '양도차익 0원 이하';
    } else {
      out.total.innerHTML = K.wonShort(Math.round(d.total));
      var eff = d.gain > 0 ? (d.total / d.gain) * 100 : 0;
      out.totalSub.textContent = '산출세액 ' + K.wonShort(Math.round(d.calcTax)) + ' · 양도차익 대비 ' + K.pct(eff, 1);
      out.badge.className = 'badge ok';
      out.badge.textContent = d.highPrice ? '고가주택 — 12억 초과분 안분 과세' : '과세 대상 (기본세율)';
    }

    out.gain.textContent = K.wonShort(Math.round(d.gain));
    out.taxableGain.textContent = K.wonShort(Math.round(d.taxedGain));
    out.taxableNote.textContent = d.exempt
      ? '비과세 — 과세대상 양도차익 0원'
      : d.highPrice
        ? '양도가액 12억 초과분 ' + K.pct(d.sharePct, 1) + '만 과세'
        : '양도차익 전액 과세';
    out.lthdRate.textContent = K.pct(d.lthdRate, 0) + ' — ' + d.lthdType;
    out.base.textContent = K.wonShort(Math.round(d.base));
    out.rate.textContent = d.exempt
      ? '— (비과세)'
      : K.pct(d.ratePct, 0) + (d.holdMonths < 24 ? ' (단기양도)' : ' (기본세율)');

    out.dSell.textContent = K.won(d.sell);
    out.dBuy.textContent = K.won(d.buy);
    out.dExpense.textContent = K.won(d.expense);
    out.dGain.textContent = K.won(Math.round(d.gain));
    out.dTaxableGain.textContent = K.won(Math.round(d.taxedGain));
    out.dLthd.textContent = d.exempt ? '— (비과세)' : K.won(Math.round(d.lthd)) + ' (' + K.pct(d.lthdRate, 0) + ')';
    out.dIncome.textContent = K.won(Math.round(d.income));
    out.dBase.textContent = K.won(Math.round(d.base));
    out.dCalc.textContent = K.won(Math.round(d.calcTax));
    out.dLocal.textContent = K.won(d.local);
    out.dTotal.textContent = K.won(Math.round(d.total));

    var msgs = [];
    if (d.gain <= 0) msgs.push('양도가액이 취득가액과 필요경비의 합보다 작아 양도차익이 0원 이하입니다. 입력값을 확인해 주세요.');
    if (d.oneHouse && !d.exempt && d.sell <= HIGH_PRICE && d.holdMonths < 24) msgs.push('1세대 1주택 비과세는 2년 이상 보유가 필요합니다. 현재 보유기간(' + Math.floor(d.holdMonths / 12) + '년 ' + (d.holdMonths % 12) + '개월)으로는 비과세되지 않습니다.');
    if (d.oneHouse && d.sell > HIGH_PRICE) msgs.push('양도가액이 12억원을 넘어 고가주택으로 과세됩니다. 12억원 초과분 비율(' + K.pct(d.sharePct, 1) + ')만큼의 양도차익이 과세대상입니다.');
    if (d.lthdRate === 0 && d.gain > 0) msgs.push('보유기간이 3년 미만이라 장기보유특별공제가 적용되지 않습니다.');
    if (d.oneHouse && d.lthdRate > 0 && d.lthdRate < 80 && d.liveYears < 2) msgs.push('1세대 1주택 장기보유특별공제(최대 80%)는 2년 이상 거주해야 합니다. 현재는 일반 공제율이 적용됩니다.');
    if (d.holdMonths < 24 && d.gain > 0) msgs.push('보유 2년 미만 주택은 단기양도 세율(1년 미만 70%, 1~2년 60%)이 적용됩니다.');
    if (d.gain > 0 && d.taxedGain > 0 && !d.oneHouse) msgs.push('다주택 중과(조정대상지역 2주택 +20%p, 3주택 이상 +30%p)는 반영하지 않았습니다. 2026년 5월 9일 이후 양도분은 중과 여부를 확인하세요.');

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

  var reset = document.getElementById('tt-reset');
  if (reset) reset.addEventListener('click', function () {
    var yes = document.querySelector('.seg[data-name="onehouse"] button[data-value="yes"]');
    var no = document.querySelector('.seg[data-name="onehouse"] button[data-value="no"]');
    if (yes && no) { yes.setAttribute('aria-pressed', 'false'); no.setAttribute('aria-pressed', 'true'); }
    setTimeout(function () { render(compute()); }, 0);
  });
})();

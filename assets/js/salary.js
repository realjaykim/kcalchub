/* 2026 연봉 실수령액 계산기 */
(function () {
  'use strict';
  var K = window.KCalc;

  var form = document.getElementById('sal-form');
  if (!form) return;

  /* 2026년 요율 */
  var PENSION_RATE = 0.0475;     /* 국민연금 근로자 4.75% */
  var HEALTH_RATE = 0.03595;     /* 건강보험 근로자 3.595% (총 7.19%) */
  var LTC_RATE = 0.1314;         /* 장기요양 = 건강보험료의 13.14% */
  var EMPLOY_RATE = 0.009;       /* 고용보험 실업급여 근로자 0.9% */

  /* 2026.7.1 ~ 2027.6.30 기준소득월액 상·하한 */
  var NP_MAX = 6590000;
  var NP_MIN = 410000;

  var STANDARD_CREDIT = 130000;  /* 표준세액공제 */

  var el = {
    annual: document.getElementById('annual'),
    nontax: document.getElementById('nontax'),
    dependants: document.getElementById('dependants')
  };

  var out = {
    take: document.getElementById('r-take'),
    takeSub: document.getElementById('r-take-sub'),
    badge: document.getElementById('r-badge'),
    grossM: document.getElementById('r-gross-m'),
    deductM: document.getElementById('r-deduct-m'),
    netM: document.getElementById('r-net-m'),
    netY: document.getElementById('r-net-y'),
    np: document.getElementById('r-np'),
    npNote: document.getElementById('r-np-note'),
    hi: document.getElementById('r-hi'),
    ltc: document.getElementById('r-ltc'),
    ei: document.getElementById('r-ei'),
    it: document.getElementById('r-it'),
    lt: document.getElementById('r-lt'),
    deductTotal: document.getElementById('r-deduct-total'),
    aGross: document.getElementById('a-gross'),
    aNontax: document.getElementById('a-nontax'),
    aTaxable: document.getElementById('a-taxable'),
    aWageDed: document.getElementById('a-wage-ded'),
    aWageIncome: document.getElementById('a-wage-income'),
    aPersonal: document.getElementById('a-personal'),
    aPension: document.getElementById('a-pension'),
    aHealth: document.getElementById('a-health'),
    aBase: document.getElementById('a-base'),
    aRate: document.getElementById('a-rate'),
    aCalc: document.getElementById('a-calc'),
    aCredit: document.getElementById('a-credit'),
    aStd: document.getElementById('a-std'),
    aFinal: document.getElementById('a-final'),
    aLocal: document.getElementById('a-local'),
    aTotal: document.getElementById('a-total'),
    warning: document.getElementById('r-warning')
  };

  K.bindMoneyInputs(form);

  /* 10원 단위 절사 (보험료·원천징수 실무) */
  function floor10(n) { return Math.floor(n / 10 + 1e-6) * 10; }

  /* 근로소득공제 (소득세법 제47조) */
  function earnedIncomeDeduction(gross) {
    var d;
    if (gross <= 5000000) d = gross * 0.7;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.4;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    return Math.min(d, 20000000);
  }

  /* 기본세율 8단계 (2023년 이후) */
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

  /* 근로소득세액공제 한도 (총급여 기준, 소득세법 제59조②) */
  function creditLimit(gross) {
    if (gross <= 33000000) return 740000;
    if (gross <= 70000000) return Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    if (gross <= 120000000) return Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    return Math.max(200000, 500000 - (gross - 120000000) * 0.5);
  }

  function compute() {
    var annual = K.parse(el.annual.value);
    var nontaxM = K.parse(el.nontax.value);
    var deps = Math.max(1, Number(el.dependants.value) || 1);

    var nontaxY = Math.min(nontaxM * 12, annual);
    var taxableY = Math.max(0, annual - nontaxY);
    var taxableM = taxableY / 12;

    /* 국민연금: 기준소득월액 상·하한 적용, 천원 미만 절사 */
    var npBase = Math.min(Math.max(taxableM, NP_MIN), NP_MAX);
    npBase = Math.floor(npBase / 1000) * 1000;
    var npM = floor10(npBase * PENSION_RATE);
    var hiM = floor10(taxableM * HEALTH_RATE);
    var ltcM = floor10(hiM * LTC_RATE);
    var eiM = floor10(taxableM * EMPLOY_RATE);

    /* 연간 소득세 */
    var wageDed = earnedIncomeDeduction(taxableY);
    var wageIncome = Math.max(0, taxableY - wageDed);
    var personal = 1500000 * deps;
    var pensionDed = npM * 12;
    var healthDed = (hiM + ltcM) * 12;
    var base = Math.max(0, wageIncome - personal - pensionDed - healthDed);
    var br = bracketOf(base);
    var calcTax = Math.max(0, base * br.rate - br.prog);

    var creditRaw = calcTax <= 1300000 ? calcTax * 0.55 : 715000 + (calcTax - 1300000) * 0.3;
    var credit = Math.min(creditRaw, creditLimit(taxableY));
    var stdCredit = calcTax > 0 ? STANDARD_CREDIT : 0;
    var finalTax = Math.max(0, calcTax - credit - stdCredit);
    var localTax = Math.round(finalTax * 0.1);

    var itM = floor10(finalTax / 12);
    var ltM = floor10(localTax / 12);
    var insuranceM = npM + hiM + ltcM + eiM;
    var deductM = insuranceM + itM + ltM;
    var grossM = annual / 12;

    return {
      annual: annual,
      nontaxM: nontaxM, nontaxY: nontaxY, taxableY: taxableY, taxableM: taxableM,
      npBase: npBase, npM: npM, hiM: hiM, ltcM: ltcM, eiM: eiM,
      insuranceM: insuranceM, itM: itM, ltM: ltM, deductM: deductM,
      netM: grossM - deductM, grossM: grossM,
      wageDed: wageDed, wageIncome: wageIncome, personal: personal,
      pensionDed: pensionDed, healthDed: healthDed, base: base,
      rate: br.rate, calcTax: calcTax, credit: credit, stdCredit: stdCredit,
      finalTax: finalTax, localTax: localTax, deps: deps,
      totalDeductY: insuranceM * 12 + finalTax + localTax
    };
  }

  function render(d) {
    if (!d) return;

    if (d.annual <= 0) {
      out.take.innerHTML = '—';
      out.takeSub.textContent = '연봉을 입력해 주세요';
      out.badge.className = 'badge warn';
      out.badge.textContent = '입력값 확인 필요';
      out.warning.hidden = false;
      out.warning.innerHTML = '<span aria-hidden="true">!</span><span>연봉(세전)을 0원보다 크게 입력해 주세요.</span>';
      return;
    }

    out.take.innerHTML = K.wonShort(Math.round(d.netM));
    var deductRate = d.grossM > 0 ? (d.deductM / d.grossM) * 100 : 0;
    out.takeSub.textContent = '연 실수령 ' + K.wonShort(Math.round(d.netM * 12)) + ' · 공제율 ' + K.pct(deductRate, 1);

    if (d.taxableY > 0 && d.insuranceM > 0) {
      out.badge.className = 'badge ok';
      out.badge.textContent = '4대보험 ' + K.won(d.insuranceM) + ' + 세금 ' + K.won(d.itM + d.ltM) + ' 공제';
    } else {
      out.badge.className = 'badge warn';
      out.badge.textContent = '과세 급여가 없어 보험료가 0원입니다';
    }

    out.grossM.textContent = K.won(Math.round(d.grossM));
    out.deductM.textContent = K.won(d.deductM);
    out.netM.textContent = K.won(Math.round(d.netM));
    out.netY.textContent = K.wonShort(Math.round(d.netM * 12));

    out.np.textContent = K.won(d.npM);
    out.hi.textContent = K.won(d.hiM);
    out.ltc.textContent = K.won(d.ltcM);
    out.ei.textContent = K.won(d.eiM);
    out.it.textContent = K.won(d.itM);
    out.lt.textContent = K.won(d.ltM);
    out.deductTotal.textContent = K.won(d.deductM);

    if (d.taxableM > NP_MAX || d.npBase >= NP_MAX) {
      out.npNote.textContent = '상한 659만원 적용 (4.75%)';
    } else if (d.taxableM < NP_MIN) {
      out.npNote.textContent = '하한 41만원 적용 (4.75%)';
    } else {
      out.npNote.textContent = '기준소득월액의 4.75%';
    }

    out.aGross.textContent = K.won(d.annual);
    out.aNontax.textContent = K.won(d.nontaxY);
    out.aTaxable.textContent = K.won(d.taxableY);
    out.aWageDed.textContent = K.won(Math.round(d.wageDed));
    out.aWageIncome.textContent = K.won(Math.round(d.wageIncome));
    out.aPersonal.textContent = K.won(d.personal) + ' (' + K.comma(d.deps) + '명)';
    out.aPension.textContent = K.won(d.pensionDed);
    out.aHealth.textContent = K.won(d.healthDed);
    out.aBase.textContent = K.won(Math.round(d.base));
    out.aRate.textContent = K.pct(d.rate * 100, 0);
    out.aCalc.textContent = K.won(Math.round(d.calcTax));
    out.aCredit.textContent = K.won(Math.round(d.credit));
    out.aStd.textContent = K.won(d.stdCredit);
    out.aFinal.textContent = K.won(d.finalTax);
    out.aLocal.textContent = K.won(d.localTax);
    out.aTotal.textContent = K.won(Math.round(d.totalDeductY));

    var msgs = [];
    if (d.nontaxM * 12 > d.annual) msgs.push('비과세액(연 ' + K.won(d.nontaxM * 12) + ')이 연봉보다 큽니다. 월 비과세액을 다시 확인해 주세요.');
    if (d.taxableM >= NP_MAX) msgs.push('월 과세 급여가 국민연금 상한(659만원)을 넘어 상한까지만 보험료를 계산했습니다.');
    if (d.taxableM > 0 && d.taxableM < NP_MIN) msgs.push('월 과세 급여가 국민연금 하한(41만원)보다 낮아 하한 기준으로 계산했습니다.');
    if (d.itM === 0 && d.annual > 0) msgs.push('공제 합계가 과세표준보다 커서 소득세가 0원으로 계산됐습니다. 부양가족 수와 비과세액을 확인해 보세요.');
    if (d.deps > 6) msgs.push('부양가족 수가 많으면 실제 인정 여부(나이·소득 요건)를 확인해야 합니다. 국세청 연말정산 미리보기로 검증해 보세요.');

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

  form.addEventListener('reset', function () {
    setTimeout(function () { render(compute()); }, 0);
  });
})();

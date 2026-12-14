/* 전세대출 이자 · 전월세 전환 계산기 */
(function () {
  'use strict';
  var K = window.KCalc;

  var form = document.getElementById('js-form');
  if (!form) return;

  var LEGAL_CAP = 10;      /* 법정 상한 상한선: 연 10% */
  var ADD_RATE = 2;        /* 기준금리 + 연 2% */

  var el = {
    deposit: document.getElementById('deposit'),
    loan: document.getElementById('loan'),
    rate: document.getElementById('rate'),
    mdeposit: document.getElementById('mdeposit'),
    mrent: document.getElementById('mrent'),
    baseRate: document.getElementById('base-rate'),
    opp: document.getElementById('opp')
  };

  var out = {
    interest: document.getElementById('r-interest'),
    interestSub: document.getElementById('r-interest-sub'),
    badge: document.getElementById('r-badge'),
    jeonseCost: document.getElementById('r-jeonse-cost'),
    monthlyCost: document.getElementById('r-monthly-cost'),
    diff: document.getElementById('r-diff'),
    diffYear: document.getElementById('r-diff-year'),
    conv: document.getElementById('r-conv'),
    convNote: document.getElementById('r-conv-note'),
    cap: document.getElementById('r-cap'),
    capRent: document.getElementById('r-cap-rent'),
    over: document.getElementById('r-over'),
    dDeposit: document.getElementById('d-deposit'),
    dLoan: document.getElementById('d-loan'),
    dEquity: document.getElementById('d-equity'),
    dInterest: document.getElementById('d-interest'),
    dInterestYear: document.getElementById('d-interest-year'),
    dDepositDiff: document.getElementById('d-deposit-diff'),
    dEquityCost: document.getElementById('d-equity-cost'),
    dMdepositCost: document.getElementById('d-mdeposit-cost'),
    warning: document.getElementById('r-warning')
  };

  K.bindMoneyInputs(form);

  function compute() {
    var deposit = K.parse(el.deposit.value);
    var loan = K.parse(el.loan.value);
    var rate = Number(el.rate.value) || 0;
    var mdeposit = K.parse(el.mdeposit.value);
    var mrent = K.parse(el.mrent.value);
    var baseRate = Number(el.baseRate.value) || 0;
    var opp = Number(el.opp.value) || 0;

    var interest = loan * (rate / 100) / 12;
    var equity = Math.max(0, deposit - loan);
    var equityCost = equity * (opp / 100) / 12;

    var depositDiff = deposit - mdeposit;
    var convRate = depositDiff > 0 ? (mrent * 12 / depositDiff) * 100 : NaN;
    var capRate = Math.min(LEGAL_CAP, baseRate + ADD_RATE);
    var capRent = depositDiff > 0 ? depositDiff * (capRate / 100) / 12 : 0;
    var overRent = mrent - capRent;

    var jeonseCost = interest + equityCost;
    var monthlyCost = mrent + mdeposit * (opp / 100) / 12;
    var diff = monthlyCost - jeonseCost;

    return {
      deposit: deposit, loan: loan, rate: rate,
      mdeposit: mdeposit, mrent: mrent, baseRate: baseRate, opp: opp,
      interest: interest, interestYear: interest * 12, equity: equity, equityCost: equityCost,
      depositDiff: depositDiff, convRate: convRate, capRate: capRate, capRent: capRent, overRent: overRent,
      jeonseCost: jeonseCost, monthlyCost: monthlyCost, diff: diff
    };
  }

  function render(d) {
    if (!d) return;

    if (d.deposit <= 0) {
      out.interest.innerHTML = '—';
      out.interestSub.textContent = '전세보증금을 입력해 주세요';
      out.badge.className = 'badge warn';
      out.badge.textContent = '입력값 확인 필요';
      out.warning.hidden = false;
      out.warning.innerHTML = '<span aria-hidden="true">!</span><span>전세보증금을 0원보다 크게 입력해 주세요.</span>';
      return;
    }

    out.interest.innerHTML = K.won(Math.round(d.interest));
    out.interestSub.textContent = '연 ' + K.won(Math.round(d.interestYear)) + ' · 대출 ' + K.wonShort(d.loan) + (d.rate > 0 ? ' 연 ' + K.pct(d.rate, 2) : '');

    if (d.diff > 0) {
      out.badge.className = 'badge ok';
      out.badge.textContent = '전세가 월 ' + K.won(Math.round(d.diff)) + ' 유리';
    } else if (d.diff < 0) {
      out.badge.className = 'badge warn';
      out.badge.textContent = '월세가 월 ' + K.won(Math.round(-d.diff)) + ' 유리';
    } else {
      out.badge.className = 'badge ok';
      out.badge.textContent = '두 조건의 월비용이 같습니다';
    }

    out.jeonseCost.textContent = K.won(Math.round(d.jeonseCost));
    out.monthlyCost.textContent = K.won(Math.round(d.monthlyCost));
    out.diff.textContent = (d.diff >= 0 ? '전세 유리 ' : '월세 유리 ') + K.won(Math.abs(Math.round(d.diff)));
    out.diffYear.textContent = K.won(Math.abs(Math.round(d.diff * 12)));

    if (isNaN(d.convRate)) {
      out.conv.textContent = '—';
      out.convNote.textContent = '전세보증금이 월세보증금보다 커야 계산됩니다';
    } else {
      out.conv.textContent = K.pct(d.convRate, 2);
      out.convNote.textContent = '월세 ' + K.won(d.mrent) + ' × 12 ÷ 보증금 차액 ' + K.wonShort(d.depositDiff);
    }
    out.cap.textContent = K.pct(d.capRate, 2) + ' (기준금리 ' + K.pct(d.baseRate, 2) + ' + 2%)';
    out.capRent.textContent = K.won(Math.round(d.capRent));

    if (isNaN(d.convRate)) {
      out.over.textContent = '—';
      out.over.style.color = '';
    } else if (d.convRate > d.capRate) {
      out.over.textContent = '상한 초과 — 월 ' + K.won(Math.round(d.overRent)) + ' 초과';
      out.over.style.color = 'var(--danger)';
    } else {
      out.over.textContent = '상한 이내 (' + K.pct(d.capRate - d.convRate, 2) + ' 여유)';
      out.over.style.color = 'var(--ok)';
    }

    out.dDeposit.textContent = K.won(d.deposit);
    out.dLoan.textContent = K.won(d.loan);
    out.dEquity.textContent = K.won(d.equity);
    out.dInterest.textContent = K.won(Math.round(d.interest));
    out.dInterestYear.textContent = K.won(Math.round(d.interestYear));
    out.dDepositDiff.textContent = d.depositDiff >= 0 ? K.won(d.depositDiff) : '−' + K.won(Math.abs(d.depositDiff));
    out.dEquityCost.textContent = K.won(Math.round(d.equityCost)) + ' (' + K.pct(d.opp, 1) + ')';
    out.dMdepositCost.textContent = K.won(Math.round(d.mdeposit * (d.opp / 100) / 12));

    var msgs = [];
    if (d.loan > d.deposit) msgs.push('대출금액이 전세보증금보다 큽니다. 입력값을 확인해 주세요.');
    if (d.depositDiff <= 0) msgs.push('전세보증금이 월세보증금보다 크지 않아 전월세전환율을 계산할 수 없습니다.');
    if (!isNaN(d.convRate) && d.convRate > d.capRate) msgs.push('적용 전환율 ' + K.pct(d.convRate, 2) + '이 법정 상한 ' + K.pct(d.capRate, 2) + '을 넘습니다. 상한 기준 월세는 ' + K.won(Math.round(d.capRent)) + '이라 초과분 ' + K.won(Math.round(d.overRent)) + '은 효력이 다툼의 대상이 될 수 있습니다.');
    if (d.rate >= 8) msgs.push('대출금리가 연 ' + K.pct(d.rate, 2) + '로 높습니다. 실제 적용 금리와 보증료를 다시 확인해 주세요.');
    if (d.opp > d.rate + 2 && d.loan > 0) msgs.push('기회비용률이 대출금리보다 훨씬 높습니다. 자기자금을 운용할 확실한 수익률이 없다면 대출금리와 비슷하게 두는 편이 비교가 안정됩니다.');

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

/* 부동산 중개보수(복비) 계산기 */
(function () {
  'use strict';
  var K = window.KCalc;

  var form = document.getElementById('bf-form');
  if (!form) return;

  /* 공인중개사법 시행규칙 별표 1 (2021.10.19 시행) */
  var HOUSE_SALE = [
    { upTo: 50000000, rate: 0.6, cap: 250000, band: '5천만원 미만' },
    { upTo: 200000000, rate: 0.5, cap: 800000, band: '5천만원 이상 ~ 2억원 미만' },
    { upTo: 900000000, rate: 0.4, cap: 0, band: '2억원 이상 ~ 9억원 미만' },
    { upTo: 1200000000, rate: 0.5, cap: 0, band: '9억원 이상 ~ 12억원 미만' },
    { upTo: 1500000000, rate: 0.6, cap: 0, band: '12억원 이상 ~ 15억원 미만' },
    { upTo: Infinity, rate: 0.7, cap: 0, band: '15억원 이상' }
  ];
  var HOUSE_RENT = [
    { upTo: 50000000, rate: 0.5, cap: 200000, band: '5천만원 미만' },
    { upTo: 100000000, rate: 0.4, cap: 300000, band: '5천만원 이상 ~ 1억원 미만' },
    { upTo: 600000000, rate: 0.3, cap: 0, band: '1억원 이상 ~ 6억원 미만' },
    { upTo: 1200000000, rate: 0.4, cap: 0, band: '6억원 이상 ~ 12억원 미만' },
    { upTo: 1500000000, rate: 0.5, cap: 0, band: '12억원 이상 ~ 15억원 미만' },
    { upTo: Infinity, rate: 0.6, cap: 0, band: '15억원 이상' }
  ];

  var el = {
    amount: document.getElementById('amount'),
    mrent: document.getElementById('mrent')
  };

  var out = {
    total: document.getElementById('r-total'),
    totalSub: document.getElementById('r-total-sub'),
    badge: document.getElementById('r-badge'),
    dAmount: document.getElementById('d-amount'),
    dBand: document.getElementById('d-band'),
    dRate: document.getElementById('d-rate'),
    dCap: document.getElementById('d-cap'),
    dFee: document.getElementById('d-fee'),
    dVat: document.getElementById('d-vat'),
    dTotal: document.getElementById('d-total'),
    dEff: document.getElementById('d-eff'),
    warning: document.getElementById('r-warning'),
    amountLabel: document.getElementById('amount-label'),
    amountHint: document.getElementById('amount-hint')
  };

  K.bindMoneyInputs(form);
  K.bindSegments('.seg', function () { render(compute()); });

  function pickBand(table, amount) {
    for (var i = 0; i < table.length; i++) {
      if (amount < table[i].upTo) return table[i];
    }
    return table[table.length - 1];
  }

  function compute() {
    var asset = K.segValue('.seg[data-name="asset"]') || 'house';
    var deal = K.segValue('.seg[data-name="deal"]') || 'sale';
    var vatKind = K.segValue('.seg[data-name="vat"]') || 'general';
    var base = K.parse(el.amount.value);
    var mrent = K.parse(el.mrent.value);

    /* 임대차 거래금액: 보증금 + 월세×100, 5천만원 미만이면 월세×70 */
    var amount = base;
    var converted = false;
    if (deal === 'rent' && mrent > 0) {
      converted = true;
      amount = base + mrent * 100;
      if (amount < 50000000) amount = base + mrent * 70;
    }

    var band = null;
    var rate;
    var cap = 0;
    var negotiable = false;

    if (asset === 'house') {
      band = pickBand(deal === 'sale' ? HOUSE_SALE : HOUSE_RENT, amount);
      rate = band.rate;
      cap = band.cap;
    } else if (asset === 'officetel') {
      rate = deal === 'sale' ? 0.5 : 0.4;
      band = { band: deal === 'sale' ? '오피스텔 매매·교환 (85㎡ 이하)' : '오피스텔 임대차 (85㎡ 이하)' };
    } else {
      rate = 0.9;
      negotiable = true;
      band = { band: '주택 외 (0.9% 이내 협의)' };
    }

    var raw = amount * (rate / 100);
    var fee = cap > 0 ? Math.min(raw, cap) : raw;
    var vatRate = vatKind === 'general' ? 10 : vatKind === 'simple' ? 4 : 0;
    var vat = fee * (vatRate / 100);

    return {
      asset: asset, deal: deal, vatKind: vatKind, vatRate: vatRate,
      base: base, mrent: mrent, amount: amount, converted: converted,
      band: band.band, rate: rate, cap: cap, capped: cap > 0 && raw > cap,
      raw: raw, fee: fee, vat: vat, total: fee + vat, negotiable: negotiable
    };
  }

  function render(d) {
    if (!d) return;

    if (d.deal === 'rent') {
      out.amountLabel.textContent = '(보증금)';
      out.amountHint.textContent = '보증금. 월세가 있으면 거래금액을 보증금 + (월세 × 100)으로 환산합니다.';
    } else {
      out.amountLabel.textContent = '(매매가)';
      out.amountHint.textContent = '매매 계약 금액. 임대차라면 보증금을 넣습니다.';
    }

    if (d.amount <= 0) {
      out.total.innerHTML = '—';
      out.totalSub.textContent = '거래금액을 입력해 주세요';
      out.badge.className = 'badge warn';
      out.badge.textContent = '입력값 확인 필요';
      out.warning.hidden = false;
      out.warning.innerHTML = '<span aria-hidden="true">!</span><span>거래금액(또는 보증금)을 0원보다 크게 입력해 주세요.</span>';
      return;
    }

    out.total.innerHTML = K.won(Math.round(d.total));
    out.totalSub.textContent = '공급가 ' + K.won(Math.round(d.fee)) + ' · 부가세 ' + (d.vatRate ? K.pct(d.vatRate, 0) + ' ' + K.won(Math.round(d.vat)) : '없음');
    out.badge.className = d.negotiable ? 'badge warn' : 'badge ok';
    out.badge.textContent = d.negotiable
      ? '주택 외 — 0.9% 이내 협의'
      : '상한요율 ' + K.pct(d.rate, 1) + (d.capped ? ' · 한도액 적용' : '');

    out.dAmount.textContent = K.won(Math.round(d.amount)) + (d.converted ? ' (보증금 ' + K.wonShort(d.base) + ' + 월세 환산)' : '');
    out.dBand.textContent = d.band;
    out.dRate.textContent = K.pct(d.rate, 1);
    out.dCap.textContent = d.cap > 0 ? K.won(d.cap) : (d.negotiable ? '없음 (협의)' : '없음');
    out.dFee.textContent = K.won(Math.round(d.fee));
    out.dVat.textContent = d.vatRate ? K.pct(d.vatRate, 0) + ' · ' + K.won(Math.round(d.vat)) : '없음';
    out.dTotal.textContent = K.won(Math.round(d.total));
    out.dEff.textContent = K.pct((d.total / d.amount) * 100, 3);

    var msgs = [];
    if (d.capped) msgs.push('상한요율로 계산한 금액(' + K.won(Math.round(d.raw)) + ')이 한도액을 넘어 한도액 ' + K.won(d.cap) + '이 적용되었습니다.');
    if (d.negotiable) msgs.push('토지·상가는 법정 상한요율이 0.9% 이내 협의입니다. 0.9%는 협의의 상한선일 뿐 자동 적용되는 요율이 아닙니다.');
    if (d.asset === 'officetel') msgs.push('오피스텔 요율은 전용 85㎡ 이하이면서 입식 부엌·수세식 화장실·목욕시설을 갖춘 경우에만 적용됩니다. 요건을 갖추지 못하면 0.9% 이내 협의입니다.');
    if (d.deal === 'sale' && d.mrent > 0) msgs.push('매매에서는 월세 입력이 거래금액에 반영되지 않습니다. 임대차를 선택했는지 확인해 주세요.');
    if (d.converted && d.base + d.mrent * 100 >= 50000000 && d.base + d.mrent * 70 < 50000000) msgs.push('월세 환산액이 5천만원을 넘어 월세 × 100을 적용했습니다. 5천만원 미만이면 월세 × 70으로 다시 계산합니다.');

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

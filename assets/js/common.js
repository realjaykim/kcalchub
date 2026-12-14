/* KCalcHub 공용 스크립트 */
(function () {
  'use strict';

  var KCalc = window.KCalc || {};
  window.KCalc = KCalc;

  KCalc.num = function (v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  };

  /* "1,234,000" / "1234000" / "123.4" -> number */
  KCalc.parse = function (str) {
    if (typeof str === 'number') return isFinite(str) ? str : 0;
    if (!str) return 0;
    var cleaned = String(str).replace(/[^0-9.\-]/g, '');
    var n = parseFloat(cleaned);
    return isFinite(n) ? n : 0;
  };

  KCalc.comma = function (n, digits) {
    var d = typeof digits === 'number' ? digits : 0;
    var num = Number(n);
    if (!isFinite(num)) num = 0;
    return num.toLocaleString('ko-KR', {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
  };

  KCalc.won = function (n) {
    return KCalc.comma(Math.round(n)) + '원';
  };

  /* 큰 금액을 만원 단위 요약으로 (예: 1억 2,345만원) */
  KCalc.wonShort = function (n) {
    var v = Math.round(Number(n) || 0);
    var eok = Math.floor(v / 100000000);
    var man = Math.round((v % 100000000) / 10000);
    if (eok > 0) return eok + '억 ' + (man > 0 ? KCalc.comma(man) + '만' : '') + '원';
    return KCalc.comma(v) + '원';
  };

  KCalc.pct = function (n, digits) {
    var d = typeof digits === 'number' ? digits : 1;
    return KCalc.comma(Number(n) || 0, d) + '%';
  };

  KCalc.clamp = function (n, min, max) {
    return Math.min(Math.max(n, min), max);
  };

  /* 원 단위 입력칸에 천 단위 콤마를 붙이고 숫자만 남김 */
  KCalc.bindMoneyInputs = function (root) {
    var scope = root || document;
    var inputs = scope.querySelectorAll('input[data-money]');
    Array.prototype.forEach.call(inputs, function (el) {
      var format = function () {
        var raw = el.value.replace(/[^0-9]/g, '');
        if (raw === '') { el.value = ''; return; }
        raw = String(parseInt(raw, 10));
        el.value = KCalc.comma(parseInt(raw, 10));
      };
      el.addEventListener('input', format);
      el.addEventListener('blur', format);
      if (el.value) format();
    });
  };

  /* 입력이 바뀌면 자동 계산 */
  KCalc.autoCalc = function (root, fn) {
    var scope = root || document;
    var timer = null;
    var trigger = function () {
      clearTimeout(timer);
      timer = setTimeout(fn, 60);
    };
    scope.addEventListener('input', trigger);
    scope.addEventListener('change', trigger);
    scope.addEventListener('submit', function (e) { e.preventDefault(); fn(); });
    fn();
  };

  KCalc.qs = function (name) {
    return new URLSearchParams(window.location.search).get(name);
  };

  /* 허브 검색·필터 */
  KCalc.initHub = function () {
    var search = document.getElementById('hub-search');
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-tool]'));
    var chips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-filter]'));
    var empty = document.getElementById('hub-empty');
    var count = document.getElementById('hub-count');
    if (!cards.length) return;

    var state = { q: '', cat: 'all' };

    function apply() {
      var shown = 0;
      cards.forEach(function (card) {
        var hay = (card.getAttribute('data-keywords') || '') + ' ' + card.textContent;
        var okQ = !state.q || hay.toLowerCase().indexOf(state.q) !== -1;
        var okC = state.cat === 'all' || (card.getAttribute('data-cat') || '').split(' ').indexOf(state.cat) !== -1;
        var visible = okQ && okC;
        card.style.display = visible ? '' : 'none';
        if (visible) shown++;
      });
      /* 분류 블록: 보이는 계산기가 없는 묶음은 접는다 */
      Array.prototype.forEach.call(document.querySelectorAll('.dir-group'), function (group) {
        var rows = group.querySelectorAll('[data-tool]');
        if (!rows.length) {
          /* 준비 중 묶음은 검색·분류를 쓰는 동안 감춘다 */
          group.hidden = !!(state.q || state.cat !== 'all');
          return;
        }
        var any = Array.prototype.some.call(rows, function (r) { return r.style.display !== 'none'; });
        group.hidden = !any;
      });
      if (empty) empty.style.display = shown ? 'none' : 'block';
      if (count) count.textContent = shown + '개 도구';
    }

    if (search) {
      search.addEventListener('input', function () {
        state.q = search.value.trim().toLowerCase();
        apply();
      });
      var q = KCalc.qs('q');
      if (q) { search.value = q; state.q = q.toLowerCase(); }
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        chip.setAttribute('aria-pressed', 'true');
        state.cat = chip.getAttribute('data-filter');
        apply();
      });
    });

    apply();
  };

  /* 세그먼트 버튼 (상환방식 등) */
  KCalc.bindSegments = function (selector, onChange) {
    var groups = document.querySelectorAll(selector);
    Array.prototype.forEach.call(groups, function (group) {
      var buttons = group.querySelectorAll('button');
      Array.prototype.forEach.call(buttons, function (btn) {
        btn.addEventListener('click', function () {
          Array.prototype.forEach.call(buttons, function (b) { b.setAttribute('aria-pressed', 'false'); });
          btn.setAttribute('aria-pressed', 'true');
          if (onChange) onChange(group.getAttribute('data-name'), btn.getAttribute('data-value'));
        });
      });
    });
  };

  KCalc.segValue = function (groupSelector) {
    var group = document.querySelector(groupSelector);
    if (!group) return null;
    var active = group.querySelector('button[aria-pressed="true"]');
    return active ? active.getAttribute('data-value') : null;
  };
})();

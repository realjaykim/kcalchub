/* 방문자 수 카운터 — Abacus 무료 카운터 API (https://abacus.jasoncameron.dev)
   푸터의 [data-visitor-counter] 요소에 오늘(KST 날짜 기준) · 전체 방문자 수를 채운다.
   같은 브라우저 세션에서는 하루 한 번만 hit 하고, 이후에는 get 으로 읽는다. */
(function () {
  'use strict';

  var API = 'https://abacus.jasoncameron.dev';
  var widgets = document.querySelectorAll('[data-visitor-counter]');
  if (!widgets.length) return;

  function kstDateKey() {
    var kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    var m = kst.getUTCMonth() + 1;
    var d = kst.getUTCDate();
    return String(kst.getUTCFullYear()) + (m < 10 ? '0' : '') + m + (d < 10 ? '0' : '') + d;
  }

  function request(kind, ns, key) {
    var url = API + '/' + kind + '/' + encodeURIComponent(ns) + '/' + encodeURIComponent(key);
    return fetch(url, { cache: 'no-store' })
      .then(function (res) {
        if (res.status === 404 && kind === 'get') return { value: 0 };
        if (!res.ok) throw new Error('counter ' + res.status);
        return res.json();
      })
      .then(function (data) {
        var n = Number(data && data.value);
        if (!isFinite(n)) throw new Error('bad counter value');
        return n;
      });
  }

  function readFlag(key) {
    try { return window.sessionStorage.getItem(key); } catch (e) { return null; }
  }
  function writeFlag(key, val) {
    try { window.sessionStorage.setItem(key, val); } catch (e) {}
  }

  Array.prototype.forEach.call(widgets, function (el) {
    var ns = el.getAttribute('data-ns') || 'kcalchub';
    var locale = el.getAttribute('data-locale') || 'ko-KR';
    var today = kstDateKey();
    var flagKey = 'vc-hit:' + ns + ':' + today;
    var firstHit = readFlag(flagKey) !== today;
    var kind = firstHit ? 'hit' : 'get';

    Promise.all([
      request(kind, ns, 'visits-' + today),
      request(kind, ns, 'visits')
    ]).then(function (vals) {
      if (firstHit) writeFlag(flagKey, today);
      var te = el.querySelector('[data-vc-today]');
      var tt = el.querySelector('[data-vc-total]');
      if (te) te.textContent = vals[0].toLocaleString(locale);
      if (tt) tt.textContent = vals[1].toLocaleString(locale);
      el.hidden = false;
    }).catch(function () {
      /* API 실패 시에는 위젯을 조용히 숨긴다 */
      el.hidden = true;
    });
  });
})();

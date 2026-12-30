/* CalcDesk — shared site chrome helpers: toast, copy, download, home search/filter. */
(function () {
  'use strict';
  var toastEl = null, toastTimer = null;

  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 1900);
  }

  function copyFallback(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) done(); else toast('Could not copy — select the text and press Ctrl+C');
    } catch (e) {
      toast('Could not copy — select the text and press Ctrl+C');
    }
  }

  function copyText(text, okMsg) {
    function done() { toast(okMsg || 'Copied to clipboard'); }
    if (window.navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { copyFallback(text, done); });
    } else {
      copyFallback(text, done);
    }
  }

  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  window.CalcDeskUI = { toast: toast, copyText: copyText, download: download };

  /* ---------- Home page: live search + category chips ---------- */
  function initHome() {
    var input = document.getElementById('tool-search');
    if (!input) return;
    var chips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-cat]'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('#tool-grid .tool-card'));
    var empty = document.getElementById('empty-state');
    var count = document.getElementById('result-count');
    var activeCat = 'all';

    function apply() {
      var q = input.value.trim().toLowerCase();
      var terms = q ? q.split(/\s+/) : [];
      var shown = 0;
      cards.forEach(function (card) {
        var cat = card.getAttribute('data-cat');
        var text = (card.getAttribute('data-search') || '').toLowerCase();
        var okCat = activeCat === 'all' || cat === activeCat;
        var okQ = terms.every(function (t) { return text.indexOf(t) !== -1; });
        var show = okCat && okQ;
        card.style.display = show ? '' : 'none';
        if (show) shown++;
      });
      if (empty) empty.classList.toggle('is-visible', shown === 0);
      if (count) count.textContent = shown + ' of ' + cards.length + ' tools';
    }

    input.addEventListener('input', apply);
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        activeCat = chip.getAttribute('data-cat') || 'all';
        chips.forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        apply();
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement !== input) {
        var tag = (document.activeElement && document.activeElement.tagName) || '';
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          input.focus();
        }
      }
    });
    apply();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initHome);
  else initHome();
})();

/* CalcDesk — DOM wiring & UI for the 10 tools. Depends on tools_core.js and app.js. */
(function () {
  'use strict';
  var C = window.CalcDeskCore;
  var U = window.CalcDeskUI || { toast: function () {}, copyText: function () {}, download: function () {} };
  var UI = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function money(x, d) {
    if (x == null || !isFinite(x)) return '—';
    if (d === undefined) d = 2;
    var n = Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (x < 0 ? '-$' : '$') + n;
  }
  function moneyAuto(x) {
    if (x == null || !isFinite(x)) return '—';
    return Math.abs(x) >= 1000 ? money(x, 0) : money(x, 2);
  }
  function pct(x, d) {
    if (x == null || !isFinite(x)) return '—';
    if (d === undefined) d = 1;
    return x.toFixed(d) + '%';
  }
  function mult(x, d) {
    if (x == null || !isFinite(x)) return '—';
    if (d === undefined) d = 2;
    return x.toFixed(d) + 'x';
  }
  function int(x) {
    if (x == null || !isFinite(x)) return '—';
    return Math.round(x).toLocaleString('en-US');
  }
  function fmtBytes(n) {
    if (n == null || !isFinite(n)) return '—';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }
  function fmtDuration(min) {
    if (min == null || !isFinite(min) || min <= 0) return '0 sec';
    var totalSec = Math.round(min * 60);
    if (totalSec < 60) return totalSec + ' sec';
    var m = Math.floor(totalSec / 60), s = totalSec % 60;
    return s ? m + ' min ' + s + ' sec' : m + ' min';
  }
  function setStatus(el, type, msg) {
    if (!el) return;
    if (!msg) { el.className = 'status'; el.textContent = ''; return; }
    el.className = 'status is-visible is-' + type;
    el.textContent = msg;
  }
  function setText(id, v) { var el = $(id); if (el) el.textContent = v; }
  function dashAll(ids) { ids.forEach(function (id) { setText(id, '—'); }); }
  function on(root, evt, fn) { root.addEventListener(evt, fn); }

  /* =====================================================================
     1. Freelance Hourly Rate Calculator
     ===================================================================== */
  UI['freelance-hourly-rate-calculator'] = function (mount) {
    mount.innerHTML =
      '<div class="tool-layout">' +
        '<section class="card" aria-label="Rate inputs">' +
          '<h2 class="card-title">Your numbers</h2>' +
          '<div class="field-row">' +
            '<div class="field"><label for="fh-income">Take-home pay target <span class="hint">per year</span></label><div class="input-wrap has-left"><span class="affix left">$</span><input id="fh-income" type="number" inputmode="decimal" min="0" step="1000" value="60000"></div></div>' +
            '<div class="field"><label for="fh-expenses">Business expenses <span class="hint">per year</span></label><div class="input-wrap has-left"><span class="affix left">$</span><input id="fh-expenses" type="number" inputmode="decimal" min="0" step="500" value="6000"></div></div>' +
          '</div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="fh-tax">Tax rate <span class="hint">income + self-employment</span></label><div class="input-wrap has-right"><input id="fh-tax" type="number" inputmode="decimal" min="0" max="99" step="1" value="25"><span class="affix right">%</span></div></div>' +
            '<div class="field"><label for="fh-hours">Billable hours <span class="hint">per week</span></label><input id="fh-hours" type="number" inputmode="decimal" min="1" max="168" step="1" value="25"></div>' +
          '</div>' +
          '<div class="field"><label for="fh-weeks">Working weeks per year <span class="hint">after vacation &amp; holidays</span></label><input id="fh-weeks" type="number" inputmode="decimal" min="1" max="52" step="1" value="48"></div>' +
          '<p class="status is-bad" id="fh-error"></p>' +
        '</section>' +
        '<section class="card results-panel" aria-live="polite">' +
          '<h2 class="card-title">Your rate</h2>' +
          '<div class="result-primary"><div class="k">Recommended hourly rate</div><div class="v" id="fh-hourly">—</div><div class="sub" id="fh-sub"></div></div>' +
          '<div class="result-grid">' +
            '<div class="result-item"><div class="k">Day rate (8 h)</div><div class="v" id="fh-day">—</div></div>' +
            '<div class="result-item"><div class="k">Weekly revenue</div><div class="v" id="fh-week">—</div></div>' +
            '<div class="result-item"><div class="k">Monthly revenue</div><div class="v" id="fh-month">—</div></div>' +
            '<div class="result-item"><div class="k">Annual revenue</div><div class="v" id="fh-year">—</div></div>' +
          '</div>' +
          '<div class="table-card table-scroll"><table class="data-table"><tbody>' +
            '<tr><td>Take-home target</td><td class="num" id="fh-r-income">—</td></tr>' +
            '<tr><td>Taxes to set aside</td><td class="num" id="fh-r-tax">—</td></tr>' +
            '<tr><td>Business expenses</td><td class="num" id="fh-r-exp">—</td></tr>' +
            '<tr><td><strong>Revenue you must earn</strong></td><td class="num"><strong id="fh-r-rev">—</strong></td></tr>' +
            '<tr><td>Billable hours per year</td><td class="num" id="fh-r-hours">—</td></tr>' +
          '</tbody></table></div>' +
        '</section>' +
      '</div>';

    var outIds = ['fh-hourly', 'fh-day', 'fh-week', 'fh-month', 'fh-year', 'fh-r-income', 'fh-r-tax', 'fh-r-exp', 'fh-r-rev', 'fh-r-hours', 'fh-sub'];
    function calc() {
      var r = C.freelanceHourlyRate({
        income: $('fh-income').value, expenses: $('fh-expenses').value, taxRate: $('fh-tax').value,
        hoursPerWeek: $('fh-hours').value, weeksPerYear: $('fh-weeks').value
      });
      if (!r.ok) { setStatus($('fh-error'), 'bad', r.error); dashAll(outIds); return; }
      setStatus($('fh-error'), '', '');
      setText('fh-hourly', money(r.hourly));
      setText('fh-sub', 'Based on ' + int(r.billableHours) + ' billable hours a year.');
      setText('fh-day', money(r.dayRate));
      setText('fh-week', money(r.weekly));
      setText('fh-month', money(r.monthly, 0));
      setText('fh-year', money(r.annual, 0));
      setText('fh-r-income', money(C.num($('fh-income').value), 0));
      setText('fh-r-tax', money(r.taxReserve, 0));
      setText('fh-r-exp', money(C.num($('fh-expenses').value), 0));
      setText('fh-r-rev', money(r.requiredRevenue, 0));
      setText('fh-r-hours', int(r.billableHours));
    }
    on(mount, 'input', calc);
    calc();
  };

  /* =====================================================================
     2. SaaS MRR / ARR & Churn Calculator
     ===================================================================== */
  UI['saas-mrr-arr-churn-calculator'] = function (mount) {
    mount.innerHTML =
      '<div class="tool-layout">' +
        '<section class="card" aria-label="Subscription inputs">' +
          '<h2 class="card-title">Subscription metrics</h2>' +
          '<div class="field"><label for="sa-mrr">Current MRR <span class="hint">monthly recurring revenue</span></label><div class="input-wrap has-left"><span class="affix left">$</span><input id="sa-mrr" type="number" inputmode="decimal" min="0" step="100" value="10000"></div></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="sa-new">New MRR <span class="hint">per month</span></label><div class="input-wrap has-left"><span class="affix left">$</span><input id="sa-new" type="number" inputmode="decimal" min="0" step="50" value="1000"></div></div>' +
            '<div class="field"><label for="sa-exp">Expansion MRR <span class="hint">per month</span></label><div class="input-wrap has-left"><span class="affix left">$</span><input id="sa-exp" type="number" inputmode="decimal" min="0" step="50" value="200"></div></div>' +
          '</div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="sa-churn">Churned MRR <span class="hint">per month</span></label><div class="input-wrap has-left"><span class="affix left">$</span><input id="sa-churn" type="number" inputmode="decimal" min="0" step="50" value="500"></div></div>' +
            '<div class="field"><label for="sa-months">Projection window</label><select id="sa-months"><option value="6">6 months</option><option value="12" selected>12 months</option><option value="24">24 months</option><option value="36">36 months</option></select></div>' +
          '</div>' +
          '<p class="status is-bad" id="sa-error"></p>' +
        '</section>' +
        '<section class="card results-panel" aria-live="polite">' +
          '<h2 class="card-title">Results</h2>' +
          '<div class="result-primary"><div class="k" id="sa-pk">Projected MRR in 12 months</div><div class="v" id="sa-pmrr">—</div><div class="sub" id="sa-pmrr-sub"></div></div>' +
          '<div class="result-grid">' +
            '<div class="result-item"><div class="k">Current ARR</div><div class="v" id="sa-arr">—</div></div>' +
            '<div class="result-item"><div class="k">Net new MRR / month</div><div class="v" id="sa-net">—</div></div>' +
            '<div class="result-item"><div class="k">Monthly churn rate</div><div class="v" id="sa-churnrate">—</div></div>' +
            '<div class="result-item"><div class="k">Monthly net growth</div><div class="v" id="sa-growth">—</div></div>' +
            '<div class="result-item"><div class="k">Projected ARR</div><div class="v" id="sa-parr">—</div></div>' +
            '<div class="result-item"><div class="k">ARR added</div><div class="v" id="sa-added">—</div></div>' +
          '</div>' +
          '<div class="table-card table-scroll"><table class="data-table"><thead><tr><th>Milestone</th><th class="num">MRR</th><th class="num">ARR</th></tr></thead><tbody id="sa-rows"></tbody></table></div>' +
        '</section>' +
      '</div>';
    var outIds = ['sa-pmrr', 'sa-pmrr-sub', 'sa-arr', 'sa-net', 'sa-churnrate', 'sa-growth', 'sa-parr', 'sa-added'];
    function calc() {
      var r = C.saasMetrics({ mrr: $('sa-mrr').value, newMrr: $('sa-new').value, expansion: $('sa-exp').value, churned: $('sa-churn').value, months: $('sa-months').value });
      if (!r.ok) { setStatus($('sa-error'), 'bad', r.error); dashAll(outIds); $('sa-rows').innerHTML = ''; return; }
      setStatus($('sa-error'), '', '');
      setText('sa-pk', 'Projected MRR in ' + r.months + ' months');
      setText('sa-pmrr', moneyAuto(r.projectedMrr));
      setText('sa-pmrr-sub', 'ARR at that point: ' + moneyAuto(r.projectedArr));
      setText('sa-arr', moneyAuto(r.arr));
      setText('sa-net', moneyAuto(r.netNew));
      setText('sa-churnrate', pct(r.churnRatePct, 2));
      setText('sa-growth', pct(r.growthRatePct, 2));
      setText('sa-parr', moneyAuto(r.projectedArr));
      setText('sa-added', moneyAuto(r.arrAdded));
      $('sa-rows').innerHTML = r.milestones.map(function (m) {
        return '<tr><td>Month ' + m.month + '</td><td class="num">' + moneyAuto(m.mrr) + '</td><td class="num">' + moneyAuto(m.arr) + '</td></tr>';
      }).join('');
    }
    on(mount, 'input', calc);
    on(mount, 'change', calc);
    calc();
  };

  /* =====================================================================
     3. E-commerce Profit Margin & ROAS Calculator
     ===================================================================== */
  UI['ecommerce-profit-margin-roas-calculator'] = function (mount) {
    mount.innerHTML =
      '<div class="tool-layout">' +
        '<section class="card" aria-label="Order economics inputs">' +
          '<h2 class="card-title">Order economics</h2>' +
          '<div class="field-row">' +
            '<div class="field"><label for="ec-price">Sale price</label><div class="input-wrap has-left"><span class="affix left">$</span><input id="ec-price" type="number" inputmode="decimal" min="0" step="1" value="50"></div></div>' +
            '<div class="field"><label for="ec-cost">Product cost</label><div class="input-wrap has-left"><span class="affix left">$</span><input id="ec-cost" type="number" inputmode="decimal" min="0" step="0.5" value="15"></div></div>' +
          '</div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="ec-ship">Shipping cost <span class="hint">per order</span></label><div class="input-wrap has-left"><span class="affix left">$</span><input id="ec-ship" type="number" inputmode="decimal" min="0" step="0.5" value="5"></div></div>' +
            '<div class="field"><label for="ec-fee">Marketplace / payment fee</label><div class="input-wrap has-right"><input id="ec-fee" type="number" inputmode="decimal" min="0" step="0.1" value="3"><span class="affix right">%</span></div></div>' +
          '</div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="ec-fixed">Fixed fee per order</label><div class="input-wrap has-left"><span class="affix left">$</span><input id="ec-fixed" type="number" inputmode="decimal" min="0" step="0.05" value="0.30"></div></div>' +
            '<div class="field"><label for="ec-ad">Ad spend per sale</label><div class="input-wrap has-left"><span class="affix left">$</span><input id="ec-ad" type="number" inputmode="decimal" min="0" step="1" value="12"></div></div>' +
          '</div>' +
          '<p class="status is-bad" id="ec-error"></p>' +
        '</section>' +
        '<section class="card results-panel" aria-live="polite">' +
          '<h2 class="card-title">Profit per sale</h2>' +
          '<div class="result-primary is-ok" id="ec-primary"><div class="k">Net profit per sale</div><div class="v" id="ec-net">—</div><div class="sub" id="ec-net-sub"></div></div>' +
          '<div class="result-grid">' +
            '<div class="result-item"><div class="k">Margin before ads</div><div class="v" id="ec-margin">—</div></div>' +
            '<div class="result-item"><div class="k">Net margin</div><div class="v" id="ec-netmargin">—</div></div>' +
            '<div class="result-item"><div class="k">Break-even ROAS</div><div class="v" id="ec-beroas">—</div></div>' +
            '<div class="result-item"><div class="k">Your ROAS</div><div class="v" id="ec-roas">—</div></div>' +
            '<div class="result-item"><div class="k">Max cost per acquisition</div><div class="v" id="ec-maxcpa">—</div></div>' +
            '<div class="result-item"><div class="k">Selling fees</div><div class="v" id="ec-fees">—</div></div>' +
          '</div>' +
          '<div class="table-card table-scroll"><table class="data-table"><tbody>' +
            '<tr><td>Sale price</td><td class="num" id="ec-r-price">—</td></tr>' +
            '<tr><td>Product cost</td><td class="num" id="ec-r-cost">—</td></tr>' +
            '<tr><td>Shipping</td><td class="num" id="ec-r-ship">—</td></tr>' +
            '<tr><td>Selling fees</td><td class="num" id="ec-r-fees">—</td></tr>' +
            '<tr><td>Ad spend</td><td class="num" id="ec-r-ad">—</td></tr>' +
            '<tr><td><strong>Net profit</strong></td><td class="num"><strong id="ec-r-net">—</strong></td></tr>' +
          '</tbody></table></div>' +
        '</section>' +
      '</div>';
    var outIds = ['ec-net', 'ec-net-sub', 'ec-margin', 'ec-netmargin', 'ec-beroas', 'ec-roas', 'ec-maxcpa', 'ec-fees', 'ec-r-price', 'ec-r-cost', 'ec-r-ship', 'ec-r-fees', 'ec-r-ad', 'ec-r-net'];
    function calc() {
      var price = C.num($('ec-price').value), ad = C.num($('ec-ad').value);
      var r = C.ecommerceProfit({
        price: price, productCost: $('ec-cost').value, shipping: $('ec-ship').value,
        feePct: $('ec-fee').value, feeFixed: $('ec-fixed').value, adSpend: ad
      });
      if (!r.ok) { setStatus($('ec-error'), 'bad', r.error); dashAll(outIds); return; }
      setStatus($('ec-error'), '', '');
      var prim = $('ec-primary');
      prim.className = 'result-primary ' + (r.profitable ? 'is-ok' : 'is-bad');
      setText('ec-net', money(r.netProfit));
      setText('ec-net-sub', r.profitable
        ? 'You keep ' + money(r.netProfit) + ' per order after ' + money(ad) + ' in ad spend.'
        : 'Losing ' + money(Math.abs(r.netProfit)) + ' per order — cut ad spend below ' + money(r.maxCpa) + ' or raise your price.');
      setText('ec-margin', pct(r.marginPct));
      setText('ec-netmargin', pct(r.netMarginPct));
      setText('ec-beroas', r.breakEvenRoas == null ? '—' : mult(r.breakEvenRoas));
      setText('ec-roas', r.roas == null ? 'No ad spend' : mult(r.roas));
      setText('ec-maxcpa', money(r.maxCpa));
      setText('ec-fees', money(r.fees));
      setText('ec-r-price', money(price));
      setText('ec-r-cost', money(C.num($('ec-cost').value)));
      setText('ec-r-ship', money(C.num($('ec-ship').value)));
      setText('ec-r-fees', money(r.fees));
      setText('ec-r-ad', money(ad));
      setText('ec-r-net', money(r.netProfit));
    }
    on(mount, 'input', calc);
    calc();
  };

  /* =====================================================================
     4. Stripe / PayPal Fee Calculator
     ===================================================================== */
  UI['stripe-paypal-fee-calculator'] = function (mount) {
    mount.innerHTML =
      '<div class="tool-layout">' +
        '<section class="card" aria-label="Payment inputs">' +
          '<h2 class="card-title">Payment details</h2>' +
          '<div class="field"><label for="pf-provider">Payment processor</label><select id="pf-provider">' +
            '<option value="stripe" selected>Stripe — 2.9% + $0.30</option>' +
            '<option value="paypal">PayPal — 3.49% + $0.49</option>' +
            '<option value="square">Square — 2.6% + $0.10</option>' +
            '<option value="custom">Custom rate</option>' +
          '</select></div>' +
          '<div class="seg-row"><span class="seg-label" id="pf-amount-label">Payment amount</span>' +
            '<div class="seg" role="group" aria-label="Fee mode">' +
              '<button type="button" class="is-active" data-mode="standard" id="pf-mode-standard" aria-pressed="true">Fee on amount</button>' +
              '<button type="button" data-mode="reverse" id="pf-mode-reverse" aria-pressed="false">I want to receive exactly</button>' +
            '</div>' +
          '</div>' +
          '<div class="field"><label for="pf-amount" class="sr-only">Amount in US dollars</label><div class="input-wrap has-left"><span class="affix left">$</span><input id="pf-amount" type="number" inputmode="decimal" min="0" step="10" value="100"></div></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="pf-pct">Fee rate</label><div class="input-wrap has-right"><input id="pf-pct" type="number" inputmode="decimal" min="0" step="0.1" value="2.9"><span class="affix right">%</span></div></div>' +
            '<div class="field"><label for="pf-fixed">Fixed fee</label><div class="input-wrap has-left"><span class="affix left">$</span><input id="pf-fixed" type="number" inputmode="decimal" min="0" step="0.05" value="0.30"></div></div>' +
          '</div>' +
          '<div class="field"><label for="pf-extra">Extra fee <span class="hint">international card, currency conversion…</span></label><div class="input-wrap has-right"><input id="pf-extra" type="number" inputmode="decimal" min="0" step="0.1" value="0"><span class="affix right">%</span></div></div>' +
          '<p class="status is-bad" id="pf-error"></p>' +
        '</section>' +
        '<section class="card results-panel" aria-live="polite">' +
          '<h2 class="card-title">Result</h2>' +
          '<div class="result-primary"><div class="k" id="pf-primary-k">Net you keep</div><div class="v" id="pf-primary-v">—</div><div class="sub" id="pf-primary-sub"></div></div>' +
          '<div class="result-grid">' +
            '<div class="result-item"><div class="k">Amount charged</div><div class="v" id="pf-gross">—</div></div>' +
            '<div class="result-item"><div class="k">Processing fee</div><div class="v" id="pf-fee">—</div></div>' +
            '<div class="result-item"><div class="k">Net received</div><div class="v" id="pf-net">—</div></div>' +
            '<div class="result-item"><div class="k">Effective fee rate</div><div class="v" id="pf-rate">—</div></div>' +
          '</div>' +
        '</section>' +
      '</div>';

    var PROVIDERS = {
      stripe: { pct: 2.9, fixed: 0.3 },
      paypal: { pct: 3.49, fixed: 0.49 },
      square: { pct: 2.6, fixed: 0.1 }
    };
    var mode = 'standard';
    var outIds = ['pf-primary-v', 'pf-primary-sub', 'pf-gross', 'pf-fee', 'pf-net', 'pf-rate'];

    function calc() {
      var r = C.paymentFee({
        amount: $('pf-amount').value, pct: $('pf-pct').value, fixed: $('pf-fixed').value,
        extraPct: $('pf-extra').value, mode: mode
      });
      if (!r.ok) { setStatus($('pf-error'), 'bad', r.error); dashAll(outIds); return; }
      setStatus($('pf-error'), '', '');
      if (mode === 'reverse') {
        setText('pf-primary-k', 'Total to charge');
        setText('pf-primary-v', money(r.gross));
        setText('pf-primary-sub', 'Charge this to receive exactly ' + money(r.net) + ' after fees.');
        setText('pf-amount-label', 'Net amount you want to receive');
      } else {
        setText('pf-primary-k', 'Net you keep');
        setText('pf-primary-v', money(r.net));
        setText('pf-primary-sub', 'After ' + money(r.fee) + ' in processing fees on ' + money(r.gross) + '.');
        setText('pf-amount-label', 'Payment amount');
      }
      setText('pf-gross', money(r.gross));
      setText('pf-fee', money(r.fee));
      setText('pf-net', money(r.net));
      setText('pf-rate', pct(r.effectiveRatePct, 2));
    }

    on($('pf-provider'), 'change', function () {
      var p = PROVIDERS[this.value];
      if (p) { $('pf-pct').value = p.pct; $('pf-fixed').value = p.fixed; }
      calc();
    });
    on(mount, 'input', function (e) {
      if (e.target && (e.target.id === 'pf-pct' || e.target.id === 'pf-fixed')) {
        var cur = $('pf-provider').value, p = PROVIDERS[cur];
        if (p && (C.num($('pf-pct').value) !== p.pct || C.num($('pf-fixed').value) !== p.fixed)) $('pf-provider').value = 'custom';
      }
      calc();
    });
    Array.prototype.forEach.call(mount.querySelectorAll('.seg button'), function (btn) {
      btn.addEventListener('click', function () {
        mode = btn.getAttribute('data-mode');
        Array.prototype.forEach.call(mount.querySelectorAll('.seg button'), function (b) {
          var on_ = b === btn;
          b.classList.toggle('is-active', on_);
          b.setAttribute('aria-pressed', on_ ? 'true' : 'false');
        });
        calc();
      });
    });
    calc();
  };

  /* =====================================================================
     5. JSON Formatter & Validator
     ===================================================================== */
  UI['json-formatter-validator'] = function (mount) {
    var SAMPLE = '{\n  "tool": "CalcDesk JSON Formatter",\n  "version": 1,\n  "free": true,\n  "features": ["format", "minify", "validate"],\n  "limits": { "requests": null, "maxSizeMb": 5 },\n  "stats": { "runsToday": 1284, "avgMs": 3.2 }\n}';
    mount.innerHTML =
      '<div class="tool-layout layout-wide">' +
        '<section class="card">' +
          '<div class="toolbar" style="margin-top:0">' +
            '<button type="button" class="btn btn-primary" id="js-format">Format</button>' +
            '<button type="button" class="btn" id="js-minify">Minify</button>' +
            '<button type="button" class="btn" id="js-validate">Validate</button>' +
            '<span class="spacer"></span>' +
            '<label class="field-inline" for="js-indent"><span class="hint">Indent</span> <select id="js-indent" style="width:auto;height:34px;padding:0 30px 0 10px;font-size:13px"><option value="2" selected>2 spaces</option><option value="4">4 spaces</option><option value="tab">Tab</option></select></label>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="js-sample">Load sample</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="js-clear">Clear</button>' +
          '</div>' +
          '<label class="sr-only" for="js-input">JSON input</label>' +
          '<textarea id="js-input" class="code" spellcheck="false" placeholder=\'{"paste":"your JSON here"}\'></textarea>' +
          '<p class="status" id="js-status"></p>' +
        '</section>' +
        '<section class="card">' +
          '<div class="toolbar" style="margin-top:0">' +
            '<h2 class="card-title" style="margin:0">Formatted output</h2>' +
            '<span class="spacer"></span>' +
            '<button type="button" class="btn btn-sm" id="js-copy">Copy</button>' +
            '<button type="button" class="btn btn-sm" id="js-download">Download .json</button>' +
          '</div>' +
          '<label class="sr-only" for="js-output">JSON output</label>' +
          '<textarea id="js-output" class="code" readonly spellcheck="false" placeholder="Formatted JSON appears here…"></textarea>' +
          '<div class="result-grid cols-4" style="margin-top:12px">' +
            '<div class="result-item"><div class="k">Status</div><div class="v small" id="js-st-valid">—</div></div>' +
            '<div class="result-item"><div class="k">Keys</div><div class="v" id="js-st-keys">—</div></div>' +
            '<div class="result-item"><div class="k">Max depth</div><div class="v" id="js-st-depth">—</div></div>' +
            '<div class="result-item"><div class="k">Size</div><div class="v small" id="js-st-bytes">—</div></div>' +
          '</div>' +
        '</section>' +
      '</div>';

    var input = $('js-input'), output = $('js-output'), statusEl = $('js-status');

    function clearStats() {
      setText('js-st-valid', '—'); setText('js-st-keys', '—'); setText('js-st-depth', '—'); setText('js-st-bytes', '—');
    }
    function applyStats(r) {
      setText('js-st-valid', 'Valid ✓');
      setText('js-st-keys', int(r.stats.keys));
      setText('js-st-depth', String(r.stats.depth));
      setText('js-st-bytes', fmtBytes(r.stats.bytes));
    }
    function errMsg(r) {
      var loc = r.line ? ' (line ' + r.line + (r.column ? ', column ' + r.column : '') + ')' : '';
      return 'Invalid JSON — ' + r.error + loc;
    }
    function liveValidate() {
      var src = input.value;
      if (!src.trim()) { clearStats(); setStatus(statusEl, '', ''); return; }
      var r = C.formatJson(src, '2');
      if (r.ok) { applyStats(r); setStatus(statusEl, 'ok', 'Valid JSON — ' + int(r.stats.keys) + ' keys, max depth ' + r.stats.depth + '.'); }
      else { clearStats(); setText('js-st-valid', 'Invalid ✗'); setStatus(statusEl, 'bad', errMsg(r)); }
    }
    function run(indent) {
      var r = C.formatJson(input.value, indent);
      if (!r.ok) {
        clearStats(); setText('js-st-valid', 'Invalid ✗'); setStatus(statusEl, 'bad', errMsg(r)); return;
      }
      output.value = r.output;
      applyStats(r);
      var label = indent === 'min' ? 'minified' : (indent === 'tab' ? 'formatted with tabs' : 'formatted with ' + indent + ' spaces');
      setStatus(statusEl, 'ok', 'Valid JSON — ' + label + '. ' + int(r.stats.keys) + ' keys, max depth ' + r.stats.depth + ', ' + fmtBytes(r.stats.bytes) + '.');
    }

    on(input, 'input', liveValidate);
    $('js-format').addEventListener('click', function () { run($('js-indent').value); });
    $('js-minify').addEventListener('click', function () { run('min'); });
    $('js-validate').addEventListener('click', function () { liveValidate(); });
    $('js-sample').addEventListener('click', function () { input.value = SAMPLE; run($('js-indent').value); });
    $('js-clear').addEventListener('click', function () { input.value = ''; output.value = ''; clearStats(); setStatus(statusEl, '', ''); input.focus(); });
    $('js-indent').addEventListener('change', function () { if (input.value.trim()) run(this.value); });
    $('js-copy').addEventListener('click', function () {
      if (!output.value) { U.toast('Nothing to copy — press Format first'); return; }
      U.copyText(output.value, 'Formatted JSON copied');
    });
    $('js-download').addEventListener('click', function () {
      if (!output.value) { U.toast('Nothing to download — press Format first'); return; }
      var src = input.value.trim();
      var name = 'data.json';
      var m = /"name"\s*:\s*"([A-Za-z0-9_-]{1,30})"/.exec(src);
      if (m) name = m[1].toLowerCase() + '.json';
      U.download(name, output.value, 'application/json;charset=utf-8');
      U.toast('Download started: ' + name);
    });
  };

  /* =====================================================================
     6. Base64 Encode / Decode
     ===================================================================== */
  UI['base64-encode-decode'] = function (mount) {
    mount.innerHTML =
      '<div class="tool-layout">' +
        '<section class="card">' +
          '<div class="seg-row"><span class="seg-label">Mode</span>' +
            '<div class="seg" role="group" aria-label="Conversion mode">' +
              '<button type="button" class="is-active" data-mode="encode" id="b64-mode-encode" aria-pressed="true">Encode → Base64</button>' +
              '<button type="button" data-mode="decode" id="b64-mode-decode" aria-pressed="false">Decode ← Base64</button>' +
            '</div>' +
          '</div>' +
          '<div class="field"><label for="b64-input" id="b64-input-label">Text to encode</label>' +
            '<textarea id="b64-input" class="code" spellcheck="false" placeholder="Type or paste text here…">Hello, CalcDesk! 👋</textarea></div>' +
          '<label class="check"><input type="checkbox" id="b64-urlsafe"> URL-safe Base64 (base64url: − and _, no padding)</label>' +
        '</section>' +
        '<section class="card">' +
          '<div class="toolbar" style="margin-top:0">' +
            '<h2 class="card-title" style="margin:0" id="b64-out-title">Base64 output</h2>' +
            '<span class="spacer"></span>' +
            '<button type="button" class="btn btn-sm" id="b64-swap">Use output as input</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="b64-copy">Copy</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="b64-clear">Clear</button>' +
          '</div>' +
          '<label class="sr-only" for="b64-output">Result</label>' +
          '<textarea id="b64-output" class="code" readonly spellcheck="false" placeholder="Result appears here…"></textarea>' +
          '<p class="status" id="b64-status"></p>' +
        '</section>' +
      '</div>';

    var mode = 'encode';
    var input = $('b64-input'), output = $('b64-output'), statusEl = $('b64-status'), urlSafeEl = $('b64-urlsafe');

    function calc() {
      var safe = urlSafeEl.checked;
      if (mode === 'encode') {
        var r = C.base64Encode(input.value, safe);
        output.value = r.output;
        setStatus(statusEl, 'info', 'Encoded ' + r.inBytes + ' bytes of UTF-8 text into ' + r.outChars + ' Base64 characters' + (safe ? ' (URL-safe).' : '.'));
      } else {
        var d = C.base64Decode(input.value, safe);
        if (d.ok) {
          output.value = d.output;
          setStatus(statusEl, 'ok', 'Decoded ' + d.inChars + ' Base64 characters into ' + d.outBytes + ' bytes of text.');
        } else {
          output.value = '';
          setStatus(statusEl, 'bad', d.error);
        }
      }
    }
    function setMode(m) {
      mode = m;
      Array.prototype.forEach.call(mount.querySelectorAll('.seg button'), function (b) {
        var on_ = b.getAttribute('data-mode') === mode;
        b.classList.toggle('is-active', on_);
        b.setAttribute('aria-pressed', on_ ? 'true' : 'false');
      });
      $('b64-input-label').textContent = mode === 'encode' ? 'Text to encode' : 'Base64 to decode';
      $('b64-out-title').textContent = mode === 'encode' ? 'Base64 output' : 'Decoded text';
      input.placeholder = mode === 'encode' ? 'Type or paste text here…' : 'Paste Base64 here…';
      calc();
    }
    Array.prototype.forEach.call(mount.querySelectorAll('.seg button'), function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    });
    on(input, 'input', calc);
    on(urlSafeEl, 'change', calc);
    $('b64-swap').addEventListener('click', function () {
      var prev = output.value;
      if (!prev && mode === 'decode') { U.toast('Nothing to use — fix the input first'); return; }
      if (!prev) { setMode(mode === 'encode' ? 'decode' : 'encode'); return; }
      input.value = prev;
      setMode(mode === 'encode' ? 'decode' : 'encode');
    });
    $('b64-copy').addEventListener('click', function () {
      if (!output.value) { U.toast('Nothing to copy'); return; }
      U.copyText(output.value, 'Copied to clipboard');
    });
    $('b64-clear').addEventListener('click', function () {
      input.value = ''; output.value = ''; setStatus(statusEl, '', ''); input.focus();
    });
    calc();
  };

  /* =====================================================================
     7. URL Encoder / UTM Builder
     ===================================================================== */
  UI['url-encoder-utm-builder'] = function (mount) {
    mount.innerHTML =
      '<div class="tool-layout">' +
        '<section class="card">' +
          '<h2 class="card-title">URL encoder / decoder</h2>' +
          '<div class="seg-row"><span class="seg-label">Scope</span>' +
            '<div class="seg" role="group" aria-label="Encoding scope">' +
              '<button type="button" class="is-active" data-scope="component" id="ue-scope-component" aria-pressed="true">Component (a value)</button>' +
              '<button type="button" data-scope="full" id="ue-scope-full" aria-pressed="false">Full URL</button>' +
            '</div>' +
          '</div>' +
          '<div class="field"><label for="ue-input">Text or URL</label><textarea id="ue-input" class="code" style="min-height:120px" spellcheck="false" placeholder="e.g. https://example.com/search?q=free tools&amp;lang=en">https://example.com/search?q=free tools&lang=en</textarea></div>' +
          '<div class="toolbar">' +
            '<button type="button" class="btn btn-primary" id="ue-encode">Encode</button>' +
            '<button type="button" class="btn" id="ue-decode">Decode</button>' +
            '<span class="spacer"></span>' +
            '<button type="button" class="btn btn-sm" id="ue-copy">Copy result</button>' +
          '</div>' +
          '<label class="sr-only" for="ue-output">Encoded or decoded result</label>' +
          '<textarea id="ue-output" class="code" style="min-height:120px" readonly spellcheck="false" placeholder="Result appears here…"></textarea>' +
          '<p class="status" id="ue-status"></p>' +
        '</section>' +
        '<section class="card">' +
          '<h2 class="card-title">UTM campaign builder</h2>' +
          '<div class="field"><label for="ut-url">Website URL</label><input id="ut-url" type="url" inputmode="url" value="https://example.com/landing" placeholder="https://example.com/landing"></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="ut-source">Campaign source <span class="hint">utm_source</span></label><input id="ut-source" type="text" value="newsletter" placeholder="newsletter, google, x"></div>' +
            '<div class="field"><label for="ut-medium">Campaign medium <span class="hint">utm_medium</span></label><input id="ut-medium" type="text" value="email" placeholder="email, cpc, social"></div>' +
          '</div>' +
          '<div class="field"><label for="ut-campaign">Campaign name <span class="hint">utm_campaign</span></label><input id="ut-campaign" type="text" value="spring_launch" placeholder="spring_launch"></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="ut-term">Term <span class="hint">optional · utm_term</span></label><input id="ut-term" type="text" placeholder="paid keyword"></div>' +
            '<div class="field"><label for="ut-content">Content <span class="hint">optional · utm_content</span></label><input id="ut-content" type="text" placeholder="header_link"></div>' +
          '</div>' +
          '<div class="preview-label" style="margin-top:16px">Trackable link</div>' +
          '<pre class="code-out" id="ut-out">—</pre>' +
          '<div class="toolbar">' +
            '<button type="button" class="btn btn-primary btn-sm" id="ut-copy">Copy link</button>' +
            '<a class="btn btn-sm" id="ut-open" href="#" target="_blank" rel="noopener noreferrer">Open link ↗</a>' +
          '</div>' +
          '<p class="status" id="ut-status"></p>' +
        '</section>' +
      '</div>';

    var scope = 'component';
    function setScope(s) {
      scope = s;
      Array.prototype.forEach.call(mount.querySelectorAll('.seg button'), function (b) {
        var on_ = b.getAttribute('data-scope') === scope;
        b.classList.toggle('is-active', on_);
        b.setAttribute('aria-pressed', on_ ? 'true' : 'false');
      });
    }
    Array.prototype.forEach.call(mount.querySelectorAll('.seg button'), function (b) {
      b.addEventListener('click', function () { setScope(b.getAttribute('data-scope')); });
    });
    function doEncode() {
      var r = C.urlEncode($('ue-input').value, scope);
      $('ue-output').value = r.ok ? r.output : '';
      setStatus($('ue-status'), r.ok ? 'ok' : 'bad', r.ok ? 'Encoded — ' + r.output.length + ' characters.' : r.error);
    }
    function doDecode() {
      var r = C.urlDecode($('ue-input').value, scope);
      if (r.ok) { $('ue-output').value = r.output; setStatus($('ue-status'), 'ok', 'Decoded — ' + r.output.length + ' characters.'); }
      else { $('ue-output').value = ''; setStatus($('ue-status'), 'bad', r.error); }
    }
    $('ue-encode').addEventListener('click', doEncode);
    $('ue-decode').addEventListener('click', doDecode);
    $('ue-copy').addEventListener('click', function () {
      if (!$('ue-output').value) { U.toast('Nothing to copy'); return; }
      U.copyText($('ue-output').value, 'Result copied');
    });

    var utmUrl = '';
    function calcUtm() {
      var r = C.buildUtm({
        url: $('ut-url').value, source: $('ut-source').value, medium: $('ut-medium').value,
        campaign: $('ut-campaign').value, term: $('ut-term').value, content: $('ut-content').value
      });
      var out = $('ut-out'), open = $('ut-open'), st = $('ut-status');
      if (!r.ok) {
        utmUrl = '';
        out.textContent = '—';
        open.removeAttribute('href');
        setStatus(st, 'bad', r.error);
        return;
      }
      utmUrl = r.url;
      out.textContent = r.url;
      open.setAttribute('href', r.url);
      if (r.warnings.length) setStatus(st, 'warn', r.warnings.join(' '));
      else setStatus(st, 'ok', 'Link is ready — all three required UTM parameters are set.');
    }
    ['ut-url', 'ut-source', 'ut-medium', 'ut-campaign', 'ut-term', 'ut-content'].forEach(function (id) {
      on($(id), 'input', calcUtm);
    });
    $('ut-copy').addEventListener('click', function () {
      if (!utmUrl) { U.toast('Fix the URL first'); return; }
      U.copyText(utmUrl, 'Trackable link copied');
    });
    calcUtm();
  };

  /* =====================================================================
     8. Word, Character & Reading Time Counter
     ===================================================================== */
  UI['word-character-counter'] = function (mount) {
    var SAMPLE = 'CalcDesk gives you fast, free online tools that run entirely in your browser. Paste your text here to count words and characters, estimate reading time, and check keyword density as you write.\n\nNo sign-up is needed, and nothing you type ever leaves your device.';
    mount.innerHTML =
      '<div class="tool-layout layout-wide">' +
        '<section class="card">' +
          '<div class="toolbar" style="margin-top:0">' +
            '<h2 class="card-title" style="margin:0">Your text</h2>' +
            '<span class="spacer"></span>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="wc-clear">Clear</button>' +
          '</div>' +
          '<label class="sr-only" for="wc-input">Text to count</label>' +
          '<textarea id="wc-input" class="code" style="min-height:200px;font-family:var(--font);font-size:15px" spellcheck="false" placeholder="Start typing or paste your text here…"></textarea>' +
        '</section>' +
        '<section class="card" aria-live="polite">' +
          '<h2 class="card-title">Live stats</h2>' +
          '<div class="stat-grid">' +
            '<div class="stat is-primary"><div class="k">Words</div><div class="v" id="wc-words">0</div></div>' +
            '<div class="stat"><div class="k">Characters</div><div class="v" id="wc-chars">0</div></div>' +
            '<div class="stat"><div class="k">No spaces</div><div class="v" id="wc-nospaces">0</div></div>' +
            '<div class="stat"><div class="k">Sentences</div><div class="v" id="wc-sentences">0</div></div>' +
            '<div class="stat"><div class="k">Paragraphs</div><div class="v" id="wc-paragraphs">0</div></div>' +
            '<div class="stat"><div class="k">Reading time</div><div class="v small" id="wc-read">0 sec</div><div class="d">200 words / minute</div></div>' +
            '<div class="stat"><div class="k">Speaking time</div><div class="v small" id="wc-speak">0 sec</div><div class="d">130 words / minute</div></div>' +
            '<div class="stat"><div class="k">Lines</div><div class="v" id="wc-lines">0</div></div>' +
          '</div>' +
          '<div class="table-card table-scroll">' +
            '<h3 class="card-title" style="margin:18px 0 8px">Top keywords</h3>' +
            '<table class="data-table"><thead><tr><th>Word</th><th class="num">Count</th><th class="num">Density</th></tr></thead><tbody id="wc-kw"></tbody></table>' +
          '</div>' +
        '</section>' +
      '</div>';

    var input = $('wc-input');
    function calc() {
      var s = C.textStats(input.value);
      setText('wc-words', int(s.words));
      setText('wc-chars', int(s.chars));
      setText('wc-nospaces', int(s.charsNoSpaces));
      setText('wc-sentences', int(s.sentences));
      setText('wc-paragraphs', int(s.paragraphs));
      setText('wc-read', fmtDuration(s.readingMin));
      setText('wc-speak', fmtDuration(s.speakingMin));
      setText('wc-lines', int(s.lines));
      var body = $('wc-kw');
      if (!s.keywords.length) {
        body.innerHTML = '<tr><td colspan="3" style="color:#64748B">Start typing to see your most-used keywords.</td></tr>';
      } else {
        body.innerHTML = s.keywords.map(function (k) {
          return '<tr><td>' + esc(k.word) + '</td><td class="num">' + int(k.count) + '</td><td class="num">' + k.densityPct.toFixed(1) + '%</td></tr>';
        }).join('');
      }
    }
    on(input, 'input', calc);
    $('wc-clear').addEventListener('click', function () { input.value = ''; calc(); input.focus(); });
    if (!input.value) input.value = SAMPLE;
    calc();
  };

  /* =====================================================================
     9. Meta Tag & Open Graph Preview Generator
     ===================================================================== */
  UI['meta-tag-og-generator'] = function (mount) {
    mount.innerHTML =
      '<div class="tool-layout">' +
        '<section class="card">' +
          '<h2 class="card-title">Page information</h2>' +
          '<div class="field"><label for="mt-title">Page title</label>' +
            '<input id="mt-title" type="text" maxlength="140" value="CalcDesk — Free Online Calculators &amp; Tools">' +
            '<div class="counter-row"><span>Search result headline · aim for 50–60</span><span class="cnt" id="mt-title-cnt">0 / 60</span></div></div>' +
          '<div class="field"><label for="mt-desc">Meta description</label>' +
            '<textarea id="mt-desc" class="input" rows="3" maxlength="360">Fast, privacy-friendly calculators and developer tools that run entirely in your browser. No sign-up, no uploads, just instant answers.</textarea>' +
            '<div class="counter-row"><span>Snippet under the title · aim for 110–160</span><span class="cnt" id="mt-desc-cnt">0 / 160</span></div></div>' +
          '<div class="field"><label for="mt-url">Page URL</label><input id="mt-url" type="url" value="https://dalonsound-maker.github.io/life-economy-pick/calcdesk/" placeholder="https://example.com/page"></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="mt-site">Site name</label><input id="mt-site" type="text" value="CalcDesk" placeholder="Your Brand"></div>' +
            '<div class="field"><label for="mt-twitter">Twitter / X handle</label><div class="input-wrap has-left"><span class="affix left">@</span><input id="mt-twitter" type="text" value="calcdesk" placeholder="yourhandle"></div></div>' +
          '</div>' +
          '<div class="field"><label for="mt-image">Share image URL <span class="hint">1200 × 630 px works best</span></label><input id="mt-image" type="url" value="https://dalonsound-maker.github.io/life-economy-pick/calcdesk/assets/og-cover.png" placeholder="https://example.com/og-image.png"></div>' +
          '<div class="field"><label for="mt-type">Open Graph type</label><select id="mt-type"><option value="website" selected>website</option><option value="article">article</option><option value="product">product</option><option value="profile">profile</option></select></div>' +
          '<p class="status is-warn" id="mt-warn"></p>' +
        '</section>' +
        '<section class="card results-panel" aria-live="polite">' +
          '<div class="preview-label">Google search preview</div>' +
          '<div class="serp">' +
            '<div class="site"><span class="fav" id="mt-fav">C</span><span id="mt-serp-site">dalonsound-maker.github.io/life-economy-pick/calcdesk</span></div>' +
            '<div class="t" id="mt-serp-title">—</div>' +
            '<div class="u" id="mt-serp-url">—</div>' +
            '<div class="d" id="mt-serp-desc">—</div>' +
          '</div>' +
          '<div class="preview-label" style="margin-top:16px">Social share preview</div>' +
          '<div class="social-card">' +
            '<div class="img" id="mt-social-img">No share image</div>' +
            '<div class="body"><div class="dom" id="mt-social-dom">—</div><div class="ttl" id="mt-social-title">—</div><div class="ds" id="mt-social-desc">—</div></div>' +
          '</div>' +
          '<div class="preview-label" style="margin-top:16px">Generated HTML</div>' +
          '<pre class="code-out" id="mt-html">—</pre>' +
          '<div class="toolbar"><button type="button" class="btn btn-primary btn-sm" id="mt-copy">Copy meta tags</button></div>' +
        '</section>' +
      '</div>';

    var lastHtml = '';
    function hostOf(u) {
      try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
    }
    function shortenedUrl(u) {
      try {
        var x = new URL(u);
        var p = x.pathname === '/' ? '' : x.pathname;
        return x.hostname + p;
      } catch (e) { return u; }
    }
    function counter(el, len, limit) {
      el.textContent = len + ' / ' + limit;
      el.className = 'cnt' + (len > limit ? ' is-over' : (len > 0 ? ' is-good' : ''));
    }
    function calc() {
      var title = $('mt-title').value, desc = $('mt-desc').value, url = $('mt-url').value, site = $('mt-site').value;
      var image = $('mt-image').value, twitter = $('mt-twitter').value, type = $('mt-type').value;
      var r = C.metaTags({ title: title, description: desc, url: url, image: image, siteName: site, twitter: twitter, type: type });
      lastHtml = r.html;
      $('mt-html').textContent = r.html;
      counter($('mt-title-cnt'), title.trim().length, 60);
      counter($('mt-desc-cnt'), desc.trim().length, 160);

      var host = hostOf(url) || 'example.com';
      var brand = site.trim() || host;
      $('mt-fav').textContent = (brand.charAt(0) || 'C').toUpperCase();
      $('mt-serp-site').textContent = host;
      $('mt-serp-title').textContent = title.trim() || 'Your Page Title';
      $('mt-serp-url').textContent = url.trim() ? shortenedUrl(url.trim()) : host;
      $('mt-serp-desc').textContent = desc.trim() || 'Your meta description appears here — write 110–160 characters that make people want to click.';

      var imgBox = $('mt-social-img');
      var imgUrl = image.trim();
      if (imgUrl && /^https?:\/\//i.test(imgUrl)) {
        imgBox.innerHTML = '';
        var im = document.createElement('img');
        im.alt = 'Share image preview';
        im.src = imgUrl;
        im.addEventListener('error', function () {
          imgBox.innerHTML = '';
          imgBox.textContent = 'Image could not be loaded — check the URL';
        });
        imgBox.appendChild(im);
      } else {
        imgBox.textContent = 'No share image yet (1200 × 630 recommended)';
      }
      $('mt-social-dom').textContent = host.toUpperCase();
      $('mt-social-title').textContent = title.trim() || 'Your Page Title';
      $('mt-social-desc').textContent = desc.trim() || 'Your meta description appears in social shares.';

      var warnEl = $('mt-warn');
      if (r.warnings.length) setStatus(warnEl, 'warn', r.warnings.join(' '));
      else setStatus(warnEl, 'ok', 'Looks good — title, description, URL and share image are all set.');
    }
    on(mount, 'input', calc);
    on($('mt-type'), 'change', calc);
    $('mt-copy').addEventListener('click', function () { U.copyText(lastHtml, 'Meta tags copied'); });
    calc();
  };

  /* =====================================================================
     10. Aspect Ratio & Image Resize Calculator
     ===================================================================== */
  UI['aspect-ratio-image-resize-calculator'] = function (mount) {
    mount.innerHTML =
      '<div class="tool-layout">' +
        '<section class="card">' +
          '<h2 class="card-title">Image sizes</h2>' +
          '<div class="field"><label for="ar-file">Read size from an image <span class="hint">optional · stays on your device</span></label><input id="ar-file" type="file" accept="image/*"></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="ar-orig-w">Original width</label><div class="input-wrap has-right"><input id="ar-orig-w" type="number" inputmode="numeric" min="1" step="1" value="1920"><span class="affix right">px</span></div></div>' +
            '<div class="field"><label for="ar-orig-h">Original height</label><div class="input-wrap has-right"><input id="ar-orig-h" type="number" inputmode="numeric" min="1" step="1" value="1080"><span class="affix right">px</span></div></div>' +
          '</div>' +
          '<div class="field"><label for="ar-ratio">Aspect ratio</label><select id="ar-ratio">' +
            '<option value="original" selected>Keep original ratio</option>' +
            '<option value="16:9">16:9 — YouTube, widescreen</option>' +
            '<option value="9:16">9:16 — Reels, Shorts, TikTok</option>' +
            '<option value="1:1">1:1 — square post</option>' +
            '<option value="4:5">4:5 — Instagram feed</option>' +
            '<option value="4:3">4:3 — presentation, classic photo</option>' +
            '<option value="3:2">3:2 — DSLR photo</option>' +
            '<option value="3:4">3:4 — portrait photo</option>' +
            '<option value="21:9">21:9 — ultrawide</option>' +
          '</select></div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="ar-new-w">New width</label><div class="input-wrap has-right"><input id="ar-new-w" type="number" inputmode="numeric" min="1" step="1" value="1280"><span class="affix right">px</span></div></div>' +
            '<div class="field"><label for="ar-new-h">New height</label><div class="input-wrap has-right"><input id="ar-new-h" type="number" inputmode="numeric" min="1" step="1" value="720"><span class="affix right">px</span></div></div>' +
          '</div>' +
          '<p class="hint" style="margin:0;color:var(--muted);font-size:12.5px">Change either new width or new height — the other is calculated to keep the ratio locked.</p>' +
        '</section>' +
        '<section class="card results-panel" aria-live="polite">' +
          '<h2 class="card-title">Resized image</h2>' +
          '<div class="result-primary"><div class="k">New dimensions</div><div class="v" id="ar-primary-v">—</div><div class="sub" id="ar-primary-sub"></div></div>' +
          '<div class="result-grid">' +
            '<div class="result-item"><div class="k">Aspect ratio</div><div class="v" id="ar-ratio-label">—</div></div>' +
            '<div class="result-item"><div class="k">Ratio (decimal)</div><div class="v" id="ar-decimal">—</div></div>' +
            '<div class="result-item"><div class="k">Megapixels</div><div class="v" id="ar-mp">—</div></div>' +
            '<div class="result-item"><div class="k">Scale vs. original</div><div class="v" id="ar-scale">—</div></div>' +
          '</div>' +
          '<p class="status" id="ar-status"></p>' +
        '</section>' +
      '</div>';

    var lastDim = 'width';
    var PRESETS = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '4:3': [4, 3], '3:2': [3, 2], '3:4': [3, 4], '21:9': [21, 9] };

    function ratioFor(origW, origH) {
      var key = $('ar-ratio').value;
      if (key !== 'original' && PRESETS[key]) return { w: PRESETS[key][0], h: PRESETS[key][1] };
      return { w: origW, h: origH };
    }
    function compute(dim, writeField) {
      var origW = C.num($('ar-orig-w').value), origH = C.num($('ar-orig-h').value);
      var ratio = ratioFor(origW, origH);
      var value = dim === 'height' ? $('ar-new-h').value : $('ar-new-w').value;
      var r = C.aspectResize({ origW: origW, origH: origH, ratioW: ratio.w, ratioH: ratio.h, value: value, targetDim: dim });
      var ids = ['ar-primary-v', 'ar-primary-sub', 'ar-ratio-label', 'ar-decimal', 'ar-mp', 'ar-scale'];
      if (!r.ok) { setStatus($('ar-status'), 'bad', r.error); dashAll(ids); return; }
      if (writeField !== false) {
        if (dim === 'width') $('ar-new-h').value = r.height; else $('ar-new-w').value = r.width;
      }
      setText('ar-primary-v', int(r.width) + ' × ' + int(r.height) + ' px');
      setText('ar-primary-sub', 'From ' + int(origW) + ' × ' + int(origH) + ' px · simplified ratio ' + r.ratioLabel);
      setText('ar-ratio-label', r.ratioLabel);
      setText('ar-decimal', r.ratio.toFixed(2) + ' : 1');
      setText('ar-mp', r.megapixels.toFixed(2) + ' MP');
      setText('ar-scale', r.scaleW.toFixed(1) + '%');
      var st = $('ar-status');
      if (r.unchanged) setStatus(st, 'ok', 'Same size as the original image.');
      else if (r.upscaling) setStatus(st, 'warn', 'Upscaling: the result is larger than the original (' + r.scaleW.toFixed(0) + '% × ' + r.scaleH.toFixed(0) + '%). Enlarged images can look soft or pixelated.');
      else setStatus(st, 'info', 'Downscaling to ' + r.scaleW.toFixed(1) + '% of the original — ratio stays locked, so nothing is stretched.');
    }

    on($('ar-orig-w'), 'input', function () { compute(lastDim); });
    on($('ar-orig-h'), 'input', function () { compute(lastDim); });
    on($('ar-new-w'), 'input', function () { lastDim = 'width'; compute('width'); });
    on($('ar-new-h'), 'input', function () { lastDim = 'height'; compute('height'); });
    on($('ar-ratio'), 'change', function () { compute(lastDim); });
    on($('ar-file'), 'change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) { setStatus($('ar-status'), 'bad', 'That file is not an image. Choose a PNG, JPEG, WebP or GIF.'); return; }
      var url = URL.createObjectURL(f);
      var img = new Image();
      img.onload = function () {
        $('ar-orig-w').value = img.naturalWidth;
        $('ar-orig-h').value = img.naturalHeight;
        $('ar-ratio').value = 'original';
        $('ar-new-w').value = img.naturalWidth;
        lastDim = 'width';
        URL.revokeObjectURL(url);
        compute('width');
        U.toast('Image size read: ' + img.naturalWidth + ' × ' + img.naturalHeight + ' px');
      };
      img.onerror = function () { URL.revokeObjectURL(url); setStatus($('ar-status'), 'bad', 'Could not read that image file.'); };
      img.src = url;
    });
    compute('width');
  };

  /* ---------- init ---------- */
  function init() {
    var mounts = document.querySelectorAll('[data-tool]');
    Array.prototype.forEach.call(mounts, function (m) {
      var slug = m.getAttribute('data-tool');
      if (UI[slug]) {
        try { UI[slug](m); }
        catch (e) { if (window.console && console.error) console.error('CalcDesk tool init failed: ' + slug, e); }
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

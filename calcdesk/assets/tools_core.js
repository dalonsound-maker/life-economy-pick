/* CalcDesk — pure calculation & conversion core (no DOM).
   Runs in the browser (window.CalcDeskCore) and in Node (module.exports) for unit tests. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CalcDeskCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  function num(v, fallback) {
    if (typeof v === 'number') return isFinite(v) ? v : (fallback === undefined ? 0 : fallback);
    var s = String(v == null ? '' : v).replace(/,/g, '').trim();
    if (s === '') return fallback === undefined ? 0 : fallback;
    var n = parseFloat(s);
    return isFinite(n) ? n : (fallback === undefined ? 0 : fallback);
  }

  /* ---------------------------------------------------------------
     1. Freelance hourly rate
     --------------------------------------------------------------- */
  function freelanceHourlyRate(i) {
    i = i || {};
    var income = num(i.income), expenses = num(i.expenses), tax = num(i.taxRate),
      hours = num(i.hoursPerWeek), weeks = num(i.weeksPerYear);
    if (income < 0 || expenses < 0) return { ok: false, error: 'Income and expenses cannot be negative.' };
    if (hours <= 0 || weeks <= 0) return { ok: false, error: 'Billable hours per week and working weeks per year must be greater than zero.' };
    if (hours > 168) return { ok: false, error: 'Billable hours per week cannot exceed 168.' };
    if (weeks > 52) return { ok: false, error: 'Working weeks per year cannot exceed 52.' };
    if (tax < 0 || tax >= 100) return { ok: false, error: 'Tax rate must be between 0% and 99%.' };
    var billableHours = hours * weeks;
    var taxReserve = tax > 0 ? income / (1 - tax / 100) - income : 0;
    var requiredRevenue = income + taxReserve + expenses;
    var hourly = requiredRevenue / billableHours;
    return {
      ok: true,
      requiredRevenue: requiredRevenue,
      taxReserve: taxReserve,
      billableHours: billableHours,
      hourly: hourly,
      dayRate: hourly * 8,
      weekly: hourly * hours,
      monthly: requiredRevenue / 12,
      annual: requiredRevenue
    };
  }

  /* ---------------------------------------------------------------
     2. SaaS MRR / ARR & churn
     --------------------------------------------------------------- */
  function saasMetrics(i) {
    i = i || {};
    var mrr = num(i.mrr), added = num(i.newMrr), exp = num(i.expansion), churned = num(i.churned);
    var months = Math.round(num(i.months, 12));
    if (mrr < 0 || added < 0 || exp < 0 || churned < 0) return { ok: false, error: 'MRR values must be zero or greater.' };
    if (months < 1 || months > 120) return { ok: false, error: 'Projection length must be between 1 and 120 months.' };
    var netNew = added + exp - churned;
    var churnRate = mrr > 0 ? churned / mrr : 0;
    var growthRate = mrr > 0 ? netNew / mrr : 0;
    var rows = [{ month: 0, mrr: mrr, arr: mrr * 12 }];
    var cur = mrr;
    for (var t = 1; t <= months; t++) {
      cur = cur * (1 - churnRate) + added + exp;
      if (cur < 0) cur = 0;
      rows.push({ month: t, mrr: cur, arr: cur * 12 });
    }
    var final = rows[rows.length - 1];
    var step = months <= 12 ? 3 : (months <= 24 ? 6 : 12);
    var milestones = [];
    for (var m = step; m <= months; m += step) milestones.push(rows[m]);
    if (!milestones.length || milestones[milestones.length - 1].month !== months) milestones.push(final);
    return {
      ok: true,
      arr: mrr * 12,
      netNew: netNew,
      churnRatePct: churnRate * 100,
      growthRatePct: growthRate * 100,
      projectedMrr: final.mrr,
      projectedArr: final.arr,
      arrAdded: final.arr - mrr * 12,
      months: months,
      rows: rows,
      milestones: milestones
    };
  }

  /* ---------------------------------------------------------------
     3. E-commerce profit & ROAS
     --------------------------------------------------------------- */
  function ecommerceProfit(i) {
    i = i || {};
    var price = num(i.price), cost = num(i.productCost), ship = num(i.shipping),
      feePct = num(i.feePct), feeFixed = num(i.feeFixed), adSpend = num(i.adSpend);
    if (price <= 0) return { ok: false, error: 'Sale price must be greater than zero.' };
    if (cost < 0 || ship < 0 || feePct < 0 || feeFixed < 0 || adSpend < 0) return { ok: false, error: 'Costs, fees and ad spend cannot be negative.' };
    var fees = price * feePct / 100 + feeFixed;
    var totalCosts = cost + ship + fees;
    var contribution = price - totalCosts;          // profit before advertising
    var marginPct = contribution / price * 100;
    var breakEvenRoas = contribution > 0 ? price / contribution : null;
    var roas = adSpend > 0 ? price / adSpend : null;
    var netProfit = contribution - adSpend;
    var netMarginPct = netProfit / price * 100;
    return {
      ok: true,
      fees: fees,
      totalCosts: totalCosts,
      contribution: contribution,
      marginPct: marginPct,
      breakEvenRoas: breakEvenRoas,
      roas: roas,
      netProfit: netProfit,
      netMarginPct: netMarginPct,
      maxCpa: contribution > 0 ? contribution : 0,
      profitable: netProfit >= 0
    };
  }

  /* ---------------------------------------------------------------
     4. Payment processing fees (Stripe / PayPal / Square / custom)
     --------------------------------------------------------------- */
  function paymentFee(i) {
    i = i || {};
    var amount = num(i.amount), pct = (num(i.pct) + num(i.extraPct)) / 100, fixed = num(i.fixed);
    var mode = i.mode === 'reverse' ? 'reverse' : 'standard';
    if (amount <= 0) return { ok: false, error: 'Enter an amount greater than zero.' };
    if (pct < 0 || fixed < 0) return { ok: false, error: 'Fee rates and fixed fees cannot be negative.' };
    if (pct >= 1) return { ok: false, error: 'Total percentage fee must be below 100%.' };
    var gross, fee, net;
    if (mode === 'reverse') {
      gross = (amount + fixed) / (1 - pct);
      fee = gross - amount;
      net = amount;
    } else {
      gross = amount;
      fee = amount * pct + fixed;
      net = amount - fee;
    }
    return {
      ok: true,
      mode: mode,
      gross: gross,
      fee: fee,
      net: net,
      effectiveRatePct: gross > 0 ? fee / gross * 100 : 0,
      totalPct: pct * 100
    };
  }

  /* ---------------------------------------------------------------
     5. JSON formatter / validator
     --------------------------------------------------------------- */
  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(str)).length;
    if (typeof Buffer !== 'undefined') return Buffer.byteLength(String(str), 'utf8');
    return unescape(encodeURIComponent(String(str))).length;
  }

  function posToLineCol(src, pos) {
    var upto = src.slice(0, Math.max(0, Math.min(pos, src.length)));
    var lines = upto.split('\n');
    return { line: lines.length, column: lines[lines.length - 1].length + 1 };
  }

  function jsonStats(value) {
    var keys = 0;
    function walk(v) {
      if (Array.isArray(v)) {
        var d = 0;
        for (var i = 0; i < v.length; i++) d = Math.max(d, walk(v[i]));
        return 1 + d;
      }
      if (v && typeof v === 'object') {
        var dd = 0;
        for (var k in v) {
          if (Object.prototype.hasOwnProperty.call(v, k)) {
            keys++;
            dd = Math.max(dd, walk(v[k]));
          }
        }
        return 1 + dd;
      }
      return 0;
    }
    var depth = walk(value);
    return { keys: keys, depth: depth };
  }

  function formatJson(text, indent) {
    var src = String(text == null ? '' : text);
    if (!src.trim()) return { ok: false, empty: true, error: 'Input is empty. Paste JSON to format or validate.' };
    var parsed;
    try {
      parsed = JSON.parse(src);
    } catch (err) {
      var msg = String((err && err.message) || err);
      var line = null, column = null;
      var pm = /line (\d+) column (\d+)/.exec(msg);
      var p = /position (\d+)/.exec(msg);
      if (p) {
        var loc = posToLineCol(src, parseInt(p[1], 10));
        line = loc.line; column = loc.column;
      } else if (pm) {
        line = parseInt(pm[1], 10); column = parseInt(pm[2], 10);
      }
      return { ok: false, error: msg.replace(/^JSON\.parse:\s*/, ''), line: line, column: column };
    }
    var space;
    if (indent === 'tab') space = '\t';
    else if (indent === 'min') space = '';
    else space = parseInt(indent, 10) || 2;
    var out = indent === 'min' ? JSON.stringify(parsed) : JSON.stringify(parsed, null, space);
    if (out === undefined) out = 'null';
    var stats = jsonStats(parsed);
    stats.bytes = utf8Bytes(out);
    stats.lines = out.split('\n').length;
    return { ok: true, output: out, stats: stats };
  }

  /* ---------------------------------------------------------------
     6. Base64 encode / decode (UTF-8 safe, optional base64url)
     --------------------------------------------------------------- */
  function bytesToBinary(bytes) {
    var bin = '';
    var CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return bin;
  }

  function base64Encode(text, urlSafe) {
    var bytes = new TextEncoder().encode(String(text == null ? '' : text));
    var b = btoa(bytesToBinary(bytes));
    if (urlSafe) b = b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    return { ok: true, output: b, inBytes: bytes.length, outChars: b.length };
  }

  function base64Decode(text, urlSafe) {
    var raw = String(text == null ? '' : text).replace(/\s+/g, '');
    if (!raw) return { ok: false, error: 'Input is empty. Paste Base64 to decode.' };
    var s = raw.replace(/-/g, '+').replace(/_/g, '/');
    if (/[^A-Za-z0-9+/=]/.test(s)) return { ok: false, error: 'Invalid Base64 input: it contains characters outside the Base64 alphabet.' };
    if (s.length % 4 === 1) return { ok: false, error: 'Invalid Base64 input: the length is not valid for Base64.' };
    while (s.length % 4 !== 0) s += '=';
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s.replace(/={2,}/g, '=='))) return { ok: false, error: 'Invalid Base64 input: misplaced padding.' };
    var bytes;
    try {
      var bin = atob(s);
      bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } catch (e) {
      return { ok: false, error: 'Invalid Base64 input: it could not be decoded.' };
    }
    var out;
    try {
      out = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e2) {
      return { ok: false, error: 'Decoded bytes are not valid UTF-8 text (the data may be binary, e.g. an image).' };
    }
    return { ok: true, output: out, inChars: raw.length, outBytes: bytes.length };
  }

  /* ---------------------------------------------------------------
     7. URL encoder & UTM builder
     --------------------------------------------------------------- */
  function urlEncode(text, mode) {
    var s = String(text == null ? '' : text);
    try {
      return { ok: true, output: mode === 'full' ? encodeURI(s) : encodeURIComponent(s) };
    } catch (e) {
      return { ok: false, error: 'Could not encode this text.' };
    }
  }

  function urlDecode(text, mode) {
    var s = String(text == null ? '' : text);
    try {
      return { ok: true, output: mode === 'full' ? decodeURI(s) : decodeURIComponent(s) };
    } catch (e) {
      return { ok: false, error: 'Invalid percent-encoding: the text contains a malformed % sequence (for example a lone % or %ZZ).' };
    }
  }

  function buildUtm(i) {
    i = i || {};
    var raw = String(i.url == null ? '' : i.url).trim();
    if (!raw) return { ok: false, error: 'Enter a website URL first.' };
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)) raw = 'https://' + raw;
    var u;
    try { u = new URL(raw); } catch (e) { return { ok: false, error: 'That does not look like a valid URL.' }; }
    if (!/^https?:$/.test(u.protocol)) return { ok: false, error: 'Only http and https URLs are supported.' };
    if (!u.hostname || u.hostname.indexOf('.') === -1) return { ok: false, error: 'Enter a full website address, e.g. https://example.com/landing.' };
    var map = {
      utm_source: i.source, utm_medium: i.medium, utm_campaign: i.campaign,
      utm_term: i.term, utm_content: i.content
    };
    Object.keys(map).forEach(function (k) {
      var v = String(map[k] == null ? '' : map[k]).trim();
      if (v) u.searchParams.set(k, v); else u.searchParams.delete(k);
    });
    var warnings = [];
    if (!String(i.source == null ? '' : i.source).trim()) warnings.push('utm_source is missing — analytics may not attribute this traffic.');
    if (!String(i.medium == null ? '' : i.medium).trim()) warnings.push('utm_medium is missing — analytics may not attribute this traffic.');
    if (!String(i.campaign == null ? '' : i.campaign).trim()) warnings.push('utm_campaign is missing — the link will not be grouped into a campaign.');
    return { ok: true, url: u.toString(), warnings: warnings };
  }

  /* ---------------------------------------------------------------
     8. Word, character & reading time
     --------------------------------------------------------------- */
  var STOPWORDS = ('a about above after again against all am an and any are aren\'t as at be because been before being below between both but by can\'t cannot could couldn\'t did didn\'t do does doesn\'t doing don\'t down during each few for from further had hadn\'t has hasn\'t have haven\'t having he he\'d he\'ll he\'s her here here\'s hers herself him himself his how how\'s i i\'d i\'ll i\'m i\'ve if in into is isn\'t it it\'s its itself let\'s me more most mustn\'t my myself no nor not of off on once only or other ought our ours ourselves out over own same shan\'t she she\'d she\'ll she\'s should shouldn\'t so some such than that that\'s the their theirs them themselves then there there\'s these they they\'d they\'ll they\'re they\'ve this those through to too under until up very was wasn\'t we we\'d we\'ll we\'re we\'ve were weren\'t what what\'s when when\'s where where\'s which while who who\'s whom why why\'s with won\'t would wouldn\'t you you\'d you\'ll you\'re you\'ve your yours yourself yourselves will also just get got make made one two').split(/\s+/);

  function textStats(text) {
    var s = String(text == null ? '' : text);
    var trimmed = s.trim();
    var cps = Array.from(s);
    var chars = cps.length;
    var charsNoSpaces = Array.from(s.replace(/\s/g, '')).length;
    var cjkRe = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff]/g;
    var cjk = (s.match(cjkRe) || []).length;
    var latinText = s.replace(cjkRe, ' ');
    var latinTokens = latinText.match(/[A-Za-z0-9\u00C0-\u024F]+(?:['\u2019\-][A-Za-z0-9\u00C0-\u024F]+)*/g) || [];
    var words = cjk + latinTokens.length;
    var sentenceParts = trimmed ? trimmed.split(/[.!?\u3002\uff01\uff1f\u2026]+/).filter(function (x) { return x.trim().length > 0; }) : [];
    var sentences = trimmed ? sentenceParts.length : 0;
    var paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter(function (p) { return p.trim().length > 0; }).length : 0;
    var lines = s === '' ? 0 : s.split(/\r\n|\r|\n/).length;
    var readingMin = words / 200;
    var speakingMin = words / 130;

    var freq = {};
    var stopSet = {};
    STOPWORDS.forEach(function (w) { stopSet[w] = true; });
    latinTokens.forEach(function (tok) {
      var w = tok.toLowerCase();
      if (w.length < 3 || stopSet[w]) return;
      freq[w] = (freq[w] || 0) + 1;
    });
    var totalLatin = latinTokens.length || 1;
    var keywordList = Object.keys(freq).map(function (w) {
      return { word: w, count: freq[w], densityPct: freq[w] / totalLatin * 100 };
    }).sort(function (a, b) { return b.count - a.count || (a.word < b.word ? -1 : 1); }).slice(0, 8);

    var unique = {};
    latinTokens.forEach(function (t) { unique[t.toLowerCase()] = true; });
    return {
      words: words, chars: chars, charsNoSpaces: charsNoSpaces, sentences: sentences,
      paragraphs: paragraphs, lines: lines, cjk: cjk, latinWords: latinTokens.length,
      readingMin: readingMin, speakingMin: speakingMin,
      keywords: keywordList, uniqueWords: Object.keys(unique).length
    };
  }

  /* ---------------------------------------------------------------
     9. Meta tag & Open Graph generator
     --------------------------------------------------------------- */
  function escAttr(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function metaTags(i) {
    i = i || {};
    var title = String(i.title == null ? '' : i.title).trim();
    var desc = String(i.description == null ? '' : i.description).trim();
    var url = String(i.url == null ? '' : i.url).trim();
    var image = String(i.image == null ? '' : i.image).trim();
    var site = String(i.siteName == null ? '' : i.siteName).trim();
    var twitter = String(i.twitter == null ? '' : i.twitter).trim().replace(/^@+/, '');
    var type = String(i.type == null ? '' : i.type).trim() || 'website';
    if (['website', 'article', 'product', 'profile'].indexOf(type) === -1) type = 'website';

    var tTitle = title || 'Your Page Title';
    var lines = [];
    lines.push('<title>' + escAttr(tTitle) + '</title>');
    if (desc) lines.push('<meta name="description" content="' + escAttr(desc) + '">');
    if (url) lines.push('<link rel="canonical" href="' + escAttr(url) + '">');
    lines.push('');
    lines.push('<!-- Open Graph / Facebook / LinkedIn -->');
    lines.push('<meta property="og:type" content="' + escAttr(type) + '">');
    lines.push('<meta property="og:title" content="' + escAttr(tTitle) + '">');
    if (desc) lines.push('<meta property="og:description" content="' + escAttr(desc) + '">');
    if (url) lines.push('<meta property="og:url" content="' + escAttr(url) + '">');
    if (site) lines.push('<meta property="og:site_name" content="' + escAttr(site) + '">');
    if (image) lines.push('<meta property="og:image" content="' + escAttr(image) + '">');
    lines.push('');
    lines.push('<!-- Twitter / X -->');
    lines.push('<meta name="twitter:card" content="' + (image ? 'summary_large_image' : 'summary') + '">');
    if (twitter) lines.push('<meta name="twitter:site" content="@' + escAttr(twitter) + '">');
    lines.push('<meta name="twitter:title" content="' + escAttr(tTitle) + '">');
    if (desc) lines.push('<meta name="twitter:description" content="' + escAttr(desc) + '">');
    if (image) lines.push('<meta name="twitter:image" content="' + escAttr(image) + '">');

    var warnings = [];
    if (!title) warnings.push('Add a page title — it is the headline of your search result.');
    else if (title.length > 60) warnings.push('Title is ' + title.length + ' characters. Google usually truncates around 60.');
    else if (title.length < 30) warnings.push('Title is only ' + title.length + ' characters — use closer to 50–60 for a fuller search snippet.');
    if (!desc) warnings.push('Add a meta description — it is the snippet shown under your title in search results.');
    else if (desc.length > 160) warnings.push('Description is ' + desc.length + ' characters. Aim for 160 or fewer so it is not cut off.');
    else if (desc.length < 70) warnings.push('Description is only ' + desc.length + ' characters — 110–160 reads best in search.');
    if (!url) warnings.push('Add the page URL for the canonical link, og:url and accurate previews.');
    if (!image) warnings.push('Add a share image URL (1200×630 recommended) for large social cards.');

    return { ok: true, html: lines.join('\n'), titleLen: title.length, descLen: desc.length, warnings: warnings };
  }

  /* ---------------------------------------------------------------
     10. Aspect ratio & resize
     --------------------------------------------------------------- */
  function gcd(a, b) {
    a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
    while (b) { var t = b; b = a % b; a = t; }
    return a || 1;
  }

  function simplifyRatio(w, h) {
    var g = gcd(w, h);
    return { w: Math.round(w / g), h: Math.round(h / g) };
  }

  function aspectResize(i) {
    i = i || {};
    var origW = num(i.origW), origH = num(i.origH), rw = num(i.ratioW), rh = num(i.ratioH), value = num(i.value);
    var dim = i.targetDim === 'height' ? 'height' : 'width';
    if (origW <= 0 || origH <= 0) return { ok: false, error: 'Enter the original width and height in pixels.' };
    if (rw <= 0 || rh <= 0) return { ok: false, error: 'Choose or enter a valid aspect ratio.' };
    if (value <= 0) return { ok: false, error: 'Enter a target width or height greater than zero.' };
    if (value > 100000) return { ok: false, error: 'That size is too large — keep the value under 100,000 px.' };
    var width, height;
    if (dim === 'width') { width = value; height = value * rh / rw; }
    else { height = value; width = value * rw / rh; }
    width = Math.round(width); height = Math.round(height);
    if (width < 1 || height < 1) return { ok: false, error: 'The resulting size is smaller than 1 pixel.' };
    var s = simplifyRatio(rw, rh);
    var so = simplifyRatio(origW, origH);
    return {
      ok: true,
      width: width,
      height: height,
      ratio: rw / rh,
      ratioLabel: s.w + ':' + s.h,
      origRatioLabel: so.w + ':' + so.h,
      megapixels: width * height / 1e6,
      scaleW: width / origW * 100,
      scaleH: height / origH * 100,
      upscaling: width > origW || height > origH,
      unchanged: width === origW && height === origH
    };
  }

  return {
    num: num,
    freelanceHourlyRate: freelanceHourlyRate,
    saasMetrics: saasMetrics,
    ecommerceProfit: ecommerceProfit,
    paymentFee: paymentFee,
    formatJson: formatJson,
    jsonStats: jsonStats,
    base64Encode: base64Encode,
    base64Decode: base64Decode,
    urlEncode: urlEncode,
    urlDecode: urlDecode,
    buildUtm: buildUtm,
    textStats: textStats,
    metaTags: metaTags,
    aspectResize: aspectResize,
    simplifyRatio: simplifyRatio,
    gcd: gcd,
    utf8Bytes: utf8Bytes
  };
});

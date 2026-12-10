/* DawnSci oracle — verified numbers, or it says so.
 * Single source of every number on the page. test.js fails if any rule breaks:
 *  - Every listed entry is Grade A: a primary or definitional source (BIPM SI, NIST CODATA 2022,
 *    NIST SP 811) or pure mathematics recomputed by the test itself.
 *  - Every source is https on a primary host (bipm.org, nist.gov, oeis.org for digit references).
 *  - Measured constants carry their CODATA uncertainty; exact ones say "exact".
 *  - Anything DawnSci cannot grade is never given a value: it is listed as Refused (grade R) with the reason.
 * URL = state: ?q=<search> and ?lang=en|zh. Plain script, no build, no dependencies.
 */
(function (root) {
  'use strict';

  var SI = 'https://www.bipm.org/en/measurement-units/si-defining-constants';
  var BROCHURE = 'https://www.bipm.org/en/publications/si-brochure';
  var NIST = 'https://physics.nist.gov/cgi-bin/cuu/Value?';
  var SP811 = 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8';

  var CHECKED = '2026-12-06';

  // num = value in SI units, used by test.js for independent cross-checks.
  var ENTRIES = [
    // SI defining constants (exact by definition since 2019)
    { id: 'c', sym: 'c', en: 'Speed of light in vacuum', zh: '真空光速', value: '299 792 458', unit: 'm/s', num: 299792458, exact: true, basis: { en: 'SI defining constant (BIPM, 2019)', zh: 'SI 定義常數（BIPM，2019）' }, src: SI, cat: 'si' },
    { id: 'h', sym: 'h', en: 'Planck constant', zh: '普朗克常數', value: '6.626 070 15 × 10⁻³⁴', unit: 'J s', num: 6.62607015e-34, exact: true, basis: { en: 'SI defining constant (BIPM, 2019)', zh: 'SI 定義常數（BIPM，2019）' }, src: SI, cat: 'si' },
    { id: 'e', sym: 'e', en: 'Elementary charge', zh: '基本電荷', value: '1.602 176 634 × 10⁻¹⁹', unit: 'C', num: 1.602176634e-19, exact: true, basis: { en: 'SI defining constant (BIPM, 2019)', zh: 'SI 定義常數（BIPM，2019）' }, src: SI, cat: 'si' },
    { id: 'k', sym: 'k', en: 'Boltzmann constant', zh: '玻爾茲曼常數', value: '1.380 649 × 10⁻²³', unit: 'J/K', num: 1.380649e-23, exact: true, basis: { en: 'SI defining constant (BIPM, 2019)', zh: 'SI 定義常數（BIPM，2019）' }, src: SI, cat: 'si' },
    { id: 'na', sym: 'Nₐ', en: 'Avogadro constant', zh: '亞佛加德羅常數', value: '6.022 140 76 × 10²³', unit: 'mol⁻¹', num: 6.02214076e23, exact: true, basis: { en: 'SI defining constant (BIPM, 2019)', zh: 'SI 定義常數（BIPM，2019）' }, src: SI, cat: 'si' },
    { id: 'cs', sym: 'Δν_Cs', en: 'Caesium-133 hyperfine frequency (defines the second)', zh: '銫-133 超精細躍遷頻率（定義「秒」）', value: '9 192 631 770', unit: 'Hz', num: 9192631770, exact: true, basis: { en: 'SI defining constant (BIPM)', zh: 'SI 定義常數（BIPM）' }, src: SI, cat: 'si' },
    { id: 'kcd', sym: 'K_cd', en: 'Luminous efficacy of 540 THz light', zh: '540 THz 光嘅發光效能', value: '683', unit: 'lm/W', num: 683, exact: true, basis: { en: 'SI defining constant (BIPM)', zh: 'SI 定義常數（BIPM）' }, src: SI, cat: 'si' },

    // Exact by derivation from the defining constants (NIST CODATA 2022 lists them as exact)
    { id: 'r', sym: 'R', en: 'Molar gas constant (Nₐ·k)', zh: '摩爾氣體常數（Nₐ·k）', value: '8.314 462 618…', unit: 'J mol⁻¹ K⁻¹', num: 8.314462618, exact: true, basis: { en: 'Exact: Nₐ × k (NIST CODATA 2022)', zh: '精確：Nₐ × k（NIST CODATA 2022）' }, src: NIST + 'r', cat: 'derived' },
    { id: 'f', sym: 'F', en: 'Faraday constant (Nₐ·e)', zh: '法拉第常數（Nₐ·e）', value: '96 485.332 12…', unit: 'C/mol', num: 96485.33212, exact: true, basis: { en: 'Exact: Nₐ × e (NIST CODATA 2022)', zh: '精確：Nₐ × e（NIST CODATA 2022）' }, src: NIST + 'f', cat: 'derived' },
    { id: 'sigma', sym: 'σ', en: 'Stefan–Boltzmann constant', zh: '斯特藩–玻爾茲曼常數', value: '5.670 374 419… × 10⁻⁸', unit: 'W m⁻² K⁻⁴', num: 5.670374419e-8, exact: true, basis: { en: 'Exact: from h, c, k (NIST CODATA 2022)', zh: '精確：由 h、c、k 推出（NIST CODATA 2022）' }, src: NIST + 'sigma', cat: 'derived' },
    { id: 'ev', sym: 'eV', en: 'Electron volt in joules', zh: '電子伏特換算焦耳', value: '1.602 176 634 × 10⁻¹⁹', unit: 'J', num: 1.602176634e-19, exact: true, basis: { en: 'Exact: 1 eV = e × 1 V (NIST CODATA 2022)', zh: '精確：1 eV = e × 1 V（NIST CODATA 2022）' }, src: NIST + 'evj', cat: 'derived' },

    // Measured constants (CODATA 2022 recommended values, with standard uncertainty)
    { id: 'g', sym: 'G', en: 'Newtonian constant of gravitation', zh: '萬有引力常數', value: '6.674 30(15) × 10⁻¹¹', unit: 'm³ kg⁻¹ s⁻²', num: 6.6743e-11, exact: false, unc: { en: '± 0.000 15 × 10⁻¹¹ (relative 2.2 × 10⁻⁵)', zh: '± 0.000 15 × 10⁻¹¹（相對 2.2 × 10⁻⁵）' }, basis: { en: 'Measured: CODATA 2022 (NIST)', zh: '量度值：CODATA 2022（NIST）' }, src: NIST + 'bg', cat: 'measured' },
    { id: 'alpha', sym: 'α', en: 'Fine-structure constant', zh: '精細結構常數', value: '7.297 352 5643(11) × 10⁻³', unit: '(dimensionless)', num: 7.2973525643e-3, exact: false, unc: { en: '± 0.000 000 0011 × 10⁻³ (relative 1.6 × 10⁻¹⁰)', zh: '± 0.000 000 0011 × 10⁻³（相對 1.6 × 10⁻¹⁰）' }, basis: { en: 'Measured: CODATA 2022 (NIST)', zh: '量度值：CODATA 2022（NIST）' }, src: NIST + 'alph', cat: 'measured' },
    { id: 'me', sym: 'mₑ', en: 'Electron mass', zh: '電子質量', value: '9.109 383 7139(28) × 10⁻³¹', unit: 'kg', num: 9.1093837139e-31, exact: false, unc: { en: '± 0.000 000 0028 × 10⁻³¹ (relative 3.1 × 10⁻¹⁰)', zh: '± 0.000 000 0028 × 10⁻³¹（相對 3.1 × 10⁻¹⁰）' }, basis: { en: 'Measured: CODATA 2022 (NIST)', zh: '量度值：CODATA 2022（NIST）' }, src: NIST + 'me', cat: 'measured' },
    { id: 'mp', sym: 'mₚ', en: 'Proton mass', zh: '質子質量', value: '1.672 621 925 95(52) × 10⁻²⁷', unit: 'kg', num: 1.67262192595e-27, exact: false, unc: { en: '± 0.000 000 000 52 × 10⁻²⁷ (relative 3.1 × 10⁻¹⁰)', zh: '± 0.000 000 000 52 × 10⁻²⁷（相對 3.1 × 10⁻¹⁰）' }, basis: { en: 'Measured: CODATA 2022 (NIST)', zh: '量度值：CODATA 2022（NIST）' }, src: NIST + 'mp', cat: 'measured' },

    // Conventional values fixed by definition
    { id: 'gn', sym: 'gₙ', en: 'Standard acceleration of gravity', zh: '標準重力加速度', value: '9.806 65', unit: 'm/s²', num: 9.80665, exact: true, basis: { en: 'Conventional value, 3rd CGPM 1901 (NIST CODATA lists it exact)', zh: '約定值，1901 年第 3 屆 CGPM（NIST CODATA 列為精確）' }, src: NIST + 'gn', cat: 'convention' },
    { id: 'atm', sym: 'atm', en: 'Standard atmosphere', zh: '標準大氣壓', value: '101 325', unit: 'Pa', num: 101325, exact: true, basis: { en: 'Conventional value, 10th CGPM 1954 (NIST CODATA lists it exact)', zh: '約定值，1954 年第 10 屆 CGPM（NIST CODATA 列為精確）' }, src: NIST + 'stdatm', cat: 'convention' },
    { id: 'zeroc', sym: '0 °C', en: 'Zero degrees Celsius in kelvin', zh: '攝氏零度換算 kelvin', value: '273.15', unit: 'K', num: 273.15, exact: true, basis: { en: 'Definition: t/°C = T/K − 273.15 (SI Brochure)', zh: '定義：t/°C = T/K − 273.15（SI Brochure）' }, src: BROCHURE, cat: 'convention' },
    { id: 'au', sym: 'au', en: 'Astronomical unit', zh: '天文單位', value: '149 597 870 700', unit: 'm', num: 149597870700, exact: true, basis: { en: 'Definition: IAU 2012 Resolution B2, listed in SI Brochure Table 8', zh: '定義：IAU 2012 決議 B2，載於 SI Brochure 表 8' }, src: BROCHURE, cat: 'convention' },
    { id: 'litre', sym: 'L', en: 'Litre in cubic metres', zh: '公升換算立方米', value: '0.001', unit: 'm³', num: 0.001, exact: true, basis: { en: 'Definition: 1 L = 1 dm³ (SI Brochure Table 8)', zh: '定義：1 L = 1 dm³（SI Brochure 表 8）' }, src: BROCHURE, cat: 'convention' },
    { id: 'day', sym: 'd', en: 'Seconds in a day', zh: '一日嘅秒數', value: '86 400', unit: 's', num: 86400, exact: true, basis: { en: 'Definition: 1 d = 24 h = 86 400 s (SI Brochure Table 8)', zh: '定義：1 d = 24 h = 86 400 s（SI Brochure 表 8）' }, src: BROCHURE, cat: 'convention' },
    { id: 'inch', sym: 'in', en: 'Inch in metres', zh: '英寸換算米', value: '0.0254', unit: 'm', num: 0.0254, exact: true, basis: { en: 'Definition: international inch, 1959 agreement (NIST SP 811)', zh: '定義：1959 年國際英寸協定（NIST SP 811）' }, src: SP811, cat: 'convention' },

    // Mathematics and calendar — recomputed by test.js, not taken on trust
    { id: 'pi', sym: 'π', en: 'Pi (circumference ÷ diameter)', zh: '圓周率', value: '3.141 592 653 589 79…', unit: '', num: Math.PI, exact: true, basis: { en: 'Mathematics (digits: OEIS A000796)', zh: '數學（位數：OEIS A000796）' }, src: 'https://oeis.org/A000796', cat: 'math' },
    { id: 'phi', sym: 'φ', en: 'Golden ratio (1+√5)/2', zh: '黃金比例 (1+√5)/2', value: '1.618 033 988 749 89…', unit: '', num: (1 + Math.sqrt(5)) / 2, exact: true, basis: { en: 'Mathematics (digits: OEIS A001622)', zh: '數學（位數：OEIS A001622）' }, src: 'https://oeis.org/A001622', cat: 'math' },
    { id: 'days2026', sym: '2026', en: 'Days in the year 2026', zh: '2026 年嘅日數', value: '365', unit: 'days', num: 365, exact: true, basis: { en: 'Gregorian rule: 2026 is not divisible by 4, so not a leap year', zh: '格里曆規則：2026 唔能被 4 整除，唔係閏年' }, src: null, computed: true, cat: 'math' }
  ];

  // Asked often, cannot be graded. Never given a value.
  var REFUSED = [
    { id: 'hubble', en: 'Hubble constant H₀', zh: '哈勃常數 H₀', why: { en: 'Leading measurements disagree (about 67 vs 73 km/s/Mpc — the "Hubble tension"). No single primary value to grade.', zh: '主要量度互相矛盾（約 67 對 73 km/s/Mpc，即「哈勃張力」）。冇單一 primary 數值可評級。' } },
    { id: 'stars', en: 'Number of stars in the Milky Way', zh: '銀河系恆星數目', why: { en: 'Only model estimates exist, spread widely (roughly 100 to 400 billion). No primary count.', zh: '只有模型估算，範圍好闊（約 1000 億至 4000 億）。冇 primary 點算。' } },
    { id: 'population', en: 'World population right now', zh: '此刻世界人口', why: { en: 'No primary source counts it in real time; live counters are projections.', zh: '冇 primary 來源實時點算；網上計數器只係推算。' } }
  ];

  var GRADE_A = { en: 'Grade A — primary or definitional source', zh: 'A 級 — primary 或定義來源' };

  var PRIMARY_HOSTS = ['bipm.org', 'nist.gov', 'oeis.org'];

  function hostOf(u) {
    var m = /^https:\/\/([a-z0-9.-]+)(\/|$|\?)/i.exec(u || '');
    return m ? m[1].toLowerCase().replace(/^www\./, '') : null;
  }
  function isPrimary(u) {
    var h = hostOf(u);
    if (!h) return false;
    return PRIMARY_HOSTS.some(function (p) { return h === p || h.slice(-(p.length + 1)) === '.' + p; });
  }

  // Problems with one entry; empty list = it may be shown.
  function entryProblems(e) {
    var p = [];
    if (!e || typeof e !== 'object') return ['not an object'];
    ['id', 'sym', 'en', 'zh', 'value', 'cat'].forEach(function (k) {
      if (typeof e[k] !== 'string' || !e[k].trim()) p.push(k + ' missing');
    });
    if (typeof e.num !== 'number' || !isFinite(e.num)) p.push('num must be a finite number');
    if (!e.basis || !e.basis.en || !e.basis.zh) p.push('basis must be bilingual');
    if (e.computed) { if (e.src) p.push('computed entries carry no source link'); }
    else if (!isPrimary(e.src)) p.push('source must be https on a primary host (' + PRIMARY_HOSTS.join(', ') + ')');
    if (e.exact === false && !(e.unc && e.unc.en && e.unc.zh)) p.push('measured value must carry its uncertainty');
    if (e.exact !== true && e.exact !== false) p.push('exact must be true or false');
    return p;
  }

  function refusedProblems(r) {
    var p = [];
    if (!r || !r.id || !r.en || !r.zh) p.push('refused entry needs id, en, zh');
    if (!r || !r.why || !r.why.en || !r.why.zh) p.push('refused entry needs a bilingual reason');
    if (r && ('value' in r || 'num' in r)) p.push('a refused entry must never carry a value');
    return p;
  }

  function graded() { return ENTRIES.filter(function (e) { return entryProblems(e).length === 0; }); }

  function norm(s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, ''); }
  function matches(e, q) {
    q = norm(q).trim();
    if (!q) return true;
    var hay = norm([e.id, e.sym, e.en, e.zh, e.value, e.unit, e.basis && e.basis.en, e.basis && e.basis.zh].join(' '));
    return q.split(/\s+/).every(function (t) { return hay.indexOf(t) !== -1; });
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function rowHtml(e, L) {
    var srcCell = e.src
      ? '<a href="' + esc(e.src) + '" rel="noopener" target="_blank">' + esc(hostOf(e.src)) + '</a>'
      : (L === 'zh' ? '計算（見依據）' : 'computed (see basis)');
    var exact = e.exact ? (L === 'zh' ? '精確' : 'exact') : esc(e.unc[L]);
    return '<tr id="c-' + esc(e.id) + '" data-id="' + esc(e.id) + '">' +
      '<td class="q"><span class="sym">' + esc(e.sym) + '</span> ' + esc(e[L]) + '</td>' +
      '<td class="v"><b>' + esc(e.value) + '</b>' + (e.unit ? ' <span class="u">' + esc(e.unit) + '</span>' : '') +
        '<div class="x">' + exact + '</div></td>' +
      '<td><span class="grade" title="' + esc(GRADE_A[L]) + '">A</span></td>' +
      '<td class="b">' + esc(e.basis[L]) + '<div class="s">' + srcCell + '</div></td></tr>';
  }

  // Renders table + refused list into the page and wires search to ?q=.
  function render(doc, L, q) {
    var list = graded();
    var shown = list.filter(function (e) { return matches(e, q); });
    var body = doc.getElementById('oracleRows');
    if (!body) return shown.length;
    body.innerHTML = shown.map(function (e) { return rowHtml(e, L); }).join('') ||
      '<tr><td colspan="4" class="none">' + (L === 'zh'
        ? '冇已評級數值符合「' + esc(q) + '」。DawnSci 唔會估 — 評唔到級就拒答。'
        : 'No graded number matches “' + esc(q) + '”. DawnSci does not guess — if it cannot grade it, it refuses.') + '</td></tr>';
    var count = doc.getElementById('oracleCount');
    if (count) count.textContent = L === 'zh'
      ? '顯示 ' + shown.length + ' / ' + list.length + ' 條 A 級數值'
      : 'Showing ' + shown.length + ' of ' + list.length + ' Grade A numbers';
    var ref = doc.getElementById('refusedList');
    if (ref) ref.innerHTML = REFUSED.filter(function (r) { return refusedProblems(r).length === 0; }).map(function (r) {
      return '<li id="r-' + esc(r.id) + '"><span class="grade r">R</span> <b>' + esc(r[L]) + '</b> — ' + esc(r.why[L]) + '</li>';
    }).join('');
    return shown.length;
  }

  // ask(q): the one answer core shared by the page, the CLI and (next) the MCP server.
  // Source-graded answer format v1 (roadmap item 4): grade 'A' = primary/definitional source,
  // 'B' = secondary source (reserved — no B entries are served yet), 'R' = refused.
  // A refusal never carries a value. Ambiguity is a refusal too: DawnSci does not pick for you.
  var FORMAT = 'dawnsci.answer/v1';
  var PAGE = 'https://dawnsci.dawnstudio.app/';
  function answerOf(e, q) {
    return {
      format: FORMAT, query: q, grade: 'A', id: e.id, symbol: e.sym,
      quantity: { en: e.en, zh: e.zh }, value: e.value, num: e.num, unit: e.unit || '',
      exact: e.exact, uncertainty: e.exact ? null : { en: e.unc.en, zh: e.unc.zh },
      basis: { en: e.basis.en, zh: e.basis.zh }, source: e.src || null, computed: !!e.computed,
      checked: CHECKED, page: PAGE + '#c-' + e.id
    };
  }
  function refusal(q, reason, why, extra) {
    var r = { format: FORMAT, query: q, grade: 'R', reason: reason, why: why };
    if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; });
    return r;
  }
  function ask(q) {
    q = String(q == null ? '' : q).trim();
    if (!q) return refusal(q, 'empty', { en: 'No quantity asked.', zh: '未有提問數量。' });
    var list = graded(), nq = norm(q);
    var exact = list.filter(function (e) { return norm(e.id) === nq || norm(e.sym) === nq; });
    if (exact.length === 1) return answerOf(exact[0], q);
    var hits = list.filter(function (e) { return matches(e, q); });
    if (hits.length === 1) return answerOf(hits[0], q);
    if (hits.length > 1) return refusal(q, 'ambiguous', {
      en: hits.length + ' graded numbers match. DawnSci does not pick one for you — ask by id.',
      zh: '有 ' + hits.length + ' 條已評級數值符合。DawnSci 唔會代你揀 — 請用 id 再問。'
    }, { candidates: hits.map(function (e) { return { id: e.id, symbol: e.sym, en: e.en, zh: e.zh }; }) });
    var ref = REFUSED.filter(function (r) { return refusedProblems(r).length === 0 && matches(r, q); });
    if (ref.length) return refusal(q, 'refused', { en: ref[0].why.en, zh: ref[0].why.zh },
      { refused_id: ref[0].id, quantity: { en: ref[0].en, zh: ref[0].zh } });
    return refusal(q, 'no-match', {
      en: 'No graded number matches. DawnSci does not guess — if it cannot grade it, it refuses.',
      zh: '冇已評級數值符合。DawnSci 唔會估 — 評唔到級就拒答。'
    });
  }

  // --- Functions: Grade A pure mathematics you call with inputs (format dawnsci.fn/v1) -------
  // A function entry is Grade A because test.js recomputes it independently (for xyk.swap: Uniswap v2's
  // own integer getAmountIn, in BigInt; for il.loss: LP vs hold value from two xyk.swap pool states; for apy.*:
  // exact BigInt fractions compounded period by period; for liq.*: exact BigInt fractions and a price bracket; for
  // rug.pull: exact BigInt fractions, and the dump replayed through xyk.swap; for bridge.drain: exact BigInt fractions and a
  // first-come redemption run). Bad input is refused (grade R, reason + why), never guessed or clamped.
  var FN_FORMAT = 'dawnsci.fn/v1';
  var XYK_FEES = [0, 0.003]; // 0 = fee off; 0.003 = Uniswap v2's 0.3% swap fee (paid on the amount in)

  // xyk.swap — constant-product pool x·y = k. You take `out` of token X from a pool holding x of X and
  // y of Y, paying in Y. pay = y·out / ((x − out)·(1 − fee)); the fee stays in the pool, so k grows.
  // priceBefore = y/x, priceAfter = y1/x1, avgPrice = pay/out, impact = avgPrice/priceBefore − 1
  // (the gap between what you paid per X and the price before your trade; includes the fee).
  function xykSwap(a) {
    a = a || {};
    var x = a.x, y = a.y, out = a.out, fee = a.fee == null ? 0 : a.fee;
    var inputs = { x: x, y: y, out: out, fee: fee };
    function no(en, zh) { return { format: FN_FORMAT, fn: 'xyk.swap', grade: 'R', reason: 'bad-input', inputs: inputs, why: { en: en, zh: zh } }; }
    if (![x, y, out, fee].every(function (n) { return typeof n === 'number' && isFinite(n); })) return no('x, y, out and fee must be finite numbers.', 'x、y、out 同 fee 必須係有限數字。');
    if (!(x > 0 && y > 0)) return no('Both reserves must be above zero.', '兩邊儲備都必須大於零。');
    if (!(out > 0)) return no('Amount out must be above zero.', '取出數量必須大於零。');
    if (!(out < x)) return no('You cannot take out the whole reserve (or more): x·y = k would need infinite Y.', '唔可以取走全部（或更多）儲備：x·y = k 會要無限多 Y。');
    if (XYK_FEES.indexOf(fee) === -1) return no('fee must be 0 (off) or 0.003 (Uniswap v2, 0.3%).', 'fee 只可以係 0（關）或 0.003（Uniswap v2，0.3%）。');
    var x1 = x - out, pay = y * out / (x1 * (1 - fee)), y1 = y + pay, pb = y / x, avg = pay / out;
    return {
      format: FN_FORMAT, fn: 'xyk.swap', grade: 'A', inputs: inputs,
      x1: x1, y1: y1, k0: x * y, k1: x1 * y1, pay: pay,
      priceBefore: pb, priceAfter: y1 / x1, avgPrice: avg, impact: avg / pb - 1,
      basis: { en: 'Mathematics: constant product x·y = k (Uniswap v2 Core, getAmountIn), recomputed by test.js', zh: '數學：恆定乘積 x·y = k（Uniswap v2 Core，getAmountIn），由 test.js 重新計算' },
      checked: CHECKED, page: PAGE + '#f-xyk-swap'
    };
  }

  // il.loss — impermanent loss of a 50/50 constant-product LP position when the price of X (in Y) moves
  // by the ratio r = P1 / P0 (fee off, value measured in Y). Normalised to a deposit worth 1 at P0:
  // hold = (1 + r) / 2 (keep the two coins), lp = √r (x·y = k after arbitrage), loss = lp / hold − 1
  // = 2·√r / (1 + r) − 1 ≤ 0, zero only at r = 1, and loss(r) = loss(1/r).
  function ilLoss(a) {
    a = a || {};
    var r = a.r, inputs = { r: r };
    function no(en, zh) { return { format: FN_FORMAT, fn: 'il.loss', grade: 'R', reason: 'bad-input', inputs: inputs, why: { en: en, zh: zh } }; }
    if (!(typeof r === 'number' && isFinite(r))) return no('r (new price / old price) must be a finite number.', 'r（新價 / 舊價）必須係有限數字。');
    if (!(r > 0)) return no('r must be above zero: a price cannot fall to zero or below in a constant-product pool.', 'r 必須大於零：恆定乘積 pool 入面價格唔會跌到零或以下。');
    var lp = Math.sqrt(r), hold = (1 + r) / 2;
    return {
      format: FN_FORMAT, fn: 'il.loss', grade: 'A', inputs: inputs,
      loss: 2 * lp / (1 + r) - 1, lpValue: lp, holdValue: hold,
      basis: { en: 'Mathematics: constant product x·y = k, LP value vs holding (2·√r / (1 + r) − 1), recomputed by test.js from xyk.swap pool states', zh: '數學：恆定乘積 x·y = k，LP 價值對比持有（2·√r / (1 + r) − 1），由 test.js 用 xyk.swap 嘅 pool 狀態重新計算' },
      checked: CHECKED, page: PAGE + '#f-il-loss'
    };
  }

  // apy.fromRate — what a rate quoted per period really compounds to over a year. rate = return per
  // period (0.03 = 3%), n = periods in a year (365 daily, 52 weekly, 12 monthly, 1 yearly).
  // apr = rate·n (the simple, non-compounded yearly figure), growth = (1 + rate)^n (what 1 becomes
  // in a year if every period's return is reinvested), apy = growth − 1, doubling = ln 2 / ln(1 + rate)
  // periods for the money to double. A yield that big has to come from somewhere: these are the
  // figures that show how big. Refused: rate ≤ 0 or ≥ 10 (1,000% a period), n not a whole number
  // from 1 to 8,784 (hours in a leap year), or a result too large to represent.
  var APY_MAX_N = 8784, APY_MAX_RATE = 10;
  function apyFromRate(a) {
    a = a || {};
    var rate = a.rate, n = a.n, inputs = { rate: rate, n: n };
    function no(en, zh) { return { format: FN_FORMAT, fn: 'apy.fromRate', grade: 'R', reason: 'bad-input', inputs: inputs, why: { en: en, zh: zh } }; }
    if (!(typeof rate === 'number' && isFinite(rate))) return no('rate (return per period, 0.03 = 3%) must be a finite number.', 'rate（每期回報，0.03 = 3%）必須係有限數字。');
    if (!(rate > 0)) return no('rate must be above zero: this function grows money; a loss or nothing has no doubling time.', 'rate 必須大於零：此函數計算增長；虧損或零回報冇翻倍時間。');
    if (!(rate < APY_MAX_RATE)) return no('rate must be below 10 (1,000% a period).', 'rate 必須少於 10（每期 1,000%）。');
    if (!(typeof n === 'number' && Math.floor(n) === n && n >= 1 && n <= APY_MAX_N)) return no('n (periods in a year) must be a whole number from 1 to 8,784.', 'n（一年期數）必須係 1 至 8,784 之間嘅整數。');
    var growth = Math.pow(1 + rate, n);
    if (!isFinite(growth)) return no('The yearly growth is too large to represent as a number.', '一年增長大到無法以數字表示。');
    return {
      format: FN_FORMAT, fn: 'apy.fromRate', grade: 'A', inputs: inputs,
      apr: rate * n, apy: growth - 1, growth: growth, doubling: Math.LN2 / Math.log1p(rate),
      basis: { en: 'Mathematics: compound growth (1 + rate)^n, doubling ln 2 / ln(1 + rate), recomputed by test.js with exact BigInt fractions', zh: '數學：複利增長 (1 + rate)^n，翻倍期數 ln 2 / ln(1 + rate)，由 test.js 以精確 BigInt 分數重新計算' },
      checked: CHECKED, page: PAGE + '#f-apy-fromRate'
    };
  }
  // apy.fromApr — the same, starting from a yearly APR paid in n periods (rate = apr / n).
  function apyFromApr(a) {
    a = a || {};
    var apr = a.apr, n = a.n, inputs = { apr: apr, n: n };
    function no(en, zh) { return { format: FN_FORMAT, fn: 'apy.fromApr', grade: 'R', reason: 'bad-input', inputs: inputs, why: { en: en, zh: zh } }; }
    if (!(typeof apr === 'number' && isFinite(apr))) return no('apr (yearly rate, 0.12 = 12%) must be a finite number.', 'apr（年利率，0.12 = 12%）必須係有限數字。');
    if (!(apr > 0)) return no('apr must be above zero.', 'apr 必須大於零。');
    if (!(typeof n === 'number' && Math.floor(n) === n && n >= 1 && n <= APY_MAX_N)) return no('n (periods in a year) must be a whole number from 1 to 8,784.', 'n（一年期數）必須係 1 至 8,784 之間嘅整數。');
    var r = apyFromRate({ rate: apr / n, n: n });
    r.fn = 'apy.fromApr'; r.inputs = inputs;
    if (r.grade === 'A') r.page = PAGE + '#f-apy-fromApr';
    return r;
  }

  // liq.health / liq.price — borrowing against a coin. collateral = coins deposited, price = one coin's
  // price in the debt's unit, debt = amount borrowed, threshold = the loan-to-value (LTV) at which the
  // lender may sell the collateral (Aave calls it the liquidation threshold; a lender's "margin call at
  // 83.33% LTV" is threshold 0.8333). value = collateral·price, ltv = debt / value,
  // health = value·threshold / debt (below 1 → the position can be liquidated, i.e. force-sold),
  // liqPrice = debt / (collateral·threshold) — the coin price at which health reaches exactly 1.
  // Refused: any input not a finite number above zero, threshold ≥ 1 (a lender never lets the debt
  // reach the full collateral value before acting), or a result too large to represent.
  function liqCheck(name, a, keys) {
    a = a || {};
    var inputs = {}; keys.forEach(function (k) { inputs[k] = a[k]; });
    function no(en, zh) { return { format: FN_FORMAT, fn: name, grade: 'R', reason: 'bad-input', inputs: inputs, why: { en: en, zh: zh } }; }
    var label = { collateral: ['collateral (coins deposited)', 'collateral（存入幣數）'], debt: ['debt (amount borrowed)', 'debt（借入金額）'],
                  price: ['price (one coin, in the debt\'s unit)', 'price（每枚幣價，以債務單位計）'], threshold: ['threshold (liquidation LTV, 0.8333 = 83.33%)', 'threshold（清算 LTV，0.8333 = 83.33%）'] };
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], v = a[k];
      if (!(typeof v === 'number' && isFinite(v) && v > 0)) return { bad: no(label[k][0] + ' must be a finite number above zero.', label[k][1] + ' 必須係大於零嘅有限數字。') };
    }
    if (!(a.threshold < 1)) return { bad: no('threshold must be below 1: a lender acts before the debt reaches the whole collateral value.', 'threshold 必須少於 1：貸方會喺債務追上全部抵押品價值之前出手。') };
    return { inputs: inputs, no: no };
  }
  function liqHealth(a) {
    var c = liqCheck('liq.health', a, ['collateral', 'price', 'debt', 'threshold']);
    if (c.bad) return c.bad;
    var value = a.collateral * a.price, health = value * a.threshold / a.debt, ltv = a.debt / value;
    if (!(isFinite(value) && isFinite(health) && isFinite(ltv) && health > 0 && ltv > 0)) return c.no('The result is too large or too small to represent as a number.', '結果太大或太細，無法以數字表示。');
    return {
      format: FN_FORMAT, fn: 'liq.health', grade: 'A', inputs: c.inputs,
      value: value, ltv: ltv, health: health, liquidatable: health < 1,
      basis: { en: 'Mathematics: health = collateral·price·threshold / debt, recomputed by test.js with exact BigInt fractions', zh: '數學：health = collateral·price·threshold / debt，由 test.js 以精確 BigInt 分數重新計算' },
      checked: CHECKED, page: PAGE + '#f-liq-health'
    };
  }
  function liqPrice(a) {
    var hasP = !!a && a.price !== undefined;
    var c = liqCheck('liq.price', a, hasP ? ['collateral', 'debt', 'threshold', 'price'] : ['collateral', 'debt', 'threshold']);
    if (c.bad) return c.bad;
    var lp = a.debt / (a.collateral * a.threshold);
    if (!(isFinite(lp) && lp > 0)) return c.no('The result is too large or too small to represent as a number.', '結果太大或太細，無法以數字表示。');
    var r = {
      format: FN_FORMAT, fn: 'liq.price', grade: 'A', inputs: c.inputs, liqPrice: lp,
      basis: { en: 'Mathematics: liqPrice = debt / (collateral·threshold), where health reaches 1; recomputed by test.js with exact BigInt fractions and a price bracket', zh: '數學：liqPrice = debt / (collateral·threshold)，即 health 跌到 1 嘅價；由 test.js 以精確 BigInt 分數及價格區間重新計算' },
      checked: CHECKED, page: PAGE + '#f-liq-price'
    };
    if (hasP) {
      var h = liqHealth({ collateral: a.collateral, price: a.price, debt: a.debt, threshold: a.threshold });
      if (h.grade !== 'A') { h.fn = 'liq.price'; h.inputs = c.inputs; return h; }
      r.drop = 1 - lp / a.price; r.health = h.health; r.ltv = h.ltv; r.liquidatable = h.liquidatable;
    }
    return r;
  }

  // rug.pull — a rug pull on a constant-product pool. The pool holds x of a token and y of the coin it trades
  // against (BNB, ETH, a dollar coin). An insider whose liquidity-provider (LP) tokens are not locked owns
  // `share` of the pool: (1) pull — redeem them, taking share·x tokens and share·y coin out (the price y/x does
  // not move, but the pool shrinks); (2) dump — sell every pulled token back into what is left:
  // dumpY = y'·in·(1 − fee) / (x' + in·(1 − fee)) with x' = (1 − share)·x, y' = (1 − share)·y, in = share·x
  // (Uniswap v2 getAmountOut; the fee stays in the pool). gotY = takeY + dumpY is what the insider walks away
  // with; left = y1 / y is the part of the coin still in the pool for every other holder to sell into;
  // drop = 1 − priceAfter / priceBefore. Fee off: left = (1 − share)², drop = 1 − (1 − share)², whatever the pool size.
  // Refused: x, y not finite numbers above zero, share not strictly between 0 and 1 (all of it leaves no pool to
  // dump into), fee not 0 or 0.003, or a result too large or small to represent.
  function rugPull(a) {
    a = a || {};
    var x = a.x, y = a.y, s = a.share, fee = a.fee == null ? 0 : a.fee;
    var inputs = { x: x, y: y, share: s, fee: fee };
    function no(en, zh) { return { format: FN_FORMAT, fn: 'rug.pull', grade: 'R', reason: 'bad-input', inputs: inputs, why: { en: en, zh: zh } }; }
    if (![x, y, s, fee].every(function (n) { return typeof n === 'number' && isFinite(n); })) return no('x, y, share and fee must be finite numbers.', 'x、y、share 同 fee 必須係有限數字。');
    if (!(x > 0 && y > 0)) return no('Both reserves must be above zero.', '兩邊儲備都必須大於零。');
    if (!(s > 0 && s < 1)) return no('share must be strictly between 0 and 1: pulling the whole pool leaves nothing to sell into.', 'share 必須大於 0 而少於 1：抽走成個 pool 就冇嘢可以賣入去。');
    if (XYK_FEES.indexOf(fee) === -1) return no('fee must be 0 (off) or 0.003 (Uniswap v2, 0.3%).', 'fee 只可以係 0（關）或 0.003（Uniswap v2，0.3%）。');
    var takeX = s * x, takeY = s * y, xp = x - takeX, yp = y - takeY, inF = takeX * (1 - fee);
    var dumpY = yp * inF / (xp + inF), x1 = xp + takeX, y1 = yp - dumpY, pb = y / x, pa = y1 / x1;
    if (![takeX, takeY, dumpY, x1, y1, pb, pa].every(function (n) { return isFinite(n) && n > 0; })) return no('The result is too large or too small to represent as a number.', '結果太大或太細，無法以數字表示。');
    return {
      format: FN_FORMAT, fn: 'rug.pull', grade: 'A', inputs: inputs,
      takeX: takeX, takeY: takeY, dumpY: dumpY, gotY: takeY + dumpY, x1: x1, y1: y1,
      priceBefore: pb, priceAfter: pa, drop: 1 - pa / pb, left: y1 / y,
      basis: { en: 'Mathematics: constant product x·y = k — withdraw share of both reserves, then sell the withdrawn tokens back (Uniswap v2 getAmountOut); recomputed by test.js with exact BigInt fractions and replayed through xyk.swap', zh: '數學：恆定乘積 x·y = k——按 share 抽走兩邊儲備，再將抽走嘅代幣賣返入 pool（Uniswap v2 getAmountOut）；由 test.js 以精確 BigInt 分數重新計算，並用 xyk.swap 重演' },
      checked: CHECKED, page: PAGE + '#f-rug-pull'
    };
  }

  // bridge.drain — a lock-and-mint bridge after a hack. The bridge holds `locked` real coins in its vault on one
  // chain, while `wrapped` copies (wETH and the like) circulate on another, each meant to be redeemable for one
  // coin. A hack does one or both of: mint `minted` copies with no coin locked behind them, or take `drained`
  // coins out of the vault. lockedAfter = locked − drained, wrappedAfter = wrapped + minted;
  // backingBefore = locked / wrapped, backing = lockedAfter / wrappedAfter (coins behind each copy);
  // redeem = min(1, backing) is what one copy can claim if the vault pays every holder pro rata;
  // haircut = 1 − redeem; shortfall = max(0, wrappedAfter − lockedAfter) coins are missing — paid first come,
  // first served at 1:1, the last `shortfall` copies get nothing (unpaid = shortfall / wrappedAfter = haircut).
  // Refused: locked, minted, drained not finite numbers at or above zero, wrapped not above zero, drained above
  // locked (a vault cannot lose more than it holds), or a result too large or small to represent.
  function bridgeDrain(a) {
    a = a || {};
    var L0 = a.locked, W0 = a.wrapped, m = a.minted == null ? 0 : a.minted, d = a.drained == null ? 0 : a.drained;
    var inputs = { locked: L0, wrapped: W0, minted: m, drained: d };
    function no(en, zh) { return { format: FN_FORMAT, fn: 'bridge.drain', grade: 'R', reason: 'bad-input', inputs: inputs, why: { en: en, zh: zh } }; }
    if (![L0, W0, m, d].every(function (n) { return typeof n === 'number' && isFinite(n); })) return no('locked, wrapped, minted and drained must be finite numbers.', 'locked、wrapped、minted 同 drained 必須係有限數字。');
    if (!(L0 >= 0 && m >= 0 && d >= 0)) return no('locked, minted and drained cannot be below zero.', 'locked、minted 同 drained 唔可以低於零。');
    if (!(W0 > 0)) return no('wrapped must be above zero: with no copies out there is nothing to back.', 'wrapped 必須大於零：冇副本流通就冇嘢要支持。');
    if (d > L0) return no('drained cannot be more than locked: a vault cannot lose more coins than it holds.', 'drained 唔可以多過 locked：金庫唔可以失去多過佢持有嘅幣。');
    var L1 = L0 - d, W1 = W0 + m, bb = L0 / W0, b = L1 / W1;
    if (![L1, W1, bb, b].every(function (n) { return isFinite(n) && n >= 0; }) || !(W1 > 0) || (L1 > 0 && b === 0) || (L0 > 0 && bb === 0)) return no('The result is too large or too small to represent as a number.', '結果太大或太細，無法以數字表示。');
    var redeem = Math.min(1, b), short = Math.max(0, W1 - L1);
    return {
      format: FN_FORMAT, fn: 'bridge.drain', grade: 'A', inputs: inputs,
      lockedAfter: L1, wrappedAfter: W1, backingBefore: bb, backing: b, redeem: redeem, haircut: 1 - redeem,
      shortfall: short, unpaid: short / W1,
      basis: { en: 'Mathematics: backing = (locked − drained) / (wrapped + minted), redeem = min(1, backing); recomputed by test.js with exact BigInt fractions and a first-come redemption run', zh: '數學：backing = (locked − drained) / (wrapped + minted)，redeem = min(1, backing)；由 test.js 以精確 BigInt 分數重新計算，並逐個先到先得贖回核對' },
      checked: CHECKED, page: PAGE + '#f-bridge-drain'
    };
  }

  var n2 = function (v) { return v.toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  var FUNCTIONS = [
    { id: 'xyk.swap', en: 'Constant-product swap (x·y = k): take some X out, see what you pay', zh: '恆定乘積兌換（x·y = k）：取出一啲 X，睇你要付幾多',
      signature: 'xyk.swap({ x, y, out, fee }) → { x1, y1, k0, k1, pay, priceBefore, priceAfter, avgPrice, impact }',
      basis: { en: 'Mathematics, recomputed by test.js against Uniswap v2 getAmountIn (integer, BigInt)', zh: '數學，由 test.js 對照 Uniswap v2 getAmountIn（整數，BigInt）重新計算' },
      fn: xykSwap, example: { x: 10, y: 20000, out: 1, fee: 0 },
      eg: function (r, ex, L) {
        return L === 'zh' ? '例：x = ' + n2(ex.x) + '，y = ' + n2(ex.y) + '，取出 ' + n2(ex.out) + ' → 付 ' + n2(r.pay) + '，新 y = ' + n2(r.y1) + '，價格 ' + n2(r.priceBefore) + ' → ' + n2(r.priceAfter)
                          : 'Example: x = ' + n2(ex.x) + ', y = ' + n2(ex.y) + ', take out ' + n2(ex.out) + ' → pay ' + n2(r.pay) + ', new y = ' + n2(r.y1) + ', price ' + n2(r.priceBefore) + ' → ' + n2(r.priceAfter);
      } },
    { id: 'il.loss', en: 'Impermanent loss: what an LP gives up versus holding when the price moves by r', zh: '無常損失（impermanent loss）：價格變動 r 倍時，LP 比單純持有少咗幾多',
      signature: 'il.loss({ r }) → { loss, lpValue, holdValue }',
      basis: { en: 'Mathematics, recomputed by test.js from two xyk.swap pool states (arbitrage to the new price)', zh: '數學，由 test.js 用兩個 xyk.swap pool 狀態（套利至新價）重新計算' },
      fn: ilLoss, example: { r: 4 },
      eg: function (r, ex, L) {
        var pct = (r.loss * 100).toFixed(2) + '%';
        return L === 'zh' ? '例：價格變 ' + n2(ex.r) + ' 倍 → LP 值 ' + n2(r.lpValue) + '，持有值 ' + n2(r.holdValue) + '，損失 ' + pct
                          : 'Example: price × ' + n2(ex.r) + ' → LP worth ' + n2(r.lpValue) + ', holding worth ' + n2(r.holdValue) + ', loss ' + pct;
      } },
    { id: 'apy.fromRate', en: 'Compounding: what a return quoted per period really makes in a year, and how fast it doubles', zh: '複利：按每期報價嘅回報，一年實際變成幾多、幾快翻倍',
      signature: 'apy.fromRate({ rate, n }) → { apr, apy, growth, doubling }',
      basis: { en: 'Mathematics, recomputed by test.js with exact BigInt fractions (period by period) and a doubling bracket', zh: '數學，由 test.js 以精確 BigInt 分數逐期重新計算，並以翻倍區間核對' },
      fn: apyFromRate, example: { rate: 0.01, n: 12 },
      eg: function (r, ex, L) {
        var p = function (v) { return (v * 100).toFixed(2) + '%'; };
        return L === 'zh' ? '例：每月 ' + p(ex.rate) + '，一年 ' + ex.n + ' 期 → APR ' + p(r.apr) + '，APY ' + p(r.apy) + '，約 ' + n2(r.doubling) + ' 期翻倍'
                          : 'Example: ' + p(ex.rate) + ' a month, ' + ex.n + ' periods a year → APR ' + p(r.apr) + ', APY ' + p(r.apy) + ', doubles in ' + n2(r.doubling) + ' periods';
      } },
    { id: 'apy.fromApr', en: 'APR to APY: a yearly rate paid in n periods, compounded', zh: 'APR 換 APY：年利率分 n 期支付並複利',
      signature: 'apy.fromApr({ apr, n }) → { apr, apy, growth, doubling }',
      basis: { en: 'Mathematics: apy.fromRate with rate = apr / n, recomputed by test.js', zh: '數學：apy.fromRate，rate = apr / n，由 test.js 重新計算' },
      fn: apyFromApr, example: { apr: 0.12, n: 12 },
      eg: function (r, ex, L) {
        var p = function (v) { return (v * 100).toFixed(2) + '%'; };
        return L === 'zh' ? '例：APR ' + p(ex.apr) + '，每年 ' + ex.n + ' 期 → APY ' + p(r.apy)
                          : 'Example: APR ' + p(ex.apr) + ', ' + ex.n + ' periods a year → APY ' + p(r.apy);
      } },
    { id: 'liq.price', en: 'Leverage liquidation: the coin price at which a loan against it can be force-sold', zh: '槓桿清算：抵押幣跌到幾多，貸款就可被強制平倉',
      signature: 'liq.price({ collateral, debt, threshold, price? }) → { liqPrice, drop, health, ltv, liquidatable }',
      basis: { en: 'Mathematics, recomputed by test.js with exact BigInt fractions and a price bracket (health < 1 just below, ≥ 1 at the price)', zh: '數學，由 test.js 以精確 BigInt 分數及價格區間核對（略低於此價 health < 1，此價 ≥ 1）' },
      fn: liqPrice, example: { collateral: 1, debt: 7000, threshold: 0.8, price: 10000 },
      eg: function (r, ex, L) {
        var p = function (v) { return (v * 100).toFixed(2) + '%'; };
        return L === 'zh' ? '例：1 枚幣（每枚 ' + n2(ex.price) + '）借 ' + n2(ex.debt) + '，清算 LTV ' + p(ex.threshold) + ' → 跌到 ' + n2(r.liqPrice) + '（跌 ' + p(r.drop) + '）即可被清算'
                          : 'Example: 1 coin at ' + n2(ex.price) + ', borrow ' + n2(ex.debt) + ', liquidation LTV ' + p(ex.threshold) + ' → liquidatable at ' + n2(r.liqPrice) + ' (a ' + p(r.drop) + ' drop)';
      } },
    { id: 'liq.health', en: 'Health factor: how far a loan against a coin is from liquidation (below 1 = liquidatable)', zh: '健康系數：以幣抵押嘅貸款距離清算有幾遠（低於 1 即可被清算）',
      signature: 'liq.health({ collateral, price, debt, threshold }) → { value, ltv, health, liquidatable }',
      basis: { en: 'Mathematics: collateral·price·threshold / debt, recomputed by test.js with exact BigInt fractions', zh: '數學：collateral·price·threshold / debt，由 test.js 以精確 BigInt 分數重新計算' },
      fn: liqHealth, example: { collateral: 1, price: 10000, debt: 7000, threshold: 0.8 },
      eg: function (r, ex, L) {
        var p = function (v) { return (v * 100).toFixed(2) + '%'; };
        return L === 'zh' ? '例：抵押值 ' + n2(r.value) + '、借 ' + n2(ex.debt) + ' → LTV ' + p(r.ltv) + '，health ' + r.health.toFixed(2)
                          : 'Example: collateral worth ' + n2(r.value) + ', borrow ' + n2(ex.debt) + ' → LTV ' + p(r.ltv) + ', health ' + r.health.toFixed(2);
      } },
    { id: 'rug.pull', en: 'Rug pull: an insider pulls their share of a pool and dumps the tokens — what they take, what is left', zh: 'Rug pull：內部人抽走自己嗰份 pool，再倒貨——佢攞走幾多、剩低幾多',
      signature: 'rug.pull({ x, y, share, fee }) → { takeX, takeY, dumpY, gotY, x1, y1, priceBefore, priceAfter, drop, left }',
      basis: { en: 'Mathematics, recomputed by test.js with exact BigInt fractions and replayed through xyk.swap (fee off: drop = 1 − (1 − share)²)', zh: '數學，由 test.js 以精確 BigInt 分數重新計算並用 xyk.swap 重演（無手續費：drop = 1 − (1 − share)²）' },
      fn: rugPull, example: { x: 55000000000, y: 100, share: 0.1, fee: 0 },
      eg: function (r, ex, L) {
        var p = function (v) { return (v * 100).toFixed(2) + '%'; };
        return L === 'zh' ? '例：pool 有 ' + n2(ex.x) + ' 代幣 / ' + n2(ex.y) + ' 幣，抽走 ' + p(ex.share) + ' 再倒貨 → 攞走 ' + n2(r.gotY) + ' 幣，價跌 ' + p(r.drop) + '，pool 剩 ' + p(r.left)
                          : 'Example: a pool of ' + n2(ex.x) + ' tokens / ' + n2(ex.y) + ' coin, pull ' + p(ex.share) + ' and dump → takes ' + n2(r.gotY) + ' coin, price falls ' + p(r.drop) + ', ' + p(r.left) + ' of the coin left'
      } },
    { id: 'bridge.drain', en: 'Bridge hack: copies minted without coins, or coins taken from the vault — what each wrapped token can still redeem', zh: '跨鏈橋被盜：無幣支持咁鑄出副本，或者金庫嘅幣被提走——每個 wrapped 代幣仲贖得返幾多',
      signature: 'bridge.drain({ locked, wrapped, minted, drained }) → { lockedAfter, wrappedAfter, backingBefore, backing, redeem, haircut, shortfall, unpaid }',
      basis: { en: 'Mathematics, recomputed by test.js with exact BigInt fractions and a first-come redemption run (backing = (locked − drained) / (wrapped + minted))', zh: '數學，由 test.js 以精確 BigInt 分數重新計算，並逐個先到先得贖回核對（backing = (locked − drained) / (wrapped + minted)）' },
      fn: bridgeDrain, example: { locked: 360000, wrapped: 360000, minted: 120000, drained: 0 },
      eg: function (r, ex, L) {
        var p = function (v) { return (v * 100).toFixed(2) + '%'; };
        return L === 'zh' ? '例：金庫 ' + n2(ex.locked) + ' 幣支持 ' + n2(ex.wrapped) + ' 副本，再無幣鑄出 ' + n2(ex.minted) + ' → 每個副本只贖到 ' + n2(r.redeem) + ' 幣（backing ' + p(r.backing) + '），欠 ' + n2(r.shortfall) + ' 幣'
                          : 'Example: a vault of ' + n2(ex.locked) + ' coins behind ' + n2(ex.wrapped) + ' copies, then ' + n2(ex.minted) + ' minted with nothing behind them → each copy redeems ' + n2(r.redeem) + ' coin (backing ' + p(r.backing) + '), ' + n2(r.shortfall) + ' coins short';
      } }
  ];
  function fn(id) { var f = FUNCTIONS.filter(function (d) { return d.id === id; })[0]; return f ? f.fn : null; }

  function renderFunctions(doc, L) {
    var el = doc.getElementById('fnRows');
    if (!el) return 0;
    el.innerHTML = FUNCTIONS.map(function (d) {
      var r = d.fn(d.example);
      var eg = r.grade === 'A' ? d.eg(r, d.example, L) : r.why[L];
      return '<tr id="f-' + esc(d.id.replace(/\./g, '-')) + '"><td class="q"><span class="sym">' + esc(d.id) + '</span> ' + esc(d[L]) +
        '</td><td class="v"><code>' + esc(d.signature) + '</code><div class="x">' + esc(eg) + '</div></td>' +
        '<td><span class="grade" title="' + esc(GRADE_A[L]) + '">A</span></td><td class="b">' + esc(d.basis[L]) +
        '<div class="s">' + (L === 'zh' ? '計算（見依據）' : 'computed (see basis)') + '</div></td></tr>';
    }).join('');
    return FUNCTIONS.length;
  }

  var api = {
    ENTRIES: ENTRIES, REFUSED: REFUSED, PRIMARY_HOSTS: PRIMARY_HOSTS, CHECKED: CHECKED, FORMAT: FORMAT,
    entryProblems: entryProblems, refusedProblems: refusedProblems, graded: graded,
    matches: matches, isPrimary: isPrimary, render: render, ask: ask,
    FN_FORMAT: FN_FORMAT, FUNCTIONS: FUNCTIONS, XYK_FEES: XYK_FEES, fn: fn, xyk: { swap: xykSwap }, il: { loss: ilLoss }, apy: { fromRate: apyFromRate, fromApr: apyFromApr }, liq: { price: liqPrice, health: liqHealth }, rug: { pull: rugPull }, bridge: { drain: bridgeDrain }, APY_MAX_N: APY_MAX_N, renderFunctions: renderFunctions
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DawnSciOracle = api;
})(typeof window !== 'undefined' ? window : this);

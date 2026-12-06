// DawnSci seam tests — run: node test.js   (add --live to also check the deployed site)
// Fails if: an entry is not Grade A, a source is not primary, a measured value lacks uncertainty,
// a refused item carries a number, a shown value drifts from its own number or from physics/maths,
// the page stops loading the oracle, or STATUS stops matching the data.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const O = require('./oracle.js');

let failed = 0, passed = 0;
function ok(cond, name) { if (cond) passed++; else { failed++; console.error('FAIL ' + name); } }
const rel = (a, b) => Math.abs(a - b) / Math.abs(b);
const byId = id => O.ENTRIES.find(e => e.id === id);

// --- every entry graded ------------------------------------------------------
O.ENTRIES.forEach(e => ok(O.entryProblems(e).length === 0, 'entry ' + e.id + ' valid: ' + O.entryProblems(e).join('; ')));
ok(O.graded().length === 25, '25 Grade A entries (got ' + O.graded().length + ')');
ok(new Set(O.ENTRIES.map(e => e.id)).size === O.ENTRIES.length, 'entry ids unique');
['c', 'gn', 'phi', 'days2026'].forEach(id => ok(!!byId(id), 'founding entry kept: ' + id));

// --- refused stays refused -----------------------------------------------------
ok(O.REFUSED.length >= 1, 'at least one explicit refusal listed');
O.REFUSED.forEach(r => ok(O.refusedProblems(r).length === 0, 'refused ' + r.id + ' valid: ' + O.refusedProblems(r).join('; ')));
ok(O.REFUSED.every(r => !O.ENTRIES.some(e => e.id === r.id)), 'no refused item also appears as graded');

// --- the rules reject what they must ---------------------------------------------
const base = Object.assign({}, byId('g'));
ok(O.entryProblems(Object.assign({}, base, { src: 'https://en.wikipedia.org/wiki/Gravitational_constant' })).length > 0, 'non-primary source rejected');
ok(O.entryProblems(Object.assign({}, base, { src: 'http://physics.nist.gov/cgi-bin/cuu/Value?bg' })).length > 0, 'http source rejected');
ok(O.entryProblems(Object.assign({}, base, { src: 'https://nist.gov.evil.example/x' })).length > 0, 'look-alike host rejected');
ok(O.entryProblems(Object.assign({}, base, { unc: undefined })).length > 0, 'measured value without uncertainty rejected');
ok(O.entryProblems(Object.assign({}, base, { basis: { en: 'x' } })).length > 0, 'monolingual basis rejected');
ok(O.refusedProblems({ id: 'x', en: 'x', zh: 'x', why: { en: 'x', zh: 'x' }, value: '42' }).length > 0, 'refused item with a value rejected');

// --- shown value string == its own number (no display drift) ------------------------
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
function parseShown(v) {
  let s = v.replace(/…/g, '').replace(/\(\d+\)/g, '').replace(/\s+/g, '');
  const m = /^([0-9.]+)(?:×10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?$/.exec(s);
  if (!m) return NaN;
  const exp = m[2] ? Number(m[2].split('').map(c => SUP[c]).join('')) : 0;
  return Number(m[1] + 'e' + exp);
}
O.ENTRIES.forEach(e => {
  const shown = parseShown(e.value);
  const digits = e.value.replace(/×.*$/, '').replace(/[^0-9]/g, '').length;
  // Exact strings must equal num; truncated (…) strings may differ only below their last shown digit.
  const tol = e.value.includes('…') ? Math.pow(10, -(digits - 1)) : 1e-12;
  ok(isFinite(shown) && rel(shown, e.num) <= tol, 'shown value matches num for ' + e.id + ' (' + e.value + ' vs ' + e.num + ')');
});

// --- independent physics / maths cross-checks -----------------------------------
const c = byId('c').num, h = byId('h').num, e = byId('e').num, k = byId('k').num, NA = byId('na').num;
ok(rel(byId('r').num, NA * k) < 1e-9, 'R = Nₐ·k');
ok(rel(byId('f').num, NA * e) < 1e-9, 'F = Nₐ·e');
ok(rel(byId('sigma').num, 2 * Math.pow(Math.PI, 5) * Math.pow(k, 4) / (15 * Math.pow(h, 3) * c * c)) < 1e-9, 'σ = 2π⁵k⁴/(15h³c²)');
ok(byId('ev').num === e, '1 eV in J = e');
ok(byId('day').num === 24 * 60 * 60, 'day = 24·60·60 s');
ok(byId('pi').num === Math.PI && byId('pi').value.startsWith('3.141 592 653 589 79'), 'π digits');
ok(rel(byId('phi').num, 1.6180339887498949) < 1e-15, 'φ = (1+√5)/2');
const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
ok(byId('days2026').num === (leap(2026) ? 366 : 365), 'days in 2026 from the Gregorian rule');
ok(rel(byId('alpha').num * 137.035999177, 1) < 1e-9, 'α·α⁻¹ = 1 (CODATA 2022 α⁻¹ = 137.035 999 177)');

// --- search -----------------------------------------------------------------------------
const hits = q => O.graded().filter(x => O.matches(x, q)).map(x => x.id);
ok(hits('planck').join() === 'h', 'search "planck" → h');
ok(hits('光速').join() === 'c', 'search "光速" → c');
ok(hits('codata').length >= 4, 'search "codata" finds CODATA entries');
ok(hits('zzzz-not-a-constant').length === 0, 'nonsense search finds nothing (no guessing)');
ok(hits('').length === 25, 'empty search shows all 25');

// --- render (stub DOM) ------------------------------------------------------------------
function stubDoc() { const els = {}; return { els, getElementById: id => (els[id] = els[id] || { innerHTML: '', textContent: '' }) }; }
let d = stubDoc();
ok(O.render(d, 'en', '') === 25 && (d.els.oracleRows.innerHTML.match(/<tr /g) || []).length === 25, 'render: 25 rows');
ok((d.els.refusedList.innerHTML.match(/<li /g) || []).length === O.REFUSED.length, 'render: refused list shown');
ok(!/\d/.test(d.els.refusedList.innerHTML.replace(/id="r-[^"]*"/g, '').replace(/67 vs 73|67 對 73|100 to 400|1000 億至 4000 億/g, '')), 'render: refused list shows no graded value');
ok(/Showing 25 of 25/.test(d.els.oracleCount.textContent), 'render: count line');
d = stubDoc(); O.render(d, 'zh', 'zzzz');
ok(/拒答/.test(d.els.oracleRows.innerHTML) && /0 \/ 25/.test(d.els.oracleCount.textContent), 'render: empty search says it refuses, in 繁中');
d = stubDoc(); O.render(d, 'en', '<img src=x>');
ok(!/<img/.test(d.els.oracleRows.innerHTML), 'render: search text is escaped');

// --- page wiring --------------------------------------------------------------------------
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
ok(/<script src="\/oracle\.js"><\/script>/.test(html), 'page loads oracle.js');
['id="oracleRows"', 'id="q"', 'id="refusedList"', 'id="oracleCount"', 'DawnSciOracle.render'].forEach(s => ok(html.includes(s), 'page has ' + s));
ok(/URLSearchParams/.test(html) && /replaceState/.test(html) && /dawn-lang/.test(html), 'URL = state (?q, ?lang) + dawn-lang storage');
const status = (/<div class="status">STATUS · <span data-en="([^"]*)" data-zh="([^"]*)"/.exec(html) || []);
ok(status[1] && status[1].includes(O.graded().length + ' Grade A'), 'STATUS (en) states the real graded count');
ok(status[2] && status[2].includes(O.graded().length + ' 條 A 級'), 'STATUS (zh) states the real graded count');
ok(status[1] && status[1].includes(O.REFUSED.length + ' asked-for values explicitly refused'), 'STATUS states the real refused count');
ok(/END GOAL/.test(html) && /ROADMAP/.test(html), 'founding END GOAL + ROADMAP kept');
ok(/og:image" content="https:\/\/dawnsci\.dawnstudio\.app\/og\.png"/.test(html), 'media card linked');
const png = fs.readFileSync(path.join(__dirname, 'og.png'));
ok(png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630, 'og.png is 1200×630');

// --- live -------------------------------------------------------------------------------
async function live() {
  const md5 = b => crypto.createHash('md5').update(b).digest('hex');
  for (const f of ['index.html', 'oracle.js']) {
    const r = await fetch('https://dawnsci.dawnstudio.app/' + (f === 'index.html' ? '' : f) + '?t=' + Date.now());
    const body = Buffer.from(await r.arrayBuffer());
    ok(r.status === 200, 'live ' + f + ' 200');
    ok(md5(body) === md5(fs.readFileSync(path.join(__dirname, f))), 'live ' + f + ' MD5 == repo (' + md5(body) + ')');
  }
}
(process.argv.includes('--live') ? live() : Promise.resolve()).then(() => {
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
});

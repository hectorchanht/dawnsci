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
ok(html.includes('npx github:hectorchanht/dawnsci ask') && /CLI: dawnsci ask &lt;quantity&gt;[^"]*shipped/.test(html), 'page shows the CLI install line + ROADMAP marks the CLI shipped');
ok(/og:image" content="https:\/\/dawnsci\.dawnstudio\.app\/og\.png"/.test(html), 'media card linked');
const png = fs.readFileSync(path.join(__dirname, 'og.png'));
ok(png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630, 'og.png is 1200×630');

// --- ask() core: the seam the CLI (and next the MCP server) stands on ---------------------
const A_KEYS = ['format', 'query', 'grade', 'id', 'symbol', 'quantity', 'value', 'num', 'unit', 'exact', 'uncertainty', 'basis', 'source', 'computed', 'checked', 'page'];
let a = O.ask('speed of light');
ok(a.grade === 'A' && a.id === 'c' && a.num === 299792458 && a.unit === 'm/s' && a.exact === true, 'ask "speed of light" → c, Grade A, exact');
ok(a.format === 'dawnsci.answer/v1' && A_KEYS.every(k => k in a), 'answer carries every v1 field');
ok(a.source === byId('c').src && a.page.endsWith('#c-c'), 'answer carries its primary source + page link');
a = O.ask('G');
ok(a.id === 'g' && a.exact === false && a.uncertainty && /0\.000 15/.test(a.uncertainty.en), 'ask G → measured, with CODATA uncertainty');
ok(O.ask('gn').id === 'gn' && O.ask('e').id === 'e' && O.ask('光速').id === 'c', 'exact id/symbol and 繁中 queries resolve');
O.graded().forEach(e => ok(O.ask(e.id).id === e.id, 'every graded entry answerable by id: ' + e.id));
const R_FORBIDDEN = ['value', 'num', 'unit', 'source'];
const isRefusal = (r, reason) => r.grade === 'R' && r.reason === reason && r.why && r.why.en && r.why.zh && R_FORBIDDEN.every(k => !(k in r));
ok(isRefusal(O.ask('hubble'), 'refused') && O.ask('hubble').refused_id === 'hubble', 'ask hubble → R, refused list reason, no value');
O.REFUSED.forEach(r => ok(isRefusal(O.ask(r.en), 'refused'), 'every refused item refuses by name: ' + r.id));
ok(isRefusal(O.ask('zzzz-not-a-constant'), 'no-match'), 'nonsense → R no-match, no value');
ok(isRefusal(O.ask('constant'), 'ambiguous') && O.ask('constant').candidates.length > 1, 'ambiguous → R with candidates, never a picked value');
ok(isRefusal(O.ask(''), 'empty') && isRefusal(O.ask(null), 'empty'), 'empty question refused');

// --- CLI seam: real process, real exit codes ------------------------------------------------
const { spawnSync } = require('child_process');
const cli = (...args) => spawnSync(process.execPath, [path.join(__dirname, 'cli.js'), ...args], { encoding: 'utf8' });
let r = cli('ask', 'speed of light');
ok(r.status === 0 && /299 792 458 m\/s/.test(r.stdout) && /Grade A/.test(r.stdout) && /bipm\.org/.test(r.stdout) && /exact/.test(r.stdout), 'cli ask "speed of light": value, unit, exact, grade, source; exit 0');
r = cli('ask', 'G', '--json');
let j = null; try { j = JSON.parse(r.stdout); } catch (_) {}
ok(r.status === 0 && j && j.grade === 'A' && j.id === 'g' && A_KEYS.every(k => k in j), 'cli --json: v1 answer shape; exit 0');
r = cli('ask', 'hubble');
ok(r.status === 1 && r.stdout === '' && /^R — refused/.test(r.stderr) && /Hubble tension/.test(r.stderr), 'cli refusal: R + reason on stderr, nothing on stdout; exit 1');
r = cli('ask', 'zzzz-not-a-constant', '--json');
try { j = JSON.parse(r.stdout); } catch (_) { j = null; }
ok(r.status === 1 && j && isRefusal(j, 'no-match'), 'cli --json no-match: R shape without value; exit 1');
r = cli('ask', 'constant');
ok(r.status === 3 && /does not pick/.test(r.stderr) && !/\d{3} \d{3}/.test(r.stderr), 'cli ambiguous: exit 3, candidates only, no value');
ok(cli().status === 2 && cli('ask').status === 2 && cli('frobnicate').status === 2 && cli('ask', 'c', '--lang', 'fr').status === 2 && cli('ask', 'c', '--bogus').status === 2, 'cli usage errors exit 2');
r = cli('ask', 'c', '--lang', 'zh');
ok(r.status === 0 && /真空光速/.test(r.stdout) && /A 級/.test(r.stdout), 'cli --lang zh answers in 繁中');
r = cli('list', '--json');
try { j = JSON.parse(r.stdout); } catch (_) { j = null; }
ok(r.status === 0 && j && j.graded.length === O.graded().length && j.refused.length === O.REFUSED.length, 'cli list --json: every graded id + refused list');
ok(cli('--version').stdout.trim() === require('./package.json').version && cli('--help').status === 0, 'cli --version / --help');

// --- package: npx github:hectorchanht/dawnsci must find the bin -----------------------------
const pkg = require('./package.json');
ok(pkg.bin && pkg.bin.dawnsci === 'cli.js' && pkg.files.includes('cli.js') && pkg.files.includes('oracle.js'), 'package.json bin + files ship cli.js and oracle.js');
ok(pkg.private === true, 'package stays private (GitHub is the one distribution, no registry copy)');
const cliSrc = fs.readFileSync(path.join(__dirname, 'cli.js'), 'utf8');
ok(cliSrc.startsWith('#!/usr/bin/env node'), 'cli.js has a node shebang');
ok((fs.statSync(path.join(__dirname, 'cli.js')).mode & 0o111) !== 0, 'cli.js is executable');
ok(!/\d\.\d{3,}/.test(cliSrc.replace(/node-version|\d+\.\d+\.\d+/g, '')), 'cli.js holds no numbers of its own (oracle.js is the single owner)');

// --- llms.txt: the AI entry point, and the bridge to OpenVehicle (facts) --------------------
const llms = fs.readFileSync(path.join(__dirname, 'llms.txt'), 'utf8');
const OV = ['https://openvehicle.dawnstudio.app/llms.txt', 'https://openvehicle.dawnstudio.app/api/check?claim=', 'https://openvehicle.dawnstudio.app/mcp'];
function llmsProblems(t) {
  const p = [];
  if (!/^# DawnSci\n/.test(t)) p.push('does not open with "# DawnSci" (an HTML fallback would not)');
  if (/<html|<!doctype/i.test(t)) p.push('looks like HTML');
  OV.forEach(u => { if (!t.includes(u)) p.push('does not name OpenVehicle ' + u); });
  if (!t.includes('https://dawnsci.dawnstudio.app/oracle.js')) p.push('does not point at oracle.js (the data recipe)');
  const n = /\b(\d+) physical constants/.exec(t);
  if (!n || Number(n[1]) !== O.graded().length) p.push('graded count ' + (n && n[1]) + ' != oracle ' + O.graded().length);
  return p;
}
ok(llmsProblems(llms).length === 0, 'llms.txt valid: ' + llmsProblems(llms).join('; '));
ok(llmsProblems('<!DOCTYPE html><html>DawnSci</html>').length > 0, 'llmsProblems rejects the HTML fallback');
ok(llmsProblems(llms.replace('https://openvehicle.dawnstudio.app/mcp', 'x')).length > 0, 'llmsProblems rejects llms.txt without the OpenVehicle MCP');

// --- MCP seam: the stdio server agents run (mcp.js over the same ask() core) ----------------
const M = require('./mcp.js');
function schemaProblems(v, sc, at) {
  at = at || '$'; const p = [];
  const typeOk = t => t === 'null' ? v === null : t === 'array' ? Array.isArray(v) : t === 'object' ? (v !== null && typeof v === 'object' && !Array.isArray(v)) : typeof v === t;
  if (sc.anyOf) { if (!sc.anyOf.some(s => schemaProblems(v, s, at).length === 0)) p.push(at + ' matches no anyOf'); return p; }
  if (sc.type && ![].concat(sc.type).some(typeOk)) return [at + ' not ' + sc.type];
  if ('const' in sc && v !== sc.const) p.push(at + ' != const');
  if (sc.enum && sc.enum.indexOf(v) === -1) p.push(at + ' not in enum');
  if (sc.required) sc.required.forEach(k => { if (!(k in v)) p.push(at + '.' + k + ' missing'); });
  if (sc.properties && v && typeof v === 'object') Object.keys(sc.properties).forEach(k => { if (k in v) p.push.apply(p, schemaProblems(v[k], sc.properties[k], at + '.' + k)); });
  if (sc.items && Array.isArray(v)) v.forEach((x, i) => p.push.apply(p, schemaProblems(x, sc.items, at + '[' + i + ']')));
  return p;
}
const askQs = O.graded().map(x => x.id).concat(O.REFUSED.map(x => x.en), ['speed of light', 'constant', 'zzzz-not-a-constant', ' ']);
askQs.forEach(q => ok(schemaProblems(O.ask(q), M.OUTPUT_SCHEMA).length === 0, 'mcp outputSchema accepts ask(' + JSON.stringify(q) + '): ' + schemaProblems(O.ask(q), M.OUTPUT_SCHEMA).join('; ')));
ok(schemaProblems({ format: 'dawnsci.answer/v1', query: 'x', grade: 'Z' }, M.OUTPUT_SCHEMA).length > 0 && schemaProblems({ format: 'x', query: 'x', grade: 'A' }, M.OUTPUT_SCHEMA).length > 0, 'mcp outputSchema rejects a bad grade / format');
// Real process: node cli.js mcp, newline-delimited JSON-RPC in, stdout must be JSON-RPC only.
const rpc = (method, params, id) => JSON.stringify(Object.assign({ jsonrpc: '2.0', method }, id === undefined ? {} : { id }, params ? { params } : {}));
const MV = { _meta: { 'io.modelcontextprotocol/protocolVersion': M.MODERN, 'io.modelcontextprotocol/clientCapabilities': {} } };
const call = (id, args, extra) => rpc('tools/call', Object.assign({ name: 'dawnsci_ask', arguments: args }, extra), id);
const lines = [
  rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } }, 1),
  rpc('notifications/initialized'),
  rpc('tools/list', {}, 2),
  call(3, { quantity: 'speed of light' }),
  call(4, { quantity: 'hubble' }),
  call(5, { quantity: 'constant' }),
  call(6, {}),
  rpc('tools/call', { name: 'nope', arguments: {} }, 7),
  rpc('frobnicate', {}, 8),
  'this is not json',
  rpc('server/discover', MV, 9),
  call(10, { quantity: 'G' }, MV),
  rpc('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': '1999-01-01' } }, 11),
  rpc('initialize', { protocolVersion: '1999-01-01', capabilities: {}, clientInfo: { name: 't', version: '0' } }, 12),
  rpc('ping', {}, 13)
];
const mp = spawnSync(process.execPath, [path.join(__dirname, 'cli.js'), 'mcp'], { input: lines.join('\n') + '\n', encoding: 'utf8', timeout: 10000 });
const outLines = mp.stdout.split('\n').filter(Boolean);
let resp = []; try { resp = outLines.map(l => JSON.parse(l)); } catch (_) { resp = null; }
ok(mp.status === 0 && resp !== null, 'mcp: exits 0 when stdin closes; every stdout line is JSON (' + mp.status + ')');
resp = resp || [];
const byRid = id => resp.find(x => x.id === id) || {};
ok(resp.length === lines.length - 1, 'mcp: one reply per request, none for the notification (' + resp.length + ')');
ok(byRid(1).result && byRid(1).result.protocolVersion === '2025-06-18' && byRid(1).result.serverInfo.name === 'dawnsci' && byRid(1).result.capabilities.tools, 'mcp initialize: echoes a supported version, serverInfo, tools capability');
const tl = (byRid(2).result || {}).tools || [];
ok(tl.length === 1 && tl[0].name === 'dawnsci_ask' && tl[0].inputSchema.required.join() === 'quantity' && tl[0].outputSchema && tl[0].annotations.readOnlyHint === true, 'mcp tools/list: dawnsci_ask(quantity), outputSchema, read-only');
ok(/openvehicle\.dawnstudio\.app\/mcp/.test(tl[0] && tl[0].description) && O.graded().every(x => tl[0].description.includes(x.id)), 'mcp tool description names OpenVehicle (facts) + every graded id');
let res = byRid(3).result || {};
ok(res.isError === false && JSON.stringify(res.structuredContent) === JSON.stringify(O.ask('speed of light')) && res.content[0].text === JSON.stringify(O.ask('speed of light')), 'mcp ask "speed of light": structuredContent + text == oracle ask(), unchanged');
res = byRid(4).result || {};
ok(res.isError === false && res.structuredContent && isRefusal(res.structuredContent, 'refused'), 'mcp ask hubble: grade R refused, no value, isError false (a refusal is the answer)');
res = byRid(5).result || {};
ok(res.structuredContent && isRefusal(res.structuredContent, 'ambiguous') && res.structuredContent.candidates.length > 1, 'mcp ambiguous: candidates, never a picked value');
res = byRid(6).result || {};
ok(res.isError === true && !res.structuredContent && /quantity/.test(res.content[0].text), 'mcp missing quantity: isError true (execution error), no answer');
ok(byRid(7).error && byRid(7).error.code === -32602, 'mcp unknown tool: -32602');
ok(byRid(8).error && byRid(8).error.code === -32601, 'mcp unknown method: -32601');
ok(resp.some(x => x.id === null && x.error && x.error.code === -32700), 'mcp bad JSON: -32700 parse error');
res = byRid(9).result || {};
ok(res.resultType === 'complete' && res.supportedVersions.includes(M.MODERN) && res.supportedVersions.includes('2025-11-25') && res.capabilities.tools && res.cacheScope === 'public' && res._meta['io.modelcontextprotocol/serverInfo'].name === 'dawnsci', 'mcp server/discover (2026-07-28): versions, capabilities, serverInfo');
res = byRid(10).result || {};
ok(res.resultType === 'complete' && res.structuredContent && res.structuredContent.id === 'g', 'mcp modern per-request version: answered statelessly with resultType');
ok(byRid(11).error && byRid(11).error.code === -32022 && byRid(11).error.data.supported.includes(M.MODERN), 'mcp unsupported version: -32022 with supported list');
ok(byRid(12).result && M.LEGACY.includes(byRid(12).result.protocolVersion), 'mcp initialize with unknown version: answers a supported legacy one');
ok(byRid(13).result && !byRid(13).error, 'mcp ping');
ok(cli('mcp', 'extra').status === 2, 'cli mcp with arguments: usage error, exit 2');
const mcpSrc = fs.readFileSync(path.join(__dirname, 'mcp.js'), 'utf8');
ok(!/\d\.\d{3,}/.test(mcpSrc) && !/process\.stdout\.write|console\.log/.test(mcpSrc.replace(/output = output \|\| process\.stdout/, '')), 'mcp.js holds no numbers of its own and never writes stdout outside the JSON-RPC writer');
ok(pkg.files.includes('mcp.js'), 'package.json files ship mcp.js');
ok(html.includes('npx -y github:hectorchanht/dawnsci mcp') && /MCP server[^"]*shipped/.test(html), 'page shows the MCP wiring line + ROADMAP marks the MCP server shipped');
ok(/MCP server shipped/.test(status[1] || '') && /MCP server 已上線/.test(status[2] || ''), 'STATUS (en + zh) records the MCP server');
ok(llms.includes('npx -y github:hectorchanht/dawnsci mcp') && llms.includes('dawnsci_ask') && !/MCP server: not yet/.test(llms), 'llms.txt wires the MCP server');

// --- functions: xyk.swap is recomputed, not trusted ------------------------------------------
// Independent check: Uniswap v2's own getAmountIn (UniswapV2Library.sol), in integers (BigInt),
// with ETH at 18 decimals and USDC at 6. The float function must agree within on-chain rounding (≤ 2 USDC base units).
const S = O.xyk && O.xyk.swap;
ok(typeof S === 'function' && O.fn('xyk.swap') === S, 'oracle.js exports xyk.swap (DawnSciOracle.xyk.swap and fn("xyk.swap"))');
function v2AmountIn(amountOut, reserveIn, reserveOut, feeOn) {
  const num = reserveIn * amountOut * 1000n, den = (reserveOut - amountOut) * (feeOn ? 997n : 1000n);
  return num / den + 1n; // Uniswap v2 rounds up by one unit
}
const E18 = 10n ** 18n, E6 = 10n ** 6n;
const toUnits = (v, d) => BigInt(Math.round(v * 1e6)) * d / E6;
[[10, 20000, 1], [10, 20000, 0.5], [10, 20000, 9], [10, 20000, 0.01], [3.5, 7000, 2.25], [1000, 2e6, 999]].forEach(([x, y, out]) => [0, 0.003].forEach(fee => {
  const r = S({ x, y, out, fee });
  const ref = Number(v2AmountIn(toUnits(out, E18), toUnits(y, E6), toUnits(x, E18), fee > 0)) / 1e6;
  ok(r.grade === 'A' && Math.abs(r.pay - ref) <= 2e-6, `xyk.swap pay == Uniswap v2 getAmountIn (within 1 USDC unit of on-chain rounding): x=${x} y=${y} out=${out} fee=${fee} → ${r.pay} vs ${ref}`);
  ok(r.x1 === x - out && r.y1 === y + r.pay && r.k0 === x * y, 'xyk.swap reserves move by out / pay: ' + [x, y, out, fee]);
  ok(fee === 0 ? rel(r.k1, r.k0) < 1e-12 : r.k1 > r.k0, 'xyk.swap keeps k (fee off) or grows it (fee stays in pool): ' + [x, y, out, fee]);
  ok(rel(r.priceBefore, y / x) < 1e-15 && rel(r.priceAfter, r.y1 / r.x1) < 1e-15 && rel(r.avgPrice, r.pay / out) < 1e-15 && rel(1 + r.impact, r.avgPrice / r.priceBefore) < 1e-12 && r.impact > 0,
    'xyk.swap prices and impact are consistent: ' + [x, y, out, fee]);
}));
const wx = S({ x: 10, y: 20000, out: 1, fee: 0 });
ok(wx.k0 === 200000 && Math.abs(wx.y1 - 200000 / 9) < 1e-9 && Math.abs(wx.pay - 20000 / 9) < 1e-9 && wx.priceBefore === 2000, 'worked example 10 / 20,000, take 1 → y1 = 22,222.22, pay 2,222.22, price 2,000');
ok(wx.format === 'dawnsci.fn/v1' && wx.fn === 'xyk.swap' && wx.basis.en && wx.basis.zh && wx.page.endsWith('#f-xyk-swap'), 'xyk.swap answer carries format, basis (EN + 繁中) and page link');
[{ x: 10, y: 20000, out: 0 }, { x: 10, y: 20000, out: 10 }, { x: 10, y: 20000, out: 11 }, { x: 10, y: 20000, out: -1 }, { x: 0, y: 20000, out: 1 },
 { x: 10, y: -5, out: 1 }, { x: 10, y: 20000, out: NaN }, { x: '10', y: 20000, out: 1 }, { x: 10, y: 20000, out: 1, fee: 0.01 }, { x: 10, y: 20000, out: Infinity }, null
].forEach(a => { const r = S(a); ok(r.grade === 'R' && r.reason === 'bad-input' && r.why.en && r.why.zh && !('pay' in r) && !('y1' in r), 'xyk.swap refuses bad input with a reason and no number: ' + JSON.stringify(a)); });
ok(O.FUNCTIONS.every(f => f.id && f.en && f.zh && f.signature && f.basis.en && f.basis.zh && f.fn(f.example).grade === 'A'), 'every function entry is bilingual and its example grades A');
const fdoc = { getElementById: id => id === 'fnRows' ? (fdoc.el = fdoc.el || { innerHTML: '' }) : null };
ok(O.renderFunctions(fdoc, 'en') === 2 && fdoc.el.innerHTML.includes('id="f-xyk-swap"') && fdoc.el.innerHTML.includes('2,222.22') && fdoc.el.innerHTML.includes('22,222.22'), 'page renders xyk.swap with its worked example computed by the function');
ok(O.renderFunctions(fdoc, 'zh') === 2 && fdoc.el.innerHTML.includes('付 2,222.22'), 'functions render in 繁中');
ok(html.includes('id="fnRows"') && /DawnSciOracle\.renderFunctions\(document,L\)/.test(html), 'page has the functions table and renders it on every language switch');
ok(/First function shipped: xyk\.swap/.test(status[1] || '') && /第一個函數已上線：xyk\.swap/.test(status[2] || ''), 'STATUS (en + zh) records the first function');
ok(/Functions:[^"]*xyk\.swap[^"]*shipped/.test(html), 'ROADMAP marks functions shipped');

// --- functions: il.loss is recomputed from two xyk.swap pool states, not from its formula ----
// Independent check: a 10 ETH / 20,000 USDC pool (P0 = 2,000). An arbitrageur moves the pool to P1 = r·P0
// with one fee-off xyk.swap (takes ETH out when r > 1; takes USDC out, paying ETH, when r < 1 — the same
// function with the tokens swapped). LP value = x1·P1 + y1; hold value = x0·P1 + y0; IL = LP / hold − 1.
const IL = O.il && O.il.loss;
ok(typeof IL === 'function' && O.fn('il.loss') === IL, 'oracle.js exports il.loss (DawnSciOracle.il.loss and fn("il.loss"))');
function ilFromPool(r) {
  const x0 = 10, y0 = 20000, k = x0 * y0, P1 = r * (y0 / x0);
  if (r === 1) return 0;
  let x1, y1;
  if (r > 1) { const s = S({ x: x0, y: y0, out: x0 - Math.sqrt(k / P1), fee: 0 }); x1 = s.x1; y1 = s.y1; }
  else { const s = S({ x: y0, y: x0, out: y0 - Math.sqrt(k * P1), fee: 0 }); x1 = s.y1; y1 = s.x1; }
  ok(rel(y1 / x1, P1) < 1e-9, 'pool state after arbitrage sits at the new price P1 = r·P0 (r=' + r + ')');
  return (x1 * P1 + y1) / (x0 * P1 + y0) - 1;
}
[1, 1.1, 1.25, 1.5, 2, 3, 4, 5, 10, 100, 0.9, 0.75, 0.5, 0.25, 0.2, 0.1, 0.01].forEach(r => {
  const a = IL({ r }), ref = ilFromPool(r);
  ok(a.grade === 'A' && Math.abs(a.loss - ref) < 1e-12, `il.loss == LP vs hold from two xyk.swap pool states: r=${r} → ${a.loss} vs ${ref}`);
  ok(a.loss <= 0 && rel(1 + a.loss, a.lpValue / a.holdValue) < 1e-12 && rel(a.lpValue, Math.sqrt(r)) < 1e-15 && rel(a.holdValue, (1 + r) / 2) < 1e-15, 'il.loss loss = lp/hold − 1, never a gain: r=' + r);
  ok(Math.abs(a.loss - IL({ r: 1 / r }).loss) < 1e-12, 'il.loss is symmetric, loss(r) == loss(1/r): r=' + r);
});
ok(IL({ r: 1 }).loss === 0, 'il.loss is exactly 0 when the price does not move');
ok(Math.abs(IL({ r: 4 }).loss + 0.2) < 1e-15 && Math.abs(IL({ r: 0.25 }).loss + 0.2) < 1e-15, 'il.loss: price ×4 or ÷4 → exactly −20% (2·2/5 − 1)');
ok(Math.abs(IL({ r: 2 }).loss - (2 * Math.SQRT2 / 3 - 1)) < 1e-15 && IL({ r: 2 }).loss.toFixed(4) === '-0.0572', 'il.loss: price ×2 → −5.72%');
const wi = IL({ r: 4 });
ok(wi.format === 'dawnsci.fn/v1' && wi.fn === 'il.loss' && wi.basis.en && wi.basis.zh && wi.page.endsWith('#f-il-loss') && wi.checked === O.CHECKED, 'il.loss answer carries format, basis (EN + 繁中) and page link');
[{ r: 0 }, { r: -1 }, { r: NaN }, { r: Infinity }, { r: -Infinity }, { r: '4' }, { r: null }, {}, null, undefined].forEach(a => {
  const r = IL(a);
  ok(r.grade === 'R' && r.reason === 'bad-input' && r.why.en && r.why.zh && !('loss' in r) && !('lpValue' in r), 'il.loss refuses bad input with a reason and no number: ' + JSON.stringify(a));
});
const fdoc2 = { getElementById: id => id === 'fnRows' ? (fdoc2.el = fdoc2.el || { innerHTML: '' }) : null };
ok(O.renderFunctions(fdoc2, 'en') === 2 && fdoc2.el.innerHTML.includes('id="f-il-loss"') && fdoc2.el.innerHTML.includes('loss -20.00%') && fdoc2.el.innerHTML.includes('holding worth 2.5'), 'page renders il.loss with its worked example computed by the function');
O.renderFunctions(fdoc2, 'zh');
ok(fdoc2.el.innerHTML.includes('損失 -20.00%') && fdoc2.el.innerHTML.includes('無常損失'), 'il.loss renders in 繁中');
ok(/Second function shipped: il\.loss/.test(status[1] || '') && /第二個函數已上線：il\.loss/.test(status[2] || ''), 'STATUS (en + zh) records il.loss');
ok(/Functions:[^"]*il\.loss[^"]*shipped/.test(html), 'ROADMAP lists il.loss as shipped');
ok(/il\.loss/.test(fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8')) && /il\.loss/.test(llms), 'README and llms.txt document il.loss');

// --- live -------------------------------------------------------------------------------
async function live() {
  const md5 = b => crypto.createHash('md5').update(b).digest('hex');
  for (const f of ['index.html', 'oracle.js', 'cli.js', 'mcp.js', 'llms.txt']) {
    const r = await fetch('https://dawnsci.dawnstudio.app/' + (f === 'index.html' ? '' : f) + '?t=' + Date.now());
    const body = Buffer.from(await r.arrayBuffer());
    ok(r.status === 200, 'live ' + f + ' 200');
    ok(md5(body) === md5(fs.readFileSync(path.join(__dirname, f))), 'live ' + f + ' MD5 == repo (' + md5(body) + ')');
    if (f === 'llms.txt') {
      ok(/^text\/plain/.test(r.headers.get('content-type') || ''), 'live llms.txt is text/plain, not the HTML fallback (' + r.headers.get('content-type') + ')');
      ok(llmsProblems(body.toString('utf8')).length === 0, 'live llms.txt names OpenVehicle: ' + llmsProblems(body.toString('utf8')).join('; '));
    }
  }
}
(process.argv.includes('--live') ? live() : Promise.resolve()).then(() => {
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
});

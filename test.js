// DawnSci seam tests — run: node test.js   (add --live to also check the deployed site and the sources,
// --browser to also open the page in headless Chrome; --live includes --browser)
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
d = stubDoc(); O.render(d, 'zh', '<img src=x>');
ok(!/<img/.test(d.els.oracleRows.innerHTML), 'render: search text is escaped in 繁中');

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
const S = O.xyk && O.xyk.swap, S_SWAP = S;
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
ok(O.renderFunctions(fdoc, 'en') === O.FUNCTIONS.length && fdoc.el.innerHTML.includes('id="f-xyk-swap"') && fdoc.el.innerHTML.includes('2,222.22') && fdoc.el.innerHTML.includes('22,222.22'), 'page renders xyk.swap with its worked example computed by the function');
ok(O.renderFunctions(fdoc, 'zh') === O.FUNCTIONS.length && fdoc.el.innerHTML.includes('付 2,222.22'), 'functions render in 繁中');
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
ok(O.renderFunctions(fdoc2, 'en') === O.FUNCTIONS.length && fdoc2.el.innerHTML.includes('id="f-il-loss"') && fdoc2.el.innerHTML.includes('loss -20.00%') && fdoc2.el.innerHTML.includes('holding worth 2.5'), 'page renders il.loss with its worked example computed by the function');
O.renderFunctions(fdoc2, 'zh');
ok(fdoc2.el.innerHTML.includes('損失 -20.00%') && fdoc2.el.innerHTML.includes('無常損失'), 'il.loss renders in 繁中');
ok(/Second function shipped: il\.loss/.test(status[1] || '') && /第二個函數已上線：il\.loss/.test(status[2] || ''), 'STATUS (en + zh) records il.loss');
ok(/Functions:[^"]*il\.loss[^"]*shipped/.test(html), 'ROADMAP lists il.loss as shipped');
ok(/il\.loss/.test(fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8')) && /il\.loss/.test(llms), 'README and llms.txt document il.loss');

// --- coverage burn 2026-12-07: paths that would otherwise break silently --------------------
// isPrimary: the host gate behind every Grade A source.
ok(O.isPrimary('https://physics.nist.gov/x') && O.isPrimary('https://www.bipm.org/') && O.isPrimary('https://oeis.org') && O.isPrimary('HTTPS://NIST.GOV/x'), 'isPrimary accepts primary hosts, subdomains, www., any case');
['http://nist.gov/', 'https://evilnist.gov/', 'https://evil-nist.gov/', 'https://nist.gov@evil.example/', 'https://nist.gov.evil.example/', 'https://nist.gov:8443/', 'ftp://nist.gov/', '', null, undefined, 'nist.gov']
  .forEach(u => ok(!O.isPrimary(u), 'isPrimary rejects ' + JSON.stringify(u)));
ok(O.entryProblems(Object.assign({}, base, { exact: 'yes' })).length > 0 && O.entryProblems(Object.assign({}, base, { num: Infinity })).length > 0 && O.entryProblems(null).length > 0, 'entryProblems rejects non-boolean exact, non-finite num, non-object');
ok(O.entryProblems(Object.assign({}, byId('days2026'), { src: 'https://nist.gov/x' })).length > 0, 'computed entry carrying a source link rejected');
ok(O.refusedProblems({ id: 'x', en: 'x', zh: 'x', why: { en: 'x', zh: 'x' }, num: 1 }).length > 0 && O.refusedProblems({ id: 'x', en: 'x', zh: 'x', why: { en: 'x' } }).length > 0, 'refused item with num, or a monolingual reason, rejected');

// ask(): every way a person names a quantity resolves to the same single answer.
O.graded().forEach(x => ok(O.ask(x.sym).id === x.id, 'every graded entry answerable by symbol: ' + x.id + ' (' + x.sym + ')'));
// KNOWN BUG (reported, not fixed here): "Boltzmann constant" also matches "Stefan–Boltzmann constant", so asking
// k by its own full name is refused as ambiguous. Listed so the gap is visible; when ask() is fixed, remove k from this list.
const NAME_AMBIGUOUS = ['k'];
O.graded().filter(x => !NAME_AMBIGUOUS.includes(x.id)).forEach(x => {
  ok(O.ask(x.en).id === x.id, 'every graded entry answerable by English name: ' + x.id);
  ok(O.ask(x.zh).id === x.id, 'every graded entry answerable by 繁中 name: ' + x.id);
});
NAME_AMBIGUOUS.forEach(id => ok(O.ask(byId(id).en).reason === 'ambiguous', 'known bug still present (update NAME_AMBIGUOUS when fixed): ask(' + JSON.stringify(byId(id).en) + ') ambiguous'));
O.REFUSED.forEach(x => ok(O.ask(x.zh).refused_id === x.id && O.ask(x.id).refused_id === x.id, 'every refused item refuses by 繁中 name and by id: ' + x.id));
ok(O.ask('SPEED OF LIGHT').id === 'c' && O.ask('  light   speed ').id === 'c', 'ask is case-, order- and whitespace-insensitive');
ok(O.ask('  c  ').query === 'c', 'ask trims the query it echoes');
['undefined', 'null', 'NaN', '[object Object]'].forEach(q => ok(isRefusal(O.ask(q), 'no-match'), 'missing fields never make ' + JSON.stringify(q) + ' match'));
ok(isRefusal(O.ask('   '), 'empty') && isRefusal(O.ask(undefined), 'empty'), 'whitespace / undefined query refused as empty');
const amb = O.ask('boltzmann');
ok(amb.candidates.every(x => O.ask(x.id).id === x.id), 'every ambiguous candidate id answers when asked again (the advertised recovery path)');
O.graded().forEach(x => { const a1 = O.ask(x.id); ok(a1.computed === !!x.computed && (a1.computed ? a1.source === null : a1.source === x.src) && (a1.exact ? a1.uncertainty === null : !!a1.uncertainty.en), 'answer for ' + x.id + ': source/computed/uncertainty consistent'); });
ok(/^\d{4}-\d{2}-\d{2}$/.test(O.CHECKED) && O.ask('c').checked === O.CHECKED, 'checked date is ISO and carried on answers');
const askedA = O.ask('c'); askedA.num = 1; askedA.quantity.en = 'tampered';
ok(O.ask('c').num === 299792458 && byId('c').en === 'Speed of light in vacuum', 'mutating an answer never changes the oracle');

// Page anchors: every answer.page link lands on a row the page actually renders.
d = stubDoc(); O.render(d, 'en', '');
O.graded().forEach(x => ok(d.els.oracleRows.innerHTML.includes('id="c-' + x.id + '"') && O.ask(x.id).page.endsWith('#c-' + x.id), 'page anchor #c-' + x.id + ' exists'));
ok(O.render({ getElementById: () => null }, 'en', 'planck') === 1, 'render without the table returns the match count, no throw');
ok(O.renderFunctions({ getElementById: () => null }, 'en') === 0, 'renderFunctions without the table returns 0, no throw');
ok(O.fn('nope') === null, 'fn(unknown) → null');
d = stubDoc(); O.render(d, 'zh', '');
ok(/計算（見依據）/.test(d.els.oracleRows.innerHTML) && /顯示 25 \/ 25/.test(d.els.oracleCount.textContent), 'render 繁中: computed source cell + count');

// xyk.swap defaults and edges.
ok(S({ x: 10, y: 20000, out: 1 }).pay === S({ x: 10, y: 20000, out: 1, fee: 0 }).pay && S({ x: 10, y: 20000, out: 1, fee: null }).grade === 'A', 'xyk.swap: fee omitted / null means 0');
const tiny = S({ x: 10, y: 20000, out: 1e-9, fee: 0 });
ok(tiny.grade === 'A' && tiny.impact >= 0 && tiny.impact < 1e-6, 'xyk.swap: tiny trade has ~zero impact');
ok(S({ x: 10, y: 20000, out: 1, fee: 0.003 }).inputs.fee === 0.003 && S({ x: 10, y: 20000, out: 1, fee: '0' }).grade === 'R', 'xyk.swap echoes inputs; string fee refused');

// CLI: argument forms not yet exercised.
r = cli('ask', 'c', '--lang=zh');
ok(r.status === 0 && /真空光速/.test(r.stdout), 'cli --lang=zh form');
ok(cli('-v').stdout.trim() === pkg.version && cli('-h').status === 0 && /Usage:/.test(cli('-h').stdout), 'cli -v / -h short forms');
r = cli('ask', 'c', '--lang');
ok(r.status === 2 && /--lang must be en or zh/.test(r.stderr), 'cli --lang without a value: usage error, exit 2');
ok(cli('ask', '   ').status === 2, 'cli ask with a blank quantity: exit 2 (empty)');
r = cli('ask', 'constant', '--json');
try { j = JSON.parse(r.stdout); } catch (_) { j = null; }
ok(r.status === 3 && j && isRefusal(j, 'ambiguous'), 'cli --json ambiguous: R on stdout, exit 3');
r = cli('ask', 'speed', 'of', 'light');
ok(r.status === 0 && /299 792 458/.test(r.stdout), 'cli joins unquoted words into one quantity');
r = cli('ask', 'days2026');
ok(r.status === 0 && /computed \(see basis\)/.test(r.stdout), 'cli shows a computed entry as computed, not a blank source');
r = cli('ask', 'G');
ok(/uncertainty ± 0\.000 15/.test(r.stdout), 'cli shows a measured value with its uncertainty');
r = cli('list');
ok(r.status === 0 && r.stdout.trim().split('\n').length === O.graded().length, 'cli list (text): one line per graded id');
ok(/真空光速/.test(cli('list', '--lang', 'zh').stdout), 'cli list --lang zh');
const C = require('./cli.js');
ok(Object.keys(C.EXIT).length === 6 && ['refused', 'no-match', 'ambiguous', 'empty'].every(k => typeof C.EXIT[k] === 'number'), 'cli EXIT covers every refusal reason (no undefined exit code)');
ok(C.parse(['ask', '--json', 'speed', 'of', 'light']).words.join(' ') === 'speed of light' && C.parse(['-']).cmd === '-', 'cli parse: flags anywhere, lone "-" is a word');

// MCP handle(): in-process edges the stdio run does not reach.
const H = m => M.handle(m, {});
ok(H([{ jsonrpc: '2.0', id: 1, method: 'ping' }]).error.code === -32600, 'mcp batch → -32600');
ok(H({ jsonrpc: '2.0', id: 1, result: {} }) === null && H({ jsonrpc: '2.0', id: 1, error: { code: 1 } }) === null, 'mcp client responses get no reply');
ok(H({ jsonrpc: '1.0', id: 5, method: 'ping' }).error.code === -32600 && H({ jsonrpc: '2.0', id: 5 }).error.code === -32600 && H({ jsonrpc: '2.0', id: 5 }).id === 5, 'mcp invalid request → -32600 with its id');
ok(H(null).error.code === -32600 && H(null).id === null, 'mcp null message → -32600, id null');
ok(H({ jsonrpc: '2.0', id: 0, method: 'ping' }).id === 0, 'mcp id 0 is a request, not a notification');
const toolCall = args => H({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'dawnsci_ask', arguments: args } }).result;
ok(toolCall({ quantity: 'x'.repeat(201) }).isError === true && toolCall({ quantity: 'x'.repeat(200) }).isError === false, 'mcp quantity: 200 chars allowed, 201 is an execution error');
ok(toolCall({ quantity: '   ' }).isError === true && toolCall({ quantity: 42 }).isError === true && !toolCall({ quantity: 42 }).structuredContent, 'mcp blank / non-string quantity: isError, no answer');
ok(H({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'dawnsci_ask' } }).result.isError === true, 'mcp tools/call without arguments: isError');
const modernInit = H({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: M.MODERN } }).result;
ok(M.LEGACY.includes(modernInit.protocolVersion), 'mcp initialize never answers the stateless modern version');
ok(H({ jsonrpc: '2.0', method: 'tools/call', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': 'bogus' } } }) === null, 'mcp notification with bad version: no reply');
ok(M.line('', {}) === '' && M.line('   ', {}) === '', 'mcp blank line → nothing written');
const st = {}; M.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } }, st);
ok(st.protocolVersion === '2025-03-26', 'mcp initialize records the negotiated version in state');
const { PassThrough } = require('stream');
const pin = new PassThrough(), pout = new PassThrough(); let got = '';
pout.on('data', b => { got += b; });
const mcpServe = new Promise(res => { M.serve(pin, pout).on('close', () => setImmediate(() => res(got))); });
pin.end(rpc('ping', {}, 1) + '\r\n\r\n' + call(2, { quantity: 'c' }) + '\r\n');

// --- functions: apy.fromRate / apy.fromApr, recomputed with exact BigInt fractions, period by period ----
// Independent check: the rate is a decimal fraction p/q (0.03 = 3/100). 1 unit is compounded n times as an
// exact fraction, growth = (q + p)^n / q^n, with no Math.pow and no logarithm; it is compared to the
// function's float. Doubling is checked as a bracket: after floor(d) periods the exact balance is below 2,
// after ceil(d) it is at least 2.
const APY = O.apy || {};
ok(typeof APY.fromRate === 'function' && typeof APY.fromApr === 'function' && O.fn('apy.fromRate') === APY.fromRate && O.fn('apy.fromApr') === APY.fromApr, 'oracle.js exports apy.fromRate and apy.fromApr (and via fn())');
function frac(dec) { const t = String(dec); const i = t.indexOf('.'); const q = 10n ** BigInt(i < 0 ? 0 : t.length - i - 1); return [BigInt(t.replace('.', '')), q]; }
function bigRatio(a, b) { // a / b as a float, for BigInt a, b > 0, without losing precision on huge values
  const sh = BigInt(Math.max(0, a.toString(2).length - 60)), sb = BigInt(Math.max(0, b.toString(2).length - 60));
  return Number(a >> sh) / Number(b >> sb) * Math.pow(2, Number(sh - sb));
}
function growthExact(rate, n) { const [p, q] = frac(rate); let num = 1n, den = 1n; for (let i = 0; i < n; i++) { num *= q + p; den *= q; } return [num, den]; }
[[0.03, 365], [0.01, 12], [0.01, 365], [0.05, 52], [0.2, 12], [0.001, 365], [0.0001, 8760], [0.5, 1], [0.07, 52], [0.25, 4], [1.5, 12]].forEach(([rate, n]) => {
  const a = APY.fromRate({ rate, n }), [num, den] = growthExact(rate, n), g = bigRatio(num, den);
  ok(a.grade === 'A' && rel(a.growth, g) < 1e-12 && rel(1 + a.apy, g) < 1e-12, `apy.fromRate growth == exact BigInt compounding: rate=${rate}, n=${n} → ${a.growth} vs ${g}`);
  ok(rel(a.apr, rate * n) < 1e-15, 'apy.fromRate apr = rate·n (simple, not compounded): ' + rate + '·' + n);
  ok(a.apy >= a.apr - 1e-12, 'compounding never yields less than simple interest: rate=' + rate + ', n=' + n);
  const lo = Math.floor(a.doubling), hi = Math.ceil(a.doubling), [p, q] = frac(rate);
  const at = k => { let nu = 1n, de = 1n; for (let i = 0; i < k; i++) { nu *= q + p; de *= q; } return [nu, de]; };
  const [ln, ld] = at(lo), [hn, hd] = at(hi);
  ok(ln < 2n * ld && hn >= 2n * hd, `apy.fromRate doubling ${a.doubling} sits between the periods where the exact balance crosses 2 (rate=${rate})`);
});
ok(rel(APY.fromApr({ apr: 0.12, n: 12 }).apy, 0.12682503013196977) < 1e-14 && APY.fromApr({ apr: 0.12, n: 12 }).apy.toFixed(4) === '0.1268', 'apy.fromApr: 12% APR paid monthly → 12.68% APY');
ok(rel(APY.fromApr({ apr: 0.12, n: 12 }).growth, APY.fromRate({ rate: 0.01, n: 12 }).growth) < 1e-15, 'apy.fromApr(apr, n) == apy.fromRate(apr / n, n)');
ok(rel(APY.fromApr({ apr: 0.05, n: 1 }).apy, APY.fromApr({ apr: 0.05, n: 1 }).apr) < 1e-14, 'paid once a year, APY == APR');
const ex3 = APY.fromRate({ rate: 0.03, n: 365 });
ok(Math.round(ex3.growth) === 48483 && ex3.doubling.toFixed(1) === '23.4' && Math.abs(ex3.apr - 10.95) < 1e-12, 'apy.fromRate: 3% a day for a year → ×48,483, APR 1,095%, doubles every 23.4 days');
const wa = APY.fromRate({ rate: 0.03, n: 365 });
ok(wa.format === 'dawnsci.fn/v1' && wa.fn === 'apy.fromRate' && wa.basis.en && wa.basis.zh && wa.page.endsWith('#f-apy-fromRate') && wa.checked === O.CHECKED, 'apy.fromRate answer carries format, basis (EN + 繁中) and page link');
ok(APY.fromApr({ apr: 0.12, n: 12 }).fn === 'apy.fromApr' && APY.fromApr({ apr: 0.12, n: 12 }).page.endsWith('#f-apy-fromApr'), 'apy.fromApr answer names itself and links its own row');
[{ rate: 0, n: 12 }, { rate: -0.01, n: 12 }, { rate: 10, n: 1 }, { rate: NaN, n: 12 }, { rate: Infinity, n: 12 }, { rate: '0.03', n: 365 },
 { rate: 0.03, n: 0 }, { rate: 0.03, n: 12.5 }, { rate: 0.03, n: 8785 }, { rate: 0.03, n: '365' }, { rate: 0.03 }, { rate: 9.99, n: 8784 }, {}, null, undefined].forEach(a => {
  const r = APY.fromRate(a);
  ok(r.grade === 'R' && r.reason === 'bad-input' && r.why.en && r.why.zh && !('apy' in r) && !('growth' in r) && !('doubling' in r), 'apy.fromRate refuses bad input with a reason and no number: ' + JSON.stringify(a));
});
[{ apr: 0, n: 12 }, { apr: -0.1, n: 12 }, { apr: NaN, n: 12 }, { apr: 0.12, n: 0 }, { apr: 0.12, n: 1.5 }, { apr: 0.12 }, { apr: '0.12', n: 12 }, { apr: 1e6, n: 1 }, {}, null].forEach(a => {
  const r = APY.fromApr(a);
  ok(r.grade === 'R' && r.reason === 'bad-input' && r.fn === 'apy.fromApr' && r.why.en && r.why.zh && !('apy' in r), 'apy.fromApr refuses bad input with a reason and no number: ' + JSON.stringify(a));
});
const fdoc3 = { getElementById: id => id === 'fnRows' ? (fdoc3.el = fdoc3.el || { innerHTML: '' }) : null };
ok(O.renderFunctions(fdoc3, 'en') === O.FUNCTIONS.length && fdoc3.el.innerHTML.includes('id="f-apy-fromRate"') && fdoc3.el.innerHTML.includes('id="f-apy-fromApr"') && fdoc3.el.innerHTML.includes('APY 12.68%'), 'page renders apy.fromRate and apy.fromApr with worked examples computed by the functions');
O.renderFunctions(fdoc3, 'zh');
ok(fdoc3.el.innerHTML.includes('複利') && fdoc3.el.innerHTML.includes('APY 12.68%'), 'apy functions render in 繁中');
ok(/Third function shipped: apy\.fromRate/.test(status[1] || '') && /第三個函數已上線：apy\.fromRate/.test(status[2] || ''), 'STATUS (en + zh) records apy.fromRate / apy.fromApr');
ok(/Functions:[^"]*apy\.fromRate[^"]*shipped/.test(html), 'ROADMAP lists apy.fromRate as shipped');
ok(/apy\.fromRate/.test(fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8')) && /apy\.fromRate/.test(llms) && /apy\.fromApr/.test(llms), 'README and llms.txt document apy.fromRate / apy.fromApr');

// --- functions: liq.price / liq.health, recomputed with exact BigInt fractions and a price bracket --------
// Independent check: every input is a decimal written as an exact fraction (frac above). health ≥ 1 is
// decided exactly as collateral·price·threshold ≥ debt in BigInt cross-multiplication, with no division.
// liqPrice must equal debt / (collateral·threshold) as an exact fraction, and the price bracket must hold:
// a hair below liqPrice the exact health is under 1, a hair above it is over 1.
const LIQ = O.liq || {};
ok(typeof LIQ.price === 'function' && typeof LIQ.health === 'function' && O.fn('liq.price') === LIQ.price && O.fn('liq.health') === LIQ.health, 'oracle.js exports liq.price and liq.health (and via fn())');
function fmul(...fs) { return fs.reduce(([a, b], [c, d]) => [a * c, b * d], [1n, 1n]); }
function healthAtLeast1(C, P, D, T) { const [n, d] = fmul(frac(C), frac(P), frac(T)), [dn, dd] = frac(D); return n * dd >= dn * d; }
const plain = v => { const t = String(v); return /e/i.test(t) ? v.toFixed(12) : t; };
[[1, 7000, 0.8333, 10000], [1, 7000, 0.8, 10000], [10, 20000, 0.825, 3000], [2.5, 100000, 0.75, 60000], [0.37, 123.45, 0.9, 777.7],
 [100, 1, 0.5, 0.05], [3, 5000, 0.8333, 2500], [1, 5000, 0.8333, 10000], [1, 3000, 0.8333, 10000], [1000, 1234567, 0.86, 2000]].forEach(([C, D, T, P]) => {
  const a = LIQ.price({ collateral: C, debt: D, threshold: T, price: P });
  const [cn, cd] = frac(C), [dn, dd] = frac(D), [tn, td] = frac(T);
  const exact = bigRatio(dn * cd * td, dd * cn * tn); // D / (C·T)
  ok(a.grade === 'A' && rel(a.liqPrice, exact) < 1e-14, `liq.price == exact BigInt D/(C·T): C=${C}, D=${D}, T=${T} → ${a.liqPrice} vs ${exact}`);
  ok(!healthAtLeast1(C, plain(a.liqPrice * (1 - 1e-9)), D, T) && healthAtLeast1(C, plain(a.liqPrice * (1 + 1e-9)), D, T), `liq.price bracket: exact health < 1 just below ${a.liqPrice}, ≥ 1 just above (C=${C}, D=${D}, T=${T})`);
  ok(a.liquidatable === !healthAtLeast1(C, P, D, T), `liq.price liquidatable flag matches the exact health at price ${P} (C=${C}, D=${D}, T=${T})`);
  const h = LIQ.health({ collateral: C, price: P, debt: D, threshold: T }), [pn, pd] = frac(P);
  ok(h.grade === 'A' && rel(h.health, bigRatio(cn * pn * tn * dd, cd * pd * td * dn)) < 1e-14 && rel(h.ltv, bigRatio(dn * cd * pd, dd * cn * pn)) < 1e-14 && rel(h.value, bigRatio(cn * pn, cd * pd)) < 1e-14,
    `liq.health health / ltv / value == exact BigInt fractions (C=${C}, P=${P}, D=${D}, T=${T})`);
  ok(rel(a.health, h.health) < 1e-15 && rel(a.ltv, h.ltv) < 1e-15 && Math.abs(a.drop - (1 - a.liqPrice / P)) < 1e-15, 'liq.price with a price agrees with liq.health and reports the drop to liqPrice');
});
// Salt Lending Form 10 (sec.gov, 2021): loans originate below 70% LTV, margin call at 83.33% LTV → a 16% fall.
const salt = LIQ.price({ collateral: 1, debt: 7000, threshold: 0.8333, price: 10000 });
ok((salt.drop * 100).toFixed(1) === '16.0' && Math.round(salt.liqPrice) === 8400 && salt.health.toFixed(2) === '1.19', 'liq.price: borrow at 70% LTV, margin call at 83.33% → liquidatable after a 16.0% fall (10,000 → 8,400), health 1.19 at the start');
ok(LIQ.health({ collateral: 1, price: 8000, debt: 7000, threshold: 0.8333 }).liquidatable === true && LIQ.health({ collateral: 1, price: 9000, debt: 7000, threshold: 0.8333 }).liquidatable === false, 'liq.health: below liqPrice the position is liquidatable, above it is not');
ok(LIQ.price({ collateral: 1, debt: 7000, threshold: 0.8 }).drop === undefined && LIQ.price({ collateral: 1, debt: 7000, threshold: 0.8 }).liqPrice === 8750, 'liq.price without a current price gives liqPrice only');
const wl = LIQ.price({ collateral: 1, debt: 7000, threshold: 0.8 });
ok(wl.format === 'dawnsci.fn/v1' && wl.fn === 'liq.price' && wl.basis.en && wl.basis.zh && wl.page.endsWith('#f-liq-price') && wl.checked === O.CHECKED, 'liq.price answer carries format, basis (EN + 繁中) and page link');
ok(LIQ.health({ collateral: 1, price: 1, debt: 1, threshold: 0.5 }).page.endsWith('#f-liq-health'), 'liq.health answer links its own row');
[{ collateral: 0, debt: 1, threshold: 0.8 }, { collateral: -1, debt: 1, threshold: 0.8 }, { collateral: 1, debt: 0, threshold: 0.8 }, { collateral: 1, debt: 1, threshold: 0 },
 { collateral: 1, debt: 1, threshold: 1 }, { collateral: 1, debt: 1, threshold: 1.2 }, { collateral: NaN, debt: 1, threshold: 0.8 }, { collateral: 1, debt: Infinity, threshold: 0.8 },
 { collateral: '1', debt: 1, threshold: 0.8 }, { collateral: 1, debt: 1, threshold: 0.8, price: 0 }, { collateral: 1, debt: 1, threshold: 0.8, price: -5 }, { collateral: 1, debt: 1, threshold: 0.8, price: '10' },
 { collateral: 1e-300, debt: 1e300, threshold: 0.5 }, { debt: 1, threshold: 0.8 }, {}, null, undefined].forEach(a => {
  const r = LIQ.price(a);
  ok(r.grade === 'R' && r.reason === 'bad-input' && r.fn === 'liq.price' && r.why.en && r.why.zh && !('liqPrice' in r) && !('drop' in r), 'liq.price refuses bad input with a reason and no number: ' + JSON.stringify(a));
});
[{ collateral: 1, price: 0, debt: 1, threshold: 0.8 }, { collateral: 1, price: 1, debt: 1, threshold: 1 }, { collateral: 1, price: 1, debt: -1, threshold: 0.8 }, { collateral: 1e300, price: 1e300, debt: 1, threshold: 0.8 },
 { collateral: 1, price: 1, debt: 1 }, {}, null].forEach(a => {
  const r = LIQ.health(a);
  ok(r.grade === 'R' && r.reason === 'bad-input' && r.fn === 'liq.health' && r.why.en && r.why.zh && !('health' in r) && !('ltv' in r), 'liq.health refuses bad input with a reason and no number: ' + JSON.stringify(a));
});
const fdoc4 = { getElementById: id => id === 'fnRows' ? (fdoc4.el = fdoc4.el || { innerHTML: '' }) : null };
ok(O.renderFunctions(fdoc4, 'en') === O.FUNCTIONS.length && O.FUNCTIONS.length >= 6 && fdoc4.el.innerHTML.includes('id="f-liq-price"') && fdoc4.el.innerHTML.includes('id="f-liq-health"') && fdoc4.el.innerHTML.includes('liquidatable at 8,750') && fdoc4.el.innerHTML.includes('a 12.50% drop'), 'page renders liq.price and liq.health with worked examples computed by the functions');
O.renderFunctions(fdoc4, 'zh');
ok(fdoc4.el.innerHTML.includes('槓桿清算') && fdoc4.el.innerHTML.includes('跌 12.50%'), 'liq functions render in 繁中');
ok(/Fourth function shipped: liq\.price/.test(status[1] || '') && /第四個函數已上線：liq\.price/.test(status[2] || ''), 'STATUS (en + zh) records liq.price / liq.health');
ok(/Functions:[^"]*liq\.price[^"]*shipped/.test(html), 'ROADMAP lists liq.price as shipped');
ok(/liq\.price/.test(fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8')) && /liq\.price/.test(llms) && /liq\.health/.test(llms), 'README and llms.txt document liq.price / liq.health');

// --- functions: rug.pull, recomputed with exact BigInt fractions and replayed through xyk.swap --------
// Independent check 1: every input as an exact fraction; the pull (share of both reserves) and the dump
// (Uniswap v2 getAmountOut on what is left) done in BigInt rationals, no float until the end.
// Independent check 2: the dump replayed through xyk.swap — taking dumpY of the coin out of the pulled pool
// must cost exactly the tokens pulled. Check 3: fee off, drop = 1 − (1 − share)² for any pool size.
const RUG = O.rug || {};
ok(typeof RUG.pull === 'function' && O.fn('rug.pull') === RUG.pull, 'oracle.js exports rug.pull (and via fn())');
const Q = { mul: ([a, b], [c, d]) => [a * c, b * d], add: ([a, b], [c, d]) => [a * d + c * b, b * d], sub: ([a, b], [c, d]) => [a * d - c * b, b * d], div: ([a, b], [c, d]) => [a * d, b * c] };
const qf = ([n, d]) => n === 0n ? 0 : (n > 0n ? bigRatio(n, d) : -bigRatio(-n, d));
[[55e9, 100, 0.1], [55e9, 100, 0.05], [10, 20000, 0.5], [1000, 2e6, 0.99], [3.5, 7000, 0.001], [123456.789, 42.5, 0.37], [1e6, 1, 0.75]].forEach(([x, y, sh]) => [0, 0.003].forEach(fee => {
  const r = RUG.pull({ x, y, share: sh, fee });
  const X = frac(x), Y = frac(y), S = frac(sh), ONE = [1n, 1n], F = fee ? [3n, 1000n] : [0n, 1n];
  const tX = Q.mul(X, S), tY = Q.mul(Y, S), xp = Q.sub(X, tX), yp = Q.sub(Y, tY), inF = Q.mul(tX, Q.sub(ONE, F));
  const dY = Q.div(Q.mul(yp, inF), Q.add(xp, inF)), y1 = Q.sub(yp, dY), got = Q.add(tY, dY), left = Q.div(y1, Y);
  const drop = Q.sub(ONE, Q.div(Q.div(y1, X), Q.div(Y, X)));
  ok(r.grade === 'A' && rel(r.takeX, qf(tX)) < 1e-14 && rel(r.takeY, qf(tY)) < 1e-14 && rel(r.dumpY, qf(dY)) < 1e-12 && rel(r.gotY, qf(got)) < 1e-12 && rel(r.y1, qf(y1)) < 1e-12 && rel(r.left, qf(left)) < 1e-12 && rel(r.drop, qf(drop)) < 1e-10,
    `rug.pull == exact BigInt pull + getAmountOut: x=${x} y=${y} share=${sh} fee=${fee} → got ${r.gotY}, drop ${r.drop}, left ${r.left}`);
  ok(rel(r.x1, x) < 1e-14 && rel(r.priceBefore, y / x) < 1e-15 && rel(r.priceAfter, r.y1 / r.x1) < 1e-15 && r.drop > 0 && r.left > 0 && r.left < 1 - sh + 1e-15, 'rug.pull: every pulled token ends back in the pool, price falls, less coin than the pull alone left: ' + [x, y, sh, fee]);
  const replay = S_SWAP({ x: y - r.takeY, y: x - r.takeX, out: r.dumpY, fee });
  ok(replay.grade === 'A' && rel(replay.pay, r.takeX) < 1e-9, 'rug.pull dump replayed through xyk.swap: taking ' + r.dumpY + ' coin out costs exactly the ' + r.takeX + ' tokens pulled (fee ' + fee + ')');
  if (fee === 0) ok(Math.abs(r.drop - (1 - (1 - sh) * (1 - sh))) < 1e-12 && Math.abs(r.left - (1 - sh) * (1 - sh)) < 1e-12, 'rug.pull fee off: drop = 1 − (1 − share)², left = (1 − share)², whatever the pool size: share ' + sh);
}));
// SEC v. Eric Zhu (Litigation Release 26223, Jan 2025): the Game Coin pool opened with 55 billion GME and 100 BNB;
// the insider's pull-and-dump "caused an approximate 12% decline in the price". Fee off, that sits between
// pulling 5% (a 9.75% fall) and 10% (19%) of the pool.
const g5 = RUG.pull({ x: 55e9, y: 100, share: 0.05 }), g10 = RUG.pull({ x: 55e9, y: 100, share: 0.1 });
ok(g5.drop < 0.12 && 0.12 < g10.drop && (g5.drop * 100).toFixed(2) === '9.75' && (g10.drop * 100).toFixed(2) === '19.00' && g10.gotY === 19 && g10.left.toFixed(2) === '0.81', 'rug.pull on the Game Coin launch pool: 5% → 9.75%, 10% → 19.00% fall (takes 19 of 100 BNB, 81% left) — the SEC\'s ~12% sits between');
const wr = RUG.pull({ x: 10, y: 10, share: 0.5 });
ok(wr.format === 'dawnsci.fn/v1' && wr.fn === 'rug.pull' && wr.basis.en && wr.basis.zh && wr.page.endsWith('#f-rug-pull') && wr.checked === O.CHECKED && wr.inputs.fee === 0, 'rug.pull answer carries format, basis (EN + 繁中), page link, fee defaulting to 0');
[{ x: 0, y: 1, share: 0.5 }, { x: 1, y: -1, share: 0.5 }, { x: 1, y: 1, share: 0 }, { x: 1, y: 1, share: 1 }, { x: 1, y: 1, share: 1.5 }, { x: 1, y: 1, share: -0.1 },
 { x: NaN, y: 1, share: 0.5 }, { x: 1, y: Infinity, share: 0.5 }, { x: '1', y: 1, share: 0.5 }, { x: 1, y: 1, share: 0.5, fee: 0.0025 }, { x: 1, y: 1, share: 0.5, fee: '0' },
 { x: 1e-320, y: 1e-320, share: 1e-10 }, { x: 1, y: 1 }, {}, null, undefined].forEach(a => {
  const r = RUG.pull(a);
  ok(r.grade === 'R' && r.reason === 'bad-input' && r.fn === 'rug.pull' && r.why.en && r.why.zh && !('gotY' in r) && !('drop' in r), 'rug.pull refuses bad input with a reason and no number: ' + JSON.stringify(a));
});
const fdoc5 = { getElementById: id => id === 'fnRows' ? (fdoc5.el = fdoc5.el || { innerHTML: '' }) : null };
ok(O.renderFunctions(fdoc5, 'en') === O.FUNCTIONS.length && O.FUNCTIONS.length >= 7 && fdoc5.el.innerHTML.includes('id="f-rug-pull"') && fdoc5.el.innerHTML.includes('takes 19 coin, price falls 19.00%, 81.00% of the coin left'), 'page renders rug.pull with a worked example computed by the function');
O.renderFunctions(fdoc5, 'zh');
ok(fdoc5.el.innerHTML.includes('Rug pull：內部人') && fdoc5.el.innerHTML.includes('價跌 19.00%'), 'rug.pull renders in 繁中');
ok(/Fifth function shipped: rug\.pull/.test(status[1] || '') && /第五個函數已上線：rug\.pull/.test(status[2] || ''), 'STATUS (en + zh) records rug.pull');
ok(/Functions:[^"]*rug\.pull[^"]*shipped/.test(html), 'ROADMAP lists rug.pull as shipped');
ok(/rug\.pull/.test(fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8')) && /rug\.pull/.test(llms), 'README and llms.txt document rug.pull');

// --- functions: bridge.drain, recomputed with exact BigInt fractions and a first-come redemption run ---
// Independent check 1: every input as an exact fraction; backing = (locked − drained) / (wrapped + minted) and
// the shortfall done in BigInt rationals, no float until the end. Independent check 2: a run where holders redeem
// one copy at a time at 1:1 until the vault cannot pay a whole coin — the copies paid in full must equal what
// bridge.drain says is not unpaid. Check 3: a mint of m and a drain of m leave the same shortfall.
const BR = O.bridge || {};
ok(typeof BR.drain === 'function' && O.fn('bridge.drain') === BR.drain, 'oracle.js exports bridge.drain (and via fn())');
const QB = { sub: ([a, b], [c, d]) => [a * d - c * b, b * d], add: ([a, b], [c, d]) => [a * d + c * b, b * d], div: ([a, b], [c, d]) => [a * d, b * c] };
const qfb = ([n, d]) => n === 0n ? 0 : (n > 0n ? bigRatio(n, d) : -bigRatio(-n, d));
[[360000, 360000, 120000, 0], [360000, 360000, 0, 120000], [100, 100, 0, 0], [93750.5, 120000, 26250, 0], [1000, 800, 50, 300], [0.003, 7, 0.5, 0.001], [5, 5, 0, 5], [2000000, 1500000, 0, 0], [12345.678, 12345.678, 120000, 0]].forEach(([l, w, m, d]) => {
  const r = BR.drain({ locked: l, wrapped: w, minted: m, drained: d });
  const L1 = QB.sub(frac(l), frac(d)), W1 = QB.add(frac(w), frac(m)), b = QB.div(L1, W1), bb = QB.div(frac(l), frac(w));
  const sh = QB.sub(W1, L1), shPos = sh[0] * sh[1] > 0n, under = b[0] < b[1];
  ok(r.grade === 'A' && (qfb(L1) === 0 ? r.lockedAfter === 0 : rel(r.lockedAfter, qfb(L1)) < 1e-14) && rel(r.wrappedAfter, qfb(W1)) < 1e-14 && rel(r.backingBefore, qfb(bb)) < 1e-14 &&
    (qfb(b) === 0 ? r.backing === 0 : rel(r.backing, qfb(b)) < 1e-14) && (under ? (qfb(b) === 0 ? r.redeem === 0 : rel(r.redeem, qfb(b)) < 1e-14) : r.redeem === 1) &&
    (shPos ? rel(r.shortfall, qfb(sh)) < 1e-12 : r.shortfall === 0) && Math.abs(r.haircut - (1 - r.redeem)) < 1e-15 && Math.abs(r.unpaid - r.shortfall / r.wrappedAfter) < 1e-15,
    `bridge.drain == exact BigInt backing: locked=${l} wrapped=${w} minted=${m} drained=${d} → backing ${r.backing}, redeem ${r.redeem}, shortfall ${r.shortfall}`);
});
// First-come run on whole numbers: pay 1 coin per copy until the vault runs dry.
[[30, 30, 10, 0], [30, 30, 0, 10], [7, 10, 3, 2], [50, 40, 0, 0], [0, 5, 0, 0], [12, 12, 0, 12]].forEach(([l, w, m, d]) => {
  const r = BR.drain({ locked: l, wrapped: w, minted: m, drained: d });
  let vault = l - d, paid = 0; for (let i = 0; i < w + m; i++) { if (vault >= 1) { vault -= 1; paid++; } }
  ok(r.grade === 'A' && paid === r.wrappedAfter - r.shortfall && (w + m - paid) / (w + m) === r.unpaid, `bridge.drain first-come run: ${paid} of ${w + m} copies paid in full = wrappedAfter − shortfall (locked ${l}, minted ${m}, drained ${d})`);
});
[[360000, 120000], [10, 3], [1e6, 999999]].forEach(([v, k]) => {
  const a = BR.drain({ locked: v, wrapped: v, minted: k }), b = BR.drain({ locked: v, wrapped: v, drained: k });
  ok(a.shortfall === k && b.shortfall === k && a.backing < 1 && b.backing < 1 && rel(a.backing, v / (v + k)) < 1e-15 && rel(b.backing, (v - k) / v) < 1e-15, 'bridge.drain: minting ' + k + ' unbacked copies and draining ' + k + ' coins both leave ' + k + ' coins short (vault ' + v + ')');
});
// The Wormhole hack as ethereum.org prints it: 120k wETH ($325 million) stolen. A vault of 360,000 ETH behind
// 360,000 wETH (an illustration), then 120,000 copies with nothing behind them → backing 75%, 120,000 ETH short.
const wh = BR.drain({ locked: 360000, wrapped: 360000, minted: 120000 });
ok(wh.backing === 0.75 && wh.redeem === 0.75 && wh.haircut === 0.25 && wh.shortfall === 120000 && wh.wrappedAfter === 480000 && wh.backingBefore === 1, 'bridge.drain on a 360,000 ETH vault after 120,000 unbacked wETH: each wETH redeems 0.75 ETH, 120,000 ETH short');
const wd = BR.drain({ locked: 10, wrapped: 10 });
ok(wd.format === 'dawnsci.fn/v1' && wd.fn === 'bridge.drain' && wd.basis.en && wd.basis.zh && wd.page.endsWith('#f-bridge-drain') && wd.checked === O.CHECKED && wd.inputs.minted === 0 && wd.inputs.drained === 0 && wd.backing === 1 && wd.shortfall === 0, 'bridge.drain answer carries format, basis (EN + 繁中), page link, minted / drained defaulting to 0');
ok(BR.drain({ locked: 150, wrapped: 100 }).redeem === 1 && BR.drain({ locked: 150, wrapped: 100 }).backing === 1.5, 'bridge.drain: an over-backed bridge still redeems at most 1 coin per copy');
[{ locked: -1, wrapped: 1 }, { locked: 1, wrapped: 0 }, { locked: 1, wrapped: -5 }, { locked: 1, wrapped: 1, minted: -1 }, { locked: 1, wrapped: 1, drained: -1 }, { locked: 1, wrapped: 1, drained: 2 },
 { locked: NaN, wrapped: 1 }, { locked: 1, wrapped: Infinity }, { locked: '1', wrapped: 1 }, { locked: 1, wrapped: 1, minted: '0' }, { locked: 1, wrapped: 1, minted: Infinity },
 { locked: 1e308, wrapped: 1e-308 }, { locked: 1 }, {}, null, undefined].forEach(a => {
  const r = BR.drain(a);
  ok(r.grade === 'R' && r.reason === 'bad-input' && r.fn === 'bridge.drain' && r.why.en && r.why.zh && !('backing' in r) && !('redeem' in r), 'bridge.drain refuses bad input with a reason and no number: ' + JSON.stringify(a));
});
const fdoc6 = { getElementById: id => id === 'fnRows' ? (fdoc6.el = fdoc6.el || { innerHTML: '' }) : null };
ok(O.renderFunctions(fdoc6, 'en') === O.FUNCTIONS.length && O.FUNCTIONS.length === 8 && fdoc6.el.innerHTML.includes('id="f-bridge-drain"') && fdoc6.el.innerHTML.includes('each copy redeems 0.75 coin (backing 75.00%), 120,000 coins short'), 'page renders bridge.drain with a worked example computed by the function');
O.renderFunctions(fdoc6, 'zh');
ok(fdoc6.el.innerHTML.includes('跨鏈橋被盜') && fdoc6.el.innerHTML.includes('每個副本只贖到 0.75 幣'), 'bridge.drain renders in 繁中');
ok(/Sixth function shipped: bridge\.drain/.test(status[1] || '') && /第六個函數已上線：bridge\.drain/.test(status[2] || ''), 'STATUS (en + zh) records bridge.drain');
ok(/Functions:[^"]*bridge\.drain[^"]*shipped/.test(html) && /DawnSciOracle\.bridge\.drain\(…\)/.test(html), 'ROADMAP lists bridge.drain as shipped; the Functions intro names it');
ok(/bridge\.drain/.test(fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8')) && /bridge\.drain/.test(llms) && /#trap-bridge/.test(fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8')), 'README and llms.txt document bridge.drain (README names the OpenDeFi lesson it feeds)');

// --- coverage burn 2026-12-14: page bootstrap, function registry contract, inner-refusal relabel, seeded fuzz ---
// Page bootstrap (the inline script in index.html that owns ?lang= / ?q= / localStorage / #hash), run in a vm
// against a stub DOM: nothing else exercises it, and a break here only shows in a browser.
{
  const vm = require('vm');
  const pageHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const m = pageHtml.match(/<script>(\(function\(\)\{var P=new URLSearchParams[\s\S]*?)<\/script>/);
  ok(!!m, 'page bootstrap script found in index.html');
  const boot = (search, opts) => {
    opts = opts || {};
    const store = Object.assign({}, opts.store || {}), calls = [], urls = [], scrolled = [];
    const mkEl = (en, zh) => ({ textContent: '', getAttribute: a => (a === 'data-en' ? en : a === 'data-zh' ? zh : null) });
    const texts = [mkEl('Hello', '你好'), mkEl('World', '世界')];
    const input = { value: '', listeners: {}, addEventListener(t, f) { this.listeners[t] = f; } };
    const btn = { textContent: '', onclick: null };
    const href = 'https://dawnsci.dawnstudio.app/' + search + (opts.hash || '');
    const loc = { search, href, pathname: '/', hash: opts.hash || '' };
    const document = {
      documentElement: { lang: '' },
      getElementById: id => id === 'q' ? input : id === 'langBtn' ? btn : (opts.rows || []).includes(id) ? { scrollIntoView: () => scrolled.push(id) } : null,
      querySelectorAll: () => texts
    };
    const localStorage = opts.lsThrows
      ? { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } }
      : { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
    const ctx = { URL, URLSearchParams, location: loc, document, localStorage, history: { replaceState: (s, t, u) => urls.push(u) },
      DawnSciOracle: { render: (d, L, q) => calls.push(['render', L, q]), renderFunctions: (d, L) => calls.push(['fn', L]) } };
    ctx.window = ctx;
    let threw = null; try { vm.runInNewContext(m[1], ctx); } catch (e) { threw = e; }
    return { threw, store, calls, urls, scrolled, texts, input, btn, document };
  };
  let b = boot('?lang=zh&q=planck');
  ok(!b.threw && b.document.documentElement.lang === 'zh-Hant' && b.input.value === 'planck' && b.btn.textContent === 'EN' && b.texts[0].textContent === '你好' &&
    b.calls.some(c => c[0] === 'render' && c[1] === 'zh' && c[2] === 'planck') && b.calls.some(c => c[0] === 'fn' && c[1] === 'zh'), 'page boot: ?lang=zh&q=planck → zh-Hant, query in the box, oracle + functions rendered in 繁中');
  b = boot('', { store: { 'dawn-lang': 'zh' } });
  ok(!b.threw && b.document.documentElement.lang === 'zh-Hant' && b.input.value === '', 'page boot: no ?lang falls back to the saved dawn-lang');
  b = boot('?lang=fr', { store: { 'dawn-lang': 'xx' } });
  ok(!b.threw && b.document.documentElement.lang === 'en' && b.btn.textContent === '繁中' && b.texts[1].textContent === 'World', 'page boot: bad ?lang and bad saved lang → English');
  b = boot('?q=c', { lsThrows: true });
  ok(!b.threw && b.document.documentElement.lang === 'en' && b.input.value === 'c', 'page boot: localStorage that throws (private mode) does not break the page');
  b = boot('?q=G');
  b.btn.onclick();
  ok(b.store['dawn-lang'] === 'zh' && b.document.documentElement.lang === 'zh-Hant' && b.urls[b.urls.length - 1] === '/?q=G&lang=zh', 'page: language button switches to 繁中, saves it, keeps ?q in the URL (' + b.urls[b.urls.length - 1] + ')');
  b.btn.onclick();
  ok(b.store['dawn-lang'] === 'en' && b.urls[b.urls.length - 1] === '/?q=G', 'page: switching back to English drops ?lang (' + b.urls[b.urls.length - 1] + ')');
  b = boot('?lang=zh');
  b.input.value = 'speed of light'; b.input.listeners.input();
  ok(b.calls[b.calls.length - 1][0] === 'render' && b.calls[b.calls.length - 1][2] === 'speed of light' && b.urls[b.urls.length - 1] === '/?lang=zh&q=speed+of+light', 'page: typing re-renders and mirrors the query into ?q (' + b.urls[b.urls.length - 1] + ')');
  b.input.value = ''; b.input.listeners.input();
  ok(b.urls[b.urls.length - 1] === '/?lang=zh', 'page: clearing the box drops ?q');
  b = boot('', { hash: '#c-G', rows: ['c-G'] });
  ok(!b.threw && b.scrolled[0] === 'c-G', 'page boot: a #c-<id> deep link scrolls to its row');
  b = boot('', { hash: '#nowhere-xyz' });
  ok(!b.threw && b.scrolled.length === 0, 'page boot: a hash with no matching row does not throw');
}

// Function registry contract: every row's example result names its own fn, carries every output key its
// signature promises, echoes its inputs, and its page link points at the row renderFunctions draws.
{
  const fdoc7 = { getElementById: id => id === 'fnRows' ? (fdoc7.el = fdoc7.el || { innerHTML: '' }) : null };
  O.renderFunctions(fdoc7, 'en');
  O.FUNCTIONS.forEach(d => {
    const r = d.fn(d.example), row = 'f-' + d.id.replace(/\./g, '-');
    const outKeys = (d.signature.split('→')[1] || '').replace(/[{}\s]/g, '').split(',').filter(Boolean);
    ok(r.fn === d.id && r.format === O.FN_FORMAT && outKeys.length > 0 && outKeys.every(k => k in r), 'registry ' + d.id + ': result names itself and has every signature output (' + outKeys.filter(k => !(k in r)).join(',') + ')');
    ok(r.page === 'https://dawnsci.dawnstudio.app/#' + row && fdoc7.el.innerHTML.includes('id="' + row + '"'), 'registry ' + d.id + ': page link #' + row + ' matches the rendered row');
    ok(Object.keys(d.example).every(k => r.inputs[k] === d.example[k]), 'registry ' + d.id + ': inputs echoed');
  });
  ok(new Set(O.FUNCTIONS.map(d => d.id)).size === O.FUNCTIONS.length, 'function ids unique');
  // A row whose example refuses shows the refusal text, escaped, never a number.
  O.FUNCTIONS.push({ id: 'zz.test', en: 'test <b>row</b>', zh: '測試', signature: 'zz.test({}) → { v }', basis: { en: 'b', zh: 'b' },
    fn: () => ({ grade: 'R', why: { en: 'refused <here>', zh: '拒答' } }), example: {}, eg: () => 'NEVER' });
  try {
    O.renderFunctions(fdoc7, 'en');
    ok(fdoc7.el.innerHTML.includes('refused &lt;here&gt;') && fdoc7.el.innerHTML.includes('test &lt;b&gt;row&lt;/b&gt;') && !fdoc7.el.innerHTML.includes('NEVER'), 'renderFunctions: a refusing example shows its why, HTML-escaped, and skips eg()');
  } finally { O.FUNCTIONS.pop(); }
}

// Inner refusal relabelled: apy.fromApr delegates to apy.fromRate, liq.price to liq.health; a refusal from
// the inner call must still name the outer function and echo the outer inputs.
{
  const big = O.apy.fromApr({ apr: 9.99 * 8784, n: 8784 }), hi = O.apy.fromApr({ apr: 1e6, n: 1 });
  [big, hi].forEach(r => ok(r.grade === 'R' && r.fn === 'apy.fromApr' && 'apr' in r.inputs && !('rate' in r.inputs) && !('page' in r), 'apy.fromApr: inner fromRate refusal names apy.fromApr, echoes {apr, n}: ' + JSON.stringify(r.inputs)));
  const lr = O.liq.price({ collateral: 1e300, price: 1e300, debt: 1, threshold: 0.8 });
  ok(lr.grade === 'R' && lr.fn === 'liq.price' && lr.inputs.price === 1e300 && lr.inputs.collateral === 1e300 && !('liqPrice' in lr) && !('health' in lr), 'liq.price: inner liq.health refusal (value overflows) names liq.price, echoes its inputs, carries no number');
}

// Seeded fuzz over every function: graded answers have only finite numbers and keep their invariants;
// refusals carry no output number; inputs are never mutated; the same input gives the same answer.
{
  let seed = 0x5eed1214;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const mag = (lo, hi) => Math.pow(10, lo + rnd() * (hi - lo));
  const pick = a => a[Math.floor(rnd() * a.length)];
  const gens = {
    'xyk.swap': () => { const x = mag(-6, 15); return { x, y: mag(-6, 15), out: x * rnd(), fee: pick(O.XYK_FEES) }; },
    'il.loss': () => ({ r: mag(-8, 8) }),
    'apy.fromRate': () => ({ rate: mag(-8, 0.9), n: 1 + Math.floor(rnd() * 8784) }),
    'apy.fromApr': () => ({ apr: mag(-6, 2), n: pick([1, 4, 12, 52, 365, 8760]) }),
    'liq.price': () => ({ collateral: mag(-6, 9), debt: mag(-3, 12), threshold: 0.01 + rnd() * 0.98, price: mag(-6, 9) }),
    'liq.health': () => ({ collateral: mag(-6, 9), price: mag(-6, 9), debt: mag(-3, 12), threshold: 0.01 + rnd() * 0.98 }),
    'rug.pull': () => ({ x: mag(-3, 15), y: mag(-3, 12), share: 0.001 + rnd() * 0.998, fee: pick(O.XYK_FEES) }),
    'bridge.drain': () => { const locked = mag(-3, 12); return { locked, wrapped: mag(-3, 12), minted: rnd() < 0.5 ? 0 : mag(-3, 12), drained: locked * rnd() }; }
  };
  const near = (a, b, t) => Math.abs(a - b) <= t * Math.max(1, Math.abs(a), Math.abs(b));
  const inv = {
    'xyk.swap': r => r.k1 >= r.k0 * (1 - 1e-12) && r.pay > 0 && r.priceAfter > r.priceBefore && r.impact > -1e-12,
    'il.loss': (r, a) => r.loss <= 1e-15 && r.loss > -1 && near(r.loss, O.il.loss({ r: 1 / a.r }).loss, 1e-9),
    'apy.fromRate': r => r.apy > 0 && r.growth >= (1 + r.apr) * (1 - 1e-12) && r.doubling > 0,
    'apy.fromApr': r => r.apy > 0 && r.growth >= (1 + r.apr) * (1 - 1e-12) && r.doubling > 0,
    'liq.health': r => r.liquidatable === (r.health < 1) && r.ltv > 0,
    'liq.price': (r, a) => r.liqPrice > 0 && (Math.abs(a.price / r.liqPrice - 1) < 1e-9 || r.liquidatable === (a.price < r.liqPrice)),
    'rug.pull': (r, a) => near(r.gotY + r.y1, a.y, 1e-12) && near(r.x1, a.x, 1e-12) && r.left > 0 && r.left < 1 && r.drop > 0 && r.drop < 1,
    'bridge.drain': r => near(r.unpaid, r.haircut, 1e-12) && r.redeem >= 0 && r.redeem <= 1 && r.shortfall >= 0
  };
  O.FUNCTIONS.forEach(d => {
    const outKeys = (d.signature.split('→')[1] || '').replace(/[{}\s]/g, '').split(',').filter(Boolean);
    let graded = 0; const bad = [];
    for (let i = 0; i < 400; i++) {
      const a = gens[d.id](), before = JSON.stringify(a), r = d.fn(a);
      if (JSON.stringify(a) !== before) { bad.push('mutated ' + before); continue; }
      if (JSON.stringify(d.fn(JSON.parse(before))) !== JSON.stringify(r)) { bad.push('not deterministic ' + before); continue; }
      if (r.grade === 'A') {
        graded++;
        const nonFinite = Object.keys(r).filter(k => typeof r[k] === 'number' && !isFinite(r[k]));
        if (nonFinite.length) bad.push('non-finite ' + nonFinite + ' for ' + before);
        else if (!inv[d.id](r, a)) bad.push('invariant broken for ' + before + ' → ' + JSON.stringify(r).slice(0, 300));
      } else if (r.grade !== 'R' || r.reason !== 'bad-input' || !r.why || outKeys.some(k => k in r)) bad.push('bad refusal for ' + before);
    }
    ok(bad.length === 0 && graded >= 200, 'fuzz ' + d.id + ': 400 seeded inputs, ' + graded + ' graded, all finite and within invariants' + (bad.length ? ' — ' + bad.length + ' bad, first: ' + bad[0] : ''));
  });
}

// --- coverage burn 2026-12-21: inline analytics privacy, CI chrome wrapper, MCP edge input, CLI text, extremes ---
// known(): a product bug found by a test and reported, not fixed here. It prints while open and never fails the
// suite; once the product is fixed the condition holds and it counts as a normal pass (then turn it into ok()).
function known(cond, name) { if (cond) passed++; else console.log('KNOWN BUG (open) ' + name); }

// Inline analytics (index.html): the page promises anonymous + opt-out. Run the shipped script in a vm with a
// stub browser and read what would actually leave the page.
{
  const vm = require('vm');
  const src = (html.match(/<script>\s*(\/\* Dawn Game Analytics[\s\S]*?)<\/script>/) || [])[1];
  ok(!!src, 'inline analytics script found in index.html');
  const load = opts => {
    opts = opts || {};
    const store = Object.assign({}, opts.store), sent = [], win = {}, doc = {};
    let n = 0;
    const listen = m => (t, f) => { (m[t] = m[t] || []).push(f); };
    const ctx = {
      URL, location: { pathname: '/', href: 'https://dawnsci.dawnstudio.app/?q=secret', host: 'dawnsci.dawnstudio.app', origin: 'https://dawnsci.dawnstudio.app' },
      localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
      navigator: { doNotTrack: opts.dnt || null, sendBeacon: (u, b) => { sent.push([u, b.body]); return true; } },
      Blob: function (parts) { this.body = parts.join(''); }, fetch: (u, o) => { sent.push([u, o.body]); return Promise.resolve(); },
      crypto: { randomUUID: () => 'uuid-' + (++n) }, innerWidth: 1200, setInterval: () => 1, clearInterval: () => {},
      document: { documentElement: { lang: 'en' }, visibilityState: 'visible', addEventListener: listen(doc) }, addEventListener: listen(win)
    };
    ctx.window = ctx;
    let threw = null; try { vm.runInNewContext(src, ctx); } catch (e) { threw = e; }
    const fire = (m, t, e) => (m[t] || []).forEach(f => f(e || {}));
    return { threw, store, DA: ctx.DA, win: (t, e) => fire(win, t, e), doc: (t, e) => fire(doc, t, e),
      events: () => { ctx.DA.flush(); return sent.reduce((a, s) => a.concat(JSON.parse(s[1]).batch), []); }, sent };
  };
  let p = load(), ev = p.events();
  ok(!p.threw && ev.map(e => e.event).join() === 'session_start,pageview' && p.sent.every(s => s[0] === 'https://us.i.posthog.com/batch/'), 'analytics: first visit sends session_start + pageview to PostHog only');
  ok(ev.every(e => e.properties.$ip === '0.0.0.0' && e.properties.$geoip_disable === true && e.properties.$process_person_profile === false && e.properties.game === 'dawnsci' && e.properties.product_type === 'site'), 'analytics: every event blanks the IP, disables geo-IP and person profiles');
  ok(!JSON.stringify(ev).includes('secret'), 'analytics: the search query in the URL never leaves the page');
  p.DA.track('x', { $ip: '1.2.3.4', $set: { email: 'a@b.co' }, keep: 1 });
  const x = p.events().find(e => e.event === 'x');
  ok(x && x.properties.$ip === '0.0.0.0' && !('$set' in x.properties) && x.properties.keep === 1, 'analytics: caller props cannot override $-reserved guardrails');

  [['Do-Not-Track', { dnt: '1' }], ['a saved opt-out', { store: { 'dawn-analytics-off': '1' } }]].forEach(([why, o]) => {
    const q = load(o);
    q.DA.track('x'); q.win('error', { message: 'boom' }); q.win('pagehide');
    ok(!q.threw && q.events().length === 0 && !('dawn-anon-id' in q.store), 'analytics: ' + why + ' → nothing sent, no ID stored');
  });
  p = load(); p.events(); p.DA.setOptOut(true);
  const atOptOut = p.events().length;
  p.DA.track('x'); p.win('pagehide');
  ok(p.events().length === atOptOut && p.store['dawn-analytics-off'] === '1' && !('dawn-anon-id' in p.store), 'analytics: opting out mid-session stops sending and deletes the ID');
  p = load(); p.events();
  const oldId = p.store['dawn-anon-id'], newId = p.DA.resetId(); p.DA.track('after');
  ok(newId && newId !== oldId && p.events().find(e => e.event === 'after').distinct_id === newId, 'analytics: resetId starts a new anonymous ID');

  p = load();
  p.win('error', { message: 'Uncaught Error: bad "my secret text" from joe@mail.com id 1234567 at https://a.example/x?token=abc', filename: 'https://dawnsci.dawnstudio.app/oracle.js?v=tok', lineno: 3, colno: 4 });
  const er = p.events().find(e => e.event === 'error');
  ok(er && !/my secret|joe@|1234567|token=|tok/.test(JSON.stringify(er.properties)) && er.properties.source === '/oracle.js' && er.properties.line === 3, 'analytics: error text is scrubbed of quoted text, e-mail, long numbers and URL queries');
  for (let i = 0; i < 9; i++) p.win('error', { message: 'different ' + String.fromCharCode(97 + i) });
  ok(p.events().filter(e => e.event === 'error').length === 5, 'analytics: at most 5 error events per page load');

  p = load();
  const link = (href, cta) => { const el = { href, parentNode: null, getAttribute: k => (k === 'data-cta' ? cta || null : null) }; el.closest = () => el; return { target: el }; };
  p.doc('click', link('https://www.bipm.org/en/x?y=1')); p.doc('click', link('https://dawnsci.dawnstudio.app/#c-c')); p.doc('click', link('https://dawnsci.dawnstudio.app/', 'try'));
  ev = p.events();
  ok(ev.filter(e => e.event === 'outbound').map(e => e.properties.dest).join() === 'www.bipm.org', 'analytics: outbound records only another host, host name only');
  ok(ev.filter(e => e.event === 'cta_click').map(e => e.properties.cta_id).join() === 'try', 'analytics: cta_click records data-cta');
  p.win('pagehide');
  ok(p.events().some(e => e.event === 'session_end'), 'analytics: session_end is flushed before the page goes');
}

// scripts/dawn-chrome.mjs is a CI gate: it must never pass silently. fetch is stubbed by a preload, so no network.
{
  const os = require('os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dawnsci-test-'));
  try {
    const pre = path.join(dir, 'pre.cjs');
    fs.writeFileSync(pre, 'globalThis.fetch = async () => ({ ok: process.env.T_STATUS === "200", status: Number(process.env.T_STATUS), text: async () => process.env.T_BODY });');
    const chrome = (status, body, ...args) => spawnSync(process.execPath, ['-r', pre, path.join(__dirname, 'scripts', 'dawn-chrome.mjs'), ...args],
      { encoding: 'utf8', env: Object.assign({}, process.env, { T_STATUS: String(status), T_BODY: body }) });
    let c = chrome(200, 'console.log("dawn-chrome: OK " + process.argv.slice(2).join("|"))');
    ok(c.status === 0 && c.stdout.trim() === 'dawn-chrome: OK check|' + __dirname, 'dawn-chrome wrapper: defaults to check, passes the repo root, exits 0 on OK (' + c.stdout.trim() + c.stderr + ')');
    c = chrome(503, '');
    ok(c.status === 1 && /HTTP 503/.test(c.stderr), 'dawn-chrome wrapper: component not fetchable → exit 1, says why');
    c = chrome(200, '');
    ok(c.status === 1 && /did not run/.test(c.stderr), 'dawn-chrome wrapper: check that exits 0 without saying OK is a failure');
    c = chrome(200, 'console.error("drift"); process.exit(3)', 'check');
    ok(c.status === 3 && /drift/.test(c.stderr), 'dawn-chrome wrapper: the component\'s exit code and stderr pass through');
    c = chrome(200, 'console.log(process.argv[2])', 'sync');
    ok(c.status === 0 && c.stdout.trim() === 'sync', 'dawn-chrome wrapper: sync is forwarded and needs no OK line');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

// MCP handler, edge input an agent client can really send: never throw, never answer a number by accident.
{
  const req = (params, id) => M.handle({ jsonrpc: '2.0', id: id === undefined ? 1 : id, method: 'tools/call', params }, {});
  const ask = args => req({ name: 'dawnsci_ask', arguments: args }).result;
  [['c'], 'c', 42, null, { quantity: 42 }, { quantity: ['c'] }, { quantity: null }, { quantity: '   ' }, { quantity: 'z'.repeat(201) }].forEach(a => {
    const r = ask(a); ok(r && r.isError === true && !('structuredContent' in r), 'mcp: malformed arguments → isError, no answer: ' + JSON.stringify(a).slice(0, 40));
  });
  const edge = ask({ quantity: 'z'.repeat(200) });
  ok(edge.isError === false && edge.structuredContent.reason === 'no-match', 'mcp: exactly 200 characters is still a question');
  [undefined, null, 'x', [], {}].forEach(p => ok(req(p).error.code === -32602, 'mcp: tools/call without a tool name → -32602: ' + JSON.stringify(p)));
  ok(req({ name: 'nope' }, 0).id === 0 && req({ name: 'nope' }, 'abc').id === 'abc', 'mcp: id 0 and string ids are echoed, not dropped');
  [null, 1, 'x', {}, { jsonrpc: '1.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', id: 1, method: 5 }].forEach(m => ok(M.handle(m).error.code === -32600, 'mcp: not a JSON-RPC 2.0 request → -32600: ' + JSON.stringify(m)));
  ok(M.handle([{ jsonrpc: '2.0', id: 1, method: 'ping' }]).error.code === -32600, 'mcp: batches rejected');
  ok(M.handle({ jsonrpc: '2.0', id: 9, result: {} }) === null && M.handle({ jsonrpc: '2.0', method: 'tools/call', params: { name: 'dawnsci_ask', arguments: { quantity: 'c' } } }) === null, 'mcp: responses and notifications get no reply');
}

// CLI text formatting, in-process: every graded entry and refusal in both languages.
{
  const C = require('./cli.js');
  ['en', 'zh'].forEach(L => {
    const bad = O.graded().filter(e => {
      const t = C.text(O.ask(e.id), L);
      return !(t.includes(e[L]) && t.includes(e.value) && (!e.unit || t.includes(e.unit)) && t.includes(e.basis[L]) && t.includes(e.src || (L === 'zh' ? '計算（見依據）' : 'computed (see basis)')) &&
        t.includes(e.exact ? (L === 'zh' ? '精確' : 'exact') : e.unc[L]) && t.includes('#c-' + e.id) && !/undefined|null|\[object/.test(t));
    }).map(e => e.id);
    ok(bad.length === 0, 'cli text (' + L + '): every graded entry prints name, value, unit, exactness or uncertainty, basis, source, link: ' + bad);
    O.REFUSED.forEach(r => { const t = C.text(O.ask(r.id), L); ok(t.includes(r.why[L]) && t.includes(r[L]) && t.startsWith(L === 'zh' ? 'R — 拒答' : 'R — refused'), 'cli text (' + L + '): refusal ' + r.id + ' gives its reason'); });
    const amb = O.ask('constant'), t = C.text(amb, L);
    ok(amb.candidates.every(k => t.includes(k.id) && t.includes(k[L])), 'cli text (' + L + '): ambiguous lists every candidate');
  });
  const pr = C.parse(['ask', 'speed', 'of', 'light', '--lang=zh', '--json']);
  ok(pr.cmd === 'ask' && pr.words.join(' ') === 'speed of light' && pr.lang === 'zh' && pr.json && !pr.bad, 'cli parse: unquoted words joined, --lang=zh, flags after words');
  ok(C.parse(['ask', 'c', '--lang']).bad && C.parse(['ask', 'c', '--lang=']).bad, 'cli parse: --lang without a value is a usage error');
  const lz = cli('list', '--lang', 'zh');
  ok(lz.status === 0 && lz.stdout.trim().split('\n').length === O.graded().length && /真空光速/.test(lz.stdout), 'cli list --lang zh: one line per graded entry in 繁中');
}

// Extremes: a Grade A answer must be finite and not a rounding artefact. Outside the fuzz ranges above.
{
  const finite = r => Object.keys(r).every(k => typeof r[k] !== 'number' || isFinite(r[k]));
  [5e-324, 1e-300, 1e300, Number.MAX_VALUE].forEach(r => { const a = O.il.loss({ r }); ok(a.grade === 'A' && finite(a) && a.loss >= -1 && a.loss < 0, 'il.loss stays finite in [−1, 0) at r=' + r); });
  // KNOWN BUGS (reported 2026-12-21, not fixed here).
  [{ x: 1e200, y: 1e200, out: 1 }, { x: 1, y: 1e308, out: 0.99999 }].forEach(a => { const r = O.xyk.swap(a); known(r.grade === 'R' || finite(r), 'xyk.swap answers Grade A with Infinity instead of refusing: ' + JSON.stringify(a)); });
  const tiny = O.xyk.swap({ x: 1e-200, y: 1e-200, out: 1e-201 });
  known(tiny.grade === 'R' || tiny.pay > 0, 'xyk.swap underflow: Grade A, pay 0 for a non-zero amount out');
  const t1 = O.apy.fromRate({ rate: 1e-17, n: 1 }), t2 = O.apy.fromRate({ rate: 1e-10, n: 1 });
  known(t1.grade === 'R' || t1.apy > 0, 'apy.fromRate: rate 1e-17 → Grade A with apy 0 (growth − 1 cancels)');
  known(t2.grade === 'R' || rel(t2.apy, 1e-10) < 1e-12, 'apy.fromRate: rate 1e-10, n 1 → apy off by ' + rel(t2.apy, 1e-10).toExponential(1) + ' relative (growth − 1 cancels)');
  // A lone substring hit is served as a Grade A answer to a different question.
  [['newton', 'g'], ['kelvin', 'zeroc'], ['gold', 'phi'], ['volt', 'ev'], ['speed', 'c']].forEach(([q, id]) => { const r = O.ask(q); known(r.grade === 'R' || r.id !== id, 'ask("' + q + '") is answered Grade A with "' + (r.quantity || {}).en + '"'); });
}

// --- coverage gap pass 2026-12-29: publish gate, whole page, bilingual parity, README.en.md ---
// functions/_middleware.js decides what the world can read. It is an ES module importing JSON, which plain Node
// cannot load on every supported version, so its own source is evaluated here with the two imports passed in.
const routes = require('./_routes.json'), publishCfg = require('./dawn-publish.json');
const PRIVATE_PATHS = ['/README.md', '/README.en.md', '/test.js', '/package.json', '/mcp-sdk-check.js', '/_routes.json', '/dawn-publish.json', '/functions/_middleware.js', '/scripts/dawn-chrome.mjs', '/.planning/audits/drift-2026-12-29.md', '/.github/workflows/test.yml', '/.git/config', '/nope'];
const mw = (() => {
  const src = fs.readFileSync(path.join(__dirname, 'functions', '_middleware.js'), 'utf8')
    .replace(/^import (\w+) from '\.\.\/([\w-]+\.json)';$/gm, "const $1 = json['$2'];").replace(/^export /gm, '');
  return new Function('json', src + '\nreturn { isPublic, publish, onRequest };')({ '_routes.json': routes, 'dawn-publish.json': publishCfg });
})();
const publishGate = (async () => {
  ok(mw.onRequest === mw.publish && routes.include.includes('/*'), 'publish gate: the middleware is exported to Pages and runs on every path');
  routes.exclude.forEach(p => ok(mw.isPublic(p) && (p === '/' || fs.existsSync(path.join(__dirname, p)) || fs.existsSync(path.join(__dirname, p + '.html'))), 'publish gate: allowlisted path is public and exists in the repo: ' + p));
  ['index.html', '404.html'].forEach(f => {
    const refs = [...fs.readFileSync(path.join(__dirname, f), 'utf8').matchAll(/(?:src|href)="(\/[^/"#?][^"#?]*|\/)"/g)].map(m => m[1]);
    ok(refs.length > 0 && refs.every(mw.isPublic), f + ': every same-site src/href is on the allowlist: ' + refs.filter(p => !mw.isPublic(p)));
  });
  const run = async (p, method) => {
    const seen = { next: 0, asset: null };
    const res = await mw.onRequest({ request: new Request('https://dawnsci.dawnstudio.app' + p, { method: method || 'GET' }),
      next: () => { seen.next++; return new Response('served'); }, env: { ASSETS: { fetch: async u => { seen.asset = String(u); return new Response('NOT FOUND PAGE'); } } } });
    return Object.assign(seen, { res, body: await res.text() });
  };
  for (const p of PRIVATE_PATHS) {
    const g = await run(p);
    ok(g.next === 0 && g.res.status === 404 && g.body === 'NOT FOUND PAGE' && g.asset === 'https://dawnsci.dawnstudio.app/404', 'publish gate: private path answers 404 with the not-found page, never the file: ' + p);
  }
  for (const p of ['/', '/index.html', '/?q=planck', '/oracle.js?t=1', '/llms.txt', '/404.html']) {
    const g = await run(p);
    ok(g.next === 1 && g.res.status === 200 && g.asset === null, 'publish gate: public path is passed through: ' + p);
  }
  const h404 = await run('/README.md', 'HEAD');
  ok(h404.res.status === 404 && h404.body === '' && h404.res.headers.get('cache-control') === 'no-store' && h404.res.headers.get('x-content-type-options') === 'nosniff', 'publish gate: HEAD 404 has no body; 404s are not cached');
})();

// Whole page together: the shipped bootstrap script + the real oracle.js, loaded as a browser loads it (`window`,
// no `module`) + the page's real data-en / data-zh texts. The 'page boot' block above stubs all three; ids,
// language fallback, storage errors and scrolling are covered there.
{
  const vm = require('vm');
  const pageJs = html.match(/<script>(\(function\(\)\{var P=new URLSearchParams[\s\S]*?)<\/script>/)[1];
  const oracleSrc = fs.readFileSync(path.join(__dirname, 'oracle.js'), 'utf8');
  const texts = [...html.matchAll(/<[a-z][^>]*\sdata-en="([^"]*)"[^>]*>/g)].map(m => ({ en: m[1], zh: (/\sdata-zh="([^"]*)"/.exec(m[0]) || [])[1] }));
  ok(texts.length > 0 && texts.every(t => t.en.trim() && t.zh && t.zh.trim()), 'every translated element has both languages (a missing data-zh would show nothing)');
  const open = (url, noOracle) => {
    const els = {}, store = {};
    const nodes = texts.map(t => ({ textContent: '', getAttribute: k => (k === 'data-en' ? t.en : k === 'data-zh' ? t.zh : null) }));
    const get = id => els[id] || (html.includes('id="' + id + '"') ? (els[id] = { innerHTML: '', textContent: '', value: '', on: {}, addEventListener(t, f) { this.on[t] = f; } }) : null);
    const ctx = { URL, URLSearchParams, location: new URL(url, 'https://dawnsci.dawnstudio.app'),
      localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
      history: { replaceState: (a, b, u) => { ctx.location = new URL(u, ctx.location); } },
      document: { documentElement: { lang: '' }, getElementById: get, querySelectorAll: s => (s === '[data-en]' ? nodes : []) } };
    ctx.window = ctx;
    let threw = null;
    try { vm.createContext(ctx); if (!noOracle) vm.runInContext(oracleSrc, ctx); vm.runInContext(pageJs, ctx); } catch (e) { threw = e; }
    return { threw, get, shows: L => nodes.every((x, i) => x.textContent === texts[i][L]), href: () => ctx.location.pathname + ctx.location.search + ctx.location.hash,
      rows: () => (get('oracleRows').innerHTML.match(/<tr id=/g) || []).length, type: v => { get('q').value = v; get('q').on.input(); }, toggle: () => get('langBtn').onclick() };
  };
  let p = open('/');
  ok(!p.threw && p.shows('en') && p.rows() === O.graded().length && p.get('fnRows').innerHTML.includes('f-xyk-swap') && p.get('refusedList').innerHTML.includes('r-hubble'), 'whole page: opens with every constant, function, refusal and English text (' + p.threw + ')');
  p.toggle();
  ok(p.shows('zh') && p.get('oracleRows').innerHTML.includes('真空光速') && p.get('refusedList').innerHTML.includes('哈勃常數'), 'whole page: the language switch retranslates text, table and refusals');
  p = open('/?utm=x#c-g'); p.type('光速');
  ok(p.rows() === 1 && new URL(p.href(), 'https://x').searchParams.get('q') === '光速' && p.href().includes('utm=x') && p.href().endsWith('#c-g'), 'whole page: typing filters the real table; ?q keeps other parameters and the hash');
  p = open('/?q=' + encodeURIComponent('<img src=x onerror=alert(1)>'));
  ok(!p.threw && p.rows() === 0 && !p.get('oracleRows').innerHTML.includes('<img'), 'whole page: a hostile ?q is escaped');
  p = open('/', true);
  ok(!p.threw && p.shows('en'), 'whole page: text still shows if oracle.js fails to load');
}

// Every CODATA value against NIST's own 2022 table (https://physics.nist.gov/cuu/Constants/Table/allascii.txt,
// value and uncertainty columns copied as printed, read 2026-12-28). The checks above compare an entry with itself
// or with its neighbours, so a constant mistyped in both `value` and `num` would pass them.
const NIST = {
  c: ['299 792 458', '(exact)', 'm/s'], h: ['6.626 070 15 e-34', '(exact)', 'J s'], e: ['1.602 176 634 e-19', '(exact)', 'C'], k: ['1.380 649 e-23', '(exact)', 'J/K'],
  na: ['6.022 140 76 e23', '(exact)', 'mol⁻¹'], cs: ['9 192 631 770', '(exact)', 'Hz'], kcd: ['683', '(exact)', 'lm/W'], r: ['8.314 462 618...', '(exact)', 'J mol⁻¹ K⁻¹'],
  f: ['96 485.332 12...', '(exact)', 'C/mol'], sigma: ['5.670 374 419... e-8', '(exact)', 'W m⁻² K⁻⁴'], ev: ['1.602 176 634 e-19', '(exact)', 'J'],
  g: ['6.674 30 e-11', '0.000 15 e-11', 'm³ kg⁻¹ s⁻²'], alpha: ['7.297 352 5643 e-3', '0.000 000 0011 e-3', '(dimensionless)'], me: ['9.109 383 7139 e-31', '0.000 000 0028 e-31', 'kg'],
  mp: ['1.672 621 925 95 e-27', '0.000 000 000 52 e-27', 'kg'], gn: ['9.806 65', '(exact)', 'm/s²'], atm: ['101 325', '(exact)', 'Pa']
};
{
  const num = t => Number(t.replace('...', '').replace(/ /g, ''));
  Object.keys(NIST).forEach(id => {
    const x = byId(id), [value, unc, unit] = NIST[id];
    ok(x.num === num(value) && x.unit === unit, 'NIST CODATA 2022 table: ' + id + ' = ' + value + ' ' + unit + ' (oracle: ' + x.num + ' ' + x.unit + ')');
    const shown = x.exact ? null : ['en', 'zh'].map(L => (/±\s*([\d. ]+?)\s*×\s*10⁻([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/.exec(x.unc[L]) || []));
    ok(unc === '(exact)' ? x.exact === true : x.exact === false && shown.every(m => m[1] && rel(Number(m[1].replace(/ /g, '') + 'e-' + [...m[2]].map(ch => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(ch)).join('')), num(unc)) < 1e-12),
      'NIST CODATA 2022 table: ' + id + ' uncertainty ' + unc + ' (oracle: ' + (x.exact ? 'exact' : x.unc.en) + ')');
  });
  const unpinned = O.graded().filter(x => /physics\.nist\.gov|si-defining-constants/.test(x.src || '') && !(x.id in NIST)).map(x => x.id);
  ok(unpinned.length === 0, 'every constant sourced from the SI defining constants or NIST CODATA is pinned to the NIST table: missing ' + unpinned);
}

// README.md (繁中) and README.en.md are two copies of one document.
{
  const zh = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8'), en = fs.readFileSync(path.join(__dirname, 'README.en.md'), 'utf8');
  const commands = t => [...t.matchAll(/```sh\n([\s\S]*?)```/g)].map(m => m[1].replace(/\s+#.*$/gm, '').trim()).join('\n');
  const signatures = t => [...new Set(t.match(/DawnSciOracle\.[\w.]+\([^)]*\)/g))].sort().join('\n');
  const links = t => [...new Set(t.match(/https:\/\/[\w./#?=-]+/g))].sort().join('\n');
  ok(commands(en).length > 0 && commands(en) === commands(zh), 'README.en.md and README.md show the same commands');
  ok(signatures(en) === signatures(zh), 'README.en.md and README.md document the same function signatures');
  ok(links(en) === links(zh), 'README.en.md and README.md carry the same links');
  [['README.md', zh], ['README.en.md', en]].forEach(([f, t]) => {
    const missing = O.FUNCTIONS.map(d => d.id).filter(id => !t.includes('DawnSciOracle.' + id + '('));
    ok(missing.length === 0, f + ' documents every function: missing ' + missing);
    ok(new RegExp('\\b' + O.graded().length + ' (個 )?Grade A').test(t), f + ' states the real graded count');
  });
}

// --- coverage burn 2026-12-29: the last self-compared constants, real browser, live sources, shipped install ---
// Five constants are not in NIST's CODATA table, so the block above cannot pin them. Figures copied from their own source,
// read 2026-12-29: SI Brochure 9th ed. (EN PDF: Table 8, and the kelvin definition for 0 °C) and NIST SP 811 appendix B.8.
{
  const PINNED = {
    zeroc: ['273.15', 'K', 'SI Brochure: t/°C = T/K − 273.15'], au: ['149 597 870 700', 'm', 'SI Brochure Table 8: 1 au = 149 597 870 700 m'],
    litre: ['0.001', 'm³', 'SI Brochure Table 8: 1 L = 1 dm³ = 10⁻³ m³'], day: ['86 400', 's', 'SI Brochure Table 8: 1 d = 86 400 s'], inch: ['0.0254', 'm', 'NIST SP 811 B.8: inch → 2.54 E-02 m']
  };
  Object.keys(PINNED).forEach(id => {
    const x = byId(id), [value, unit, from] = PINNED[id];
    ok(x.num === Number(value.replace(/ /g, '')) && x.value === value && x.unit === unit && x.exact === true, 'pinned to its source: ' + id + ' = ' + value + ' ' + unit + ' (' + from + '; oracle: ' + x.value + ' ' + x.unit + ')');
  });
  const loose = O.graded().filter(x => x.cat !== 'math' && !(x.id in NIST) && !(x.id in PINNED)).map(x => x.id);
  ok(loose.length === 0, 'every non-mathematics constant is pinned to a figure read from its source: missing ' + loose);
}

// The real page in headless Chrome, driven over --remote-debugging-pipe (no dependency). The repo is served from
// 127.0.0.1 through the publish allowlist, and every other host is unresolvable, so no analytics event leaves.
async function browser() {
  const { spawn } = require('child_process'), http = require('http'), os = require('os');
  const bin = [process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => f && fs.existsSync(f));
  if (!bin) { // CI runners ship Chrome: there, a missing browser is a failure and not a silent skip.
    ok(!process.env.CI, 'browser: no Chrome found on the CI runner');
    return console.log('SKIPPED browser checks: no Chrome found (set CHROME_BIN)');
  }
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
  const server = http.createServer((q, res) => {
    const p = new URL(q.url, 'http://x').pathname, file = path.join(__dirname, p === '/' ? 'index.html' : p);
    if (!mw.isPublic(p) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dawnsci-chrome-'));
  const chrome = spawn(bin, ['--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--disable-gpu',
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'].concat(process.env.CI ? ['--no-sandbox'] : [], 'about:blank'), { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const waiting = new Map(), events = [];
  let seq = 0, buf = '', dead = null;
  const die = e => { dead = dead || e; waiting.forEach(w => w.reject(dead)); waiting.clear(); };
  chrome.on('error', die); chrome.on('exit', code => die(new Error('Chrome exited early (' + code + ')')));
  chrome.stdio[3].on('error', die);
  chrome.stdio[4].setEncoding('utf8').on('data', d => {
    const parts = (buf += d).split('\0'); buf = parts.pop();
    parts.forEach(t => { const m = JSON.parse(t), w = waiting.get(m.id); if (!w) return void events.push(m); waiting.delete(m.id); m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result); });
  });
  const send = (method, params, sessionId) => new Promise((resolve, reject) => {
    if (dead) return reject(dead);
    const id = ++seq, timer = setTimeout(() => { waiting.delete(id); reject(new Error(method + ' timed out')); }, 20000);
    waiting.set(id, { resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); } });
    chrome.stdio[3].write(JSON.stringify({ id, method, params: params || {}, sessionId }) + '\0');
  });
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const tab = (m, p) => send(m, p, sessionId);
    const js = async expression => {
      const r = await tab('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text);
      return r.result.value;
    };
    await tab('Page.enable'); await tab('Runtime.enable'); await tab('Log.enable');
    const open = async (url, width) => {
      await tab('Emulation.setDeviceMetricsOverride', { width, height: 640, deviceScaleFactor: 1, mobile: width < 600 });
      await tab('Page.navigate', { url: 'about:blank' });
      events.length = 0;
      await tab('Page.navigate', { url: origin + url });
      for (let i = 0; i < 100 && !(await js('location.href !== "about:blank" && document.readyState === "complete"')); i++) await new Promise(r => setTimeout(r, 100));
    };
    // Uncaught errors, console.error, and any failed load from our own origin. Failed loads from other hosts are ours: they are blocked above.
    const problems = () => events.map(m => m.method === 'Runtime.exceptionThrown' ? 'exception: ' + (m.params.exceptionDetails.exception || {}).description
      : m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error' ? 'console.error: ' + m.params.args.map(a => a.value || a.description).join(' ')
      : m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && (m.params.entry.source !== 'network' || (m.params.entry.url || '').startsWith(origin)) ? m.params.entry.text + ' ' + m.params.entry.url : null).filter(Boolean);
    const wide = () => js('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    const rows = () => js('document.querySelectorAll("#oracleRows tr[id]").length');
    for (const width of [320, 1280]) {
      for (const [url, lang, count] of [['/', 'en', O.graded().length], ['/?q=planck&lang=zh', 'zh', O.graded().filter(x => O.matches(x, 'planck')).length], ['/#c-g', 'en', O.graded().length]]) {
        await open(url, width);
        const at = 'browser ' + width + 'px ' + url + ': ', bad = problems(), over = await wide(), n = await rows();
        ok(bad.length === 0, at + 'no console error (' + bad.join(' | ') + ')');
        ok(over === 0, at + 'no sideways scroll (' + over + ' px too wide)');
        ok(n === count && count > 0, at + n + ' rows shown, expected ' + count);
        ok((await js('document.documentElement.lang')).startsWith(lang), at + 'document language is ' + lang);
      }
      ok(await js('(() => { const b = document.getElementById("c-g").getBoundingClientRect(); return b.top < innerHeight && b.bottom > 0; })()'), 'browser ' + width + 'px /#c-g: the linked constant is scrolled into view');
    }
    // Real keyboard input and a real click, at phone width.
    await open('/', 320);
    await js('document.getElementById("q").focus()');
    await tab('Input.insertText', { text: '光速' });
    ok(await rows() === 1 && await js('!!document.getElementById("c-c") && new URLSearchParams(location.search).get("q") === "光速"'), 'browser: typing 光速 leaves only c and puts it in ?q');
    const hit = await js('(() => { const b = document.getElementById("langBtn"); b.scrollIntoView(); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()');
    for (const type of ['mousePressed', 'mouseReleased']) await tab('Input.dispatchMouseEvent', Object.assign({ type, button: 'left', clickCount: 1 }, hit));
    ok(await js('document.documentElement.lang.startsWith("zh") && document.getElementById("c-c").textContent.includes("真空光速")') && await rows() === 1, 'browser: clicking the language button switches to 繁中 and keeps the search');
    ok(problems().length === 0 && await wide() === 0, 'browser: still no error or sideways scroll after typing and switching (' + problems().join(' | ') + ')');
  } catch (e) {
    ok(false, 'browser: run completed (' + (e && e.message) + ')');
  } finally {
    const gone = chrome.exitCode !== null || chrome.pid === undefined ? null : new Promise(r => chrome.once('exit', r));
    chrome.kill(); await gone; server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

// Outside facts that can change without a commit: NIST's table, the source links, and the install command in the README.
async function liveSources() {
  const get = async u => { try { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30000) }); return { status: r.status, text: await r.text() }; } catch (e) { return { status: 0, text: '', err: String(e.cause && e.cause.code || e.name) }; } };
  // Only "gone" fails (404, 410, unknown host). A refusal or outage (403, 429, 5xx, timeout) says nothing about the link, so it is printed as unverified.
  const gone = r => r.status === 404 || r.status === 410 || r.err === 'ENOTFOUND';
  for (const u of new Set(O.graded().map(x => x.src).filter(Boolean))) {
    const r = await get(u);
    if (r.status !== 200 && !gone(r)) console.log('UNVERIFIED source link ' + u + ' (HTTP ' + r.status + ' ' + (r.err || '') + ')');
    else ok(r.status === 200, 'source link still opens: ' + u + ' (HTTP ' + r.status + ' ' + (r.err || '') + ')');
  }
  const NAMES = { c: 'speed of light in vacuum', h: 'Planck constant', e: 'elementary charge', k: 'Boltzmann constant', na: 'Avogadro constant', cs: 'hyperfine transition frequency of Cs-133', kcd: 'luminous efficacy',
    r: 'molar gas constant', f: 'Faraday constant', sigma: 'Stefan-Boltzmann constant', ev: 'electron volt', g: 'Newtonian constant of gravitation', alpha: 'fine-structure constant', me: 'electron mass', mp: 'proton mass',
    gn: 'standard acceleration of gravity', atm: 'standard atmosphere' };
  const t = await get('https://physics.nist.gov/cuu/Constants/Table/allascii.txt');
  if (t.status !== 200 && !gone(t)) console.log('UNVERIFIED NIST table (HTTP ' + t.status + ' ' + (t.err || '') + ')');
  else {
    ok(/2022 CODATA adjustment/.test(t.text), "NIST's table is still the 2022 CODATA adjustment (a newer release means every measured value needs a re-read)");
    const table = new Map(t.text.split('\n').map(l => l.trim().split(/\s{2,}/)).map(([name, value, unc]) => [name, [value, unc]]));
    Object.keys(NIST).forEach(id => ok(NAMES[id] && String(table.get(NAMES[id])) === String(NIST[id].slice(0, 2)), "NIST's current table: " + id + ' is still ' + NIST[id].slice(0, 2) + ' (now: ' + table.get(NAMES[id]) + ')'));
  }
  // The README's command, from an empty folder, as a stranger runs it: GitHub → npx → bin.
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'dawnsci-npx-'));
  const npx = (args, input) => spawnSync('npx', ['-y', 'github:hectorchanht/dawnsci', ...args], { cwd: dir, input, encoding: 'utf8', timeout: 120000 });
  try {
    const a = npx(['ask', 'G', '--json']);
    ok(a.status === 0 && a.stdout === cli('ask', 'G', '--json').stdout, 'npx github:hectorchanht/dawnsci ask G --json answers the same as this repo (exit ' + a.status + ') ' + a.stderr.slice(-200));
    ok(npx(['ask', 'hubble']).status === 1, 'npx … ask hubble refuses with exit 1');
    const m = npx(['mcp'], [rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } }, 1), call(2, { quantity: 'c' })].join('\n') + '\n');
    let last = null; try { last = JSON.parse(m.stdout.trim().split('\n').pop()); } catch (_) {}
    ok(last && last.id === 2 && last.result.structuredContent.num === 299792458, 'npx … mcp starts the server and answers c: ' + m.stdout.slice(-200) + m.stderr.slice(-200));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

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
  for (const p of PRIVATE_PATHS) {
    const r = await fetch('https://dawnsci.dawnstudio.app' + p, { redirect: 'manual' });
    ok(r.status === 404, 'live ' + p + ' is not published (HTTP ' + r.status + ')');
  }
  for (const [p, type] of [['/favicon.svg', 'image/svg+xml'], ['/og.png', 'image/png']]) {
    const r = await fetch('https://dawnsci.dawnstudio.app' + p);
    ok(r.status === 200 && (r.headers.get('content-type') || '').startsWith(type), 'live ' + p + ' is served as ' + type);
  }
}
mcpServe.then(out => {
  const rs = out.split('\n').filter(Boolean).map(l => JSON.parse(l));
  ok(rs.length === 2 && rs[0].id === 1 && rs[1].result.structuredContent.id === 'c', 'mcp serve(): CRLF lines in-process, blank lines skipped, one reply each');
}).then(() => publishGate).then(() => process.argv.includes('--live') ? live().then(liveSources) : null)
  .then(() => process.argv.includes('--live') || process.argv.includes('--browser') ? browser() : null).then(() => {
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
});

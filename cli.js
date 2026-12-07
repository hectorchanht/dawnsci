#!/usr/bin/env node
// DawnSci CLI — verified numbers, or it says so.
//   dawnsci ask <quantity> [--json] [--lang en|zh]
//   dawnsci list [--json]
//   dawnsci mcp                 (MCP server over stdio — see mcp.js)
// Every number comes from oracle.js (the same file the page serves); this file only formats.
// Exit codes: 0 graded answer · 1 refused / no match · 2 usage error · 3 ambiguous (refused, ask by id).
'use strict';
const O = require('./oracle.js');
const pkg = require('./package.json');

const EXIT = { A: 0, refused: 1, 'no-match': 1, empty: 2, usage: 2, ambiguous: 3 };

const HELP = `dawnsci ${pkg.version} — verified numbers, or it says so.

Usage:
  dawnsci ask <quantity> [--json] [--lang en|zh]   answer one quantity, or refuse
  dawnsci list [--json]                             list every graded id
  dawnsci mcp                                       MCP server (stdio) for agents: tool dawnsci_ask
  dawnsci --help | --version

Examples:
  dawnsci ask "speed of light"
  dawnsci ask G --json
  dawnsci ask hubble            # refused: no single primary value (exit 1)
  claude mcp add dawnsci -- npx -y github:hectorchanht/dawnsci mcp

Exit codes: 0 graded answer · 1 refused or no match · 2 usage · 3 ambiguous (ask by id)
Answer format: ${O.FORMAT} — grade A (primary), B (secondary, reserved), R (refused).
Data: ${O.graded().length} Grade A numbers, ${O.REFUSED.length} explicit refusals — https://dawnsci.dawnstudio.app`;

function parse(argv) {
  const o = { json: false, lang: 'en', words: [], cmd: null, help: false, version: false, bad: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--help' || a === '-h') o.help = true;
    else if (a === '--version' || a === '-v') o.version = true;
    else if (a === '--lang') { o.lang = argv[++i]; if (o.lang !== 'en' && o.lang !== 'zh') o.bad = '--lang must be en or zh'; }
    else if (a.startsWith('--lang=')) { o.lang = a.slice(7); if (o.lang !== 'en' && o.lang !== 'zh') o.bad = '--lang must be en or zh'; }
    else if (a.startsWith('-') && a.length > 1) o.bad = 'unknown option ' + a;
    else if (!o.cmd) o.cmd = a;
    else o.words.push(a);
  }
  return o;
}

function text(r, L) {
  const zh = L === 'zh';
  if (r.grade === 'A') {
    const lines = [
      `${r.symbol} — ${r.quantity[L]}`,
      `  ${r.value}${r.unit ? ' ' + r.unit : ''}`,
      `  ${r.exact ? (zh ? '精確' : 'exact') : (zh ? '不確定度 ' : 'uncertainty ') + r.uncertainty[L]}`,
      `  ${zh ? 'A 級 — primary 或定義來源' : 'Grade A — primary or definitional source'}`,
      `  ${zh ? '依據' : 'basis'}: ${r.basis[L]}`,
      `  ${zh ? '來源' : 'source'}: ${r.source || (zh ? '計算（見依據）' : 'computed (see basis)')}`,
      `  ${zh ? '核對' : 'checked'}: ${r.checked} · ${r.page}`
    ];
    return lines.join('\n');
  }
  const lines = [`R — ${zh ? '拒答' : 'refused'}: ${r.why[L]}`];
  if (r.quantity) lines.push(`  ${r.quantity[L]}`);
  if (r.candidates) r.candidates.forEach(c => lines.push(`  ${c.id.padEnd(9)} ${c.symbol} — ${c[L]}`));
  return lines.join('\n');
}

function main(argv) {
  const o = parse(argv);
  const out = s => process.stdout.write(s + '\n');
  const err = s => process.stderr.write(s + '\n');
  if (o.version) { out(pkg.version); return 0; }
  if (o.help || (!o.cmd && !o.bad)) { (o.help ? out : err)(HELP); return o.help ? 0 : EXIT.usage; }
  if (o.bad) { err('dawnsci: ' + o.bad + '\n\n' + HELP); return EXIT.usage; }
  if (o.cmd === 'mcp') {
    if (o.words.length || o.json) { err('dawnsci: mcp takes no arguments\n\n' + HELP); return EXIT.usage; }
    require('./mcp.js').serve();
    return 0;
  }
  if (o.cmd === 'list') {
    const rows = O.graded().map(e => ({ id: e.id, symbol: e.sym, en: e.en, zh: e.zh }));
    if (o.json) out(JSON.stringify({ format: O.FORMAT, graded: rows, refused: O.REFUSED.map(r => ({ id: r.id, en: r.en, zh: r.zh })) }, null, 2));
    else rows.forEach(r => out(`${r.id.padEnd(9)} ${r.symbol} — ${r[o.lang]}`));
    return 0;
  }
  if (o.cmd !== 'ask') { err(`dawnsci: unknown command "${o.cmd}"\n\n` + HELP); return EXIT.usage; }
  const r = O.ask(o.words.join(' '));
  if (o.json) out(JSON.stringify(r, null, 2));
  else (r.grade === 'A' ? out : err)(text(r, o.lang));
  return r.grade === 'A' ? EXIT.A : EXIT[r.reason];
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { main, parse, text, EXIT };

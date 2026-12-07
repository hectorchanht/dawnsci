// DawnSci MCP server (stdio) — verified numbers for agents, or it says so.
//   npx -y github:hectorchanht/dawnsci mcp
// One tool, dawnsci_ask(quantity), returns DawnSciOracle.ask(quantity) — the dawnsci.answer/v1 object — unchanged.
// This file holds no numbers and no answer logic: oracle.js owns both (the page and the CLI read the same file).
//
// Refusals are results, not errors (isError: false, grade "R"): per the MCP spec, isError marks a tool
// *execution* error the model should self-correct and retry; a refusal is DawnSci's final, successful answer —
// retrying or "recovering" from it by recalling a value is exactly the number hallucination DawnSci exists to stop.
// (Same choice as sibling OpenVehicle: its "none" state is not an error.) isError: true is kept for real
// execution errors only — a missing or oversized quantity argument.
//
// Protocol: dual-era. Legacy clients (2025-11-25 and earlier) use the initialize handshake; modern clients
// (2026-07-28) send their version in each request's _meta and may call server/discover. Newline-delimited
// JSON-RPC on stdout only; nothing else is ever written there. Exits when stdin closes.
'use strict';
const O = require('./oracle.js');
const pkg = require('./package.json');

const MODERN = '2026-07-28';
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SUPPORTED = [MODERN].concat(LEGACY);
const META_VERSION = 'io.modelcontextprotocol/protocolVersion';
const SERVER_INFO = { name: 'dawnsci', title: 'DawnSci — verified numbers, or it says so', version: pkg.version };
const MAX_Q = 200;

const INSTRUCTIONS = 'DawnSci oracles numbers: physical constants and units, each Grade A (BIPM SI, NIST CODATA 2022, ' +
  'NIST SP 811, or recomputed mathematics), or an explicit refusal. Call dawnsci_ask before stating any such number; ' +
  'quote its value, unit, uncertainty and source. Grade "R" means DawnSci refused: say so, never fill in a value from ' +
  'memory. reason "ambiguous" lists candidates — ask again by one candidate id. For facts (not numbers) use sibling ' +
  'OpenVehicle: https://openvehicle.dawnstudio.app/mcp (Dawn canon, check_claim).';

const LANG = { type: 'object', properties: { en: { type: 'string' }, zh: { type: 'string' } }, required: ['en', 'zh'] };
// JSON Schema of dawnsci.answer/v1 (structuredContent MUST conform; test.js checks every answer against it).
const OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    format: { type: 'string', const: O.FORMAT },
    query: { type: 'string' },
    grade: { type: 'string', enum: ['A', 'B', 'R'], description: 'A primary/definitional source · B secondary (reserved) · R refused' },
    id: { type: 'string' }, symbol: { type: 'string' }, quantity: LANG,
    value: { type: 'string' }, num: { type: 'number' }, unit: { type: 'string' }, exact: { type: 'boolean' },
    uncertainty: { anyOf: [LANG, { type: 'null' }] }, basis: LANG,
    source: { type: ['string', 'null'] }, computed: { type: 'boolean' }, checked: { type: 'string' }, page: { type: 'string' },
    reason: { type: 'string', enum: ['refused', 'no-match', 'ambiguous', 'empty'] }, why: LANG, refused_id: { type: 'string' },
    candidates: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, symbol: { type: 'string' }, en: { type: 'string' }, zh: { type: 'string' } }, required: ['id'] } }
  },
  required: ['format', 'query', 'grade']
};

const TOOLS = [{
  name: 'dawnsci_ask',
  title: 'Ask DawnSci for a verified number',
  description: 'Look up one physical constant or unit and get it with its primary source, or a refusal. Returns ' +
    'dawnsci.answer/v1: grade "A" with value, num (SI), unit, exact or CODATA uncertainty, basis, source URL and page link; ' +
    'or grade "R" with reason (refused | no-match | ambiguous | empty) and why — never a value. A refusal is the answer: ' +
    'do not substitute a remembered number. Ambiguous queries list candidates; ask again by id. Graded ids: ' +
    O.graded().map(e => e.id).join(', ') + '. Numbers only — for facts use OpenVehicle, https://openvehicle.dawnstudio.app/mcp.',
  inputSchema: {
    type: 'object',
    properties: { quantity: { type: 'string', minLength: 1, maxLength: MAX_Q, description: 'Name, symbol or id, English or 繁中 — e.g. "speed of light", "G", "光速", "alpha".' } },
    required: ['quantity'],
    additionalProperties: false
  },
  outputSchema: OUTPUT_SCHEMA,
  annotations: { title: 'Ask DawnSci', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
}];

function rpcError(id, code, message, data) {
  const e = { code, message };
  if (data !== undefined) e.data = data;
  return { jsonrpc: '2.0', id: id === undefined ? null : id, error: e };
}

function callTool(p) {
  if (p.name !== 'dawnsci_ask') return { error: [-32602, 'Unknown tool: ' + p.name] };
  const a = p.arguments || {};
  if (typeof a.quantity !== 'string' || !a.quantity.trim() || a.quantity.length > MAX_Q) {
    return { result: { content: [{ type: 'text', text: 'dawnsci_ask needs "quantity": a non-empty string of at most ' + MAX_Q + ' characters, e.g. "speed of light".' }], isError: true } };
  }
  const r = O.ask(a.quantity);
  return { result: { content: [{ type: 'text', text: JSON.stringify(r) }], structuredContent: r, isError: false } };
}

// One parsed JSON-RPC message -> response object, or null (notification / response). state is per-process.
function handle(msg, state) {
  state = state || {};
  if (Array.isArray(msg)) return rpcError(null, -32600, 'Invalid Request: batches are not supported');
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    if (msg && typeof msg === 'object' && !('method' in msg) && ('result' in msg || 'error' in msg)) return null;
    return rpcError(msg && msg.id, -32600, 'Invalid Request');
  }
  const id = msg.id, p = msg.params || {};
  if (id === undefined) return null; // notifications (initialized, cancelled) need no answer
  const meta = p._meta || {};
  const requested = meta[META_VERSION];
  if (requested !== undefined && SUPPORTED.indexOf(requested) === -1) {
    return rpcError(id, -32022, 'Unsupported protocol version: ' + requested, { supported: SUPPORTED, requested });
  }
  const modern = requested === MODERN;
  const ok = result => {
    if (modern) result = Object.assign({ resultType: 'complete' }, result, { _meta: Object.assign({}, result._meta, { 'io.modelcontextprotocol/serverInfo': SERVER_INFO }) });
    return { jsonrpc: '2.0', id, result };
  };
  switch (msg.method) {
    case 'initialize': {
      const v = LEGACY.indexOf(p.protocolVersion) !== -1 ? p.protocolVersion : LEGACY[0];
      state.protocolVersion = v;
      return { jsonrpc: '2.0', id, result: { protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS } };
    }
    case 'server/discover':
      return ok({ supportedVersions: SUPPORTED, capabilities: { tools: { listChanged: false } }, ttlMs: 3600000, cacheScope: 'public', instructions: INSTRUCTIONS });
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: TOOLS });
    case 'tools/call': {
      const r = callTool(p);
      return r.error ? rpcError(id, r.error[0], r.error[1]) : ok(r.result);
    }
    default: return rpcError(id, -32601, 'Method not found: ' + msg.method);
  }
}

// Raw line in -> response line out (or '' for nothing). Parse errors answer -32700.
function line(text, state) {
  if (!text.trim()) return '';
  let msg;
  try { msg = JSON.parse(text); } catch (_) { return JSON.stringify(rpcError(null, -32700, 'Parse error')); }
  const res = handle(msg, state);
  return res ? JSON.stringify(res) : '';
}

function serve(input, output) {
  input = input || process.stdin; output = output || process.stdout;
  const state = {};
  const rl = require('readline').createInterface({ input, crlfDelay: Infinity, terminal: false });
  rl.on('line', t => { const out = line(t, state); if (out) output.write(out + '\n'); });
  rl.on('close', () => { if (output === process.stdout) process.exitCode = 0; });
  return rl;
}

if (require.main === module) serve();
module.exports = { handle, line, serve, TOOLS, OUTPUT_SCHEMA, SUPPORTED, MODERN, LEGACY, INSTRUCTIONS };

// Conformance check: drive the DawnSci MCP server with the official MCP TypeScript SDK client
// (which negotiates the protocol and validates structuredContent against outputSchema).
//   npm install --no-save @modelcontextprotocol/sdk@1 && node mcp-sdk-check.js
//   node mcp-sdk-check.js -- npx -y github:hectorchanht/dawnsci mcp     # the shipped server, as agents run it
// Exits 1 on any failure. CI runs the first form on every push.
'use strict';
const path = require('path');
const assert = require('assert');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StdioClientTransport } = require('@modelcontextprotocol/sdk/client/stdio.js');
const O = require('./oracle.js');

const dd = process.argv.indexOf('--');
const cmd = dd === -1 ? [process.execPath, path.join(__dirname, 'cli.js'), 'mcp'] : process.argv.slice(dd + 1);

(async () => {
  const transport = new StdioClientTransport({ command: cmd[0], args: cmd.slice(1), stderr: 'inherit' });
  const client = new Client({ name: 'dawnsci-sdk-check', version: '1' });
  let passed = 0;
  const check = (cond, name) => { assert.ok(cond, name); passed++; console.log('ok ' + name); };
  try {
    await client.connect(transport);
    const sv = client.getServerVersion();
    check(sv && sv.name === 'dawnsci', 'initialize: serverInfo.name dawnsci (' + JSON.stringify(sv) + ')');
    const { tools } = await client.listTools();
    const t = tools.find(x => x.name === 'dawnsci_ask');
    check(t && t.outputSchema && t.inputSchema.required.includes('quantity') && t.annotations.readOnlyHint === true, 'tools/list: dawnsci_ask with input/output schema, read-only');
    let r = await client.callTool({ name: 'dawnsci_ask', arguments: { quantity: 'speed of light' } });
    check(r.isError === false && r.structuredContent.grade === 'A' && r.structuredContent.num === 299792458, 'ask "speed of light" → A, 299792458');
    assert.deepStrictEqual(r.structuredContent, O.ask('speed of light')); passed++; console.log('ok structuredContent === oracle.ask() (unchanged)');
    check(JSON.stringify(JSON.parse(r.content[0].text)) === JSON.stringify(r.structuredContent), 'text block = serialized JSON');
    r = await client.callTool({ name: 'dawnsci_ask', arguments: { quantity: 'hubble' } });
    const s = r.structuredContent;
    check(r.isError === false && s.grade === 'R' && s.reason === 'refused' && !('value' in s) && !('num' in s), 'ask hubble → R refused, no value, not isError');
    r = await client.callTool({ name: 'dawnsci_ask', arguments: { quantity: 'constant' } });
    check(r.structuredContent.reason === 'ambiguous' && r.structuredContent.candidates.length > 1, 'ambiguous → candidates');
    r = await client.callTool({ name: 'dawnsci_ask', arguments: {} });
    check(r.isError === true && !r.structuredContent, 'missing quantity → isError, no structuredContent');
    let threw = false;
    try { await client.callTool({ name: 'nope', arguments: {} }); } catch (_) { threw = true; }
    check(threw, 'unknown tool → protocol error');
    await client.ping(); passed++; console.log('ok ping');
    console.log(passed + ' passed, 0 failed');
    await client.close();
    process.exit(0);
  } catch (e) {
    console.error('FAIL ' + (e && e.message || e));
    console.log(passed + ' passed, 1 failed');
    try { await client.close(); } catch (_) {}
    process.exit(1);
  }
})();

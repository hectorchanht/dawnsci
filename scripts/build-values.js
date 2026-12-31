#!/usr/bin/env node
// Writes values.json: every graded answer and every refusal in oracle.js, as plain JSON for other services
// (OpenOracle reads it live). oracle.js stays the one owner; test.js fails when this file is out of date.
// Run after any change to oracle.js: node scripts/build-values.js
'use strict';
const fs = require('fs');
const path = require('path');
const O = require('../oracle.js');

function build() {
  const values = O.graded().map(e => { const { query, format, ...answer } = O.ask(e.id); return answer; });
  const refused = O.REFUSED.map(r => ({ id: r.id, quantity: { en: r.en, zh: r.zh }, grade: 'R', why: r.why }));
  return JSON.stringify({ format: 'dawnsci.values/v1', checked: O.CHECKED, values, refused }, null, 1) + '\n';
}
if (require.main === module) fs.writeFileSync(path.join(__dirname, '..', 'values.json'), build());
module.exports = { build };

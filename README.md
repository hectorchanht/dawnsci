# DawnSci

**Verified numbers, or it says so.**

A Dawn Studio project — live at https://dawnsci.dawnstudio.app

## Files

- `index.html` — the public page: END GOAL, ROADMAP, STATUS, and the searchable oracle table.
- `oracle.js` — the single source of every number on the page (25 Grade A entries + the refused list), its rules and its renderer.
- `cli.js` — the CLI: `dawnsci ask <quantity>`. Formats only; every number comes from `oracle.js`.
- `package.json` — makes the repo runnable as `npx github:hectorchanht/dawnsci` (private: not published to npm).
- `llms.txt` — the entry point for AIs: what DawnSci answers, how to ask it, and the bridge to OpenVehicle (facts).
- `test.js` — seam tests: `node test.js` (offline), `node test.js --live` (also checks the deployed `index.html`, `oracle.js`, `cli.js`, `llms.txt` MD5 against the repo; `llms.txt` must be served as `text/plain`, not the HTML fallback).

## CLI

```sh
npx github:hectorchanht/dawnsci ask "speed of light"   # value, unit, exact/uncertainty, grade, source
npx github:hectorchanht/dawnsci ask G --json           # dawnsci.answer/v1 JSON
npx github:hectorchanht/dawnsci ask hubble             # R — refused, with the reason
npx github:hectorchanht/dawnsci list                   # every graded id
```

Exit codes: `0` graded answer · `1` refused or no match · `2` usage error · `3` ambiguous (several graded matches — ask by id; DawnSci never picks one for you).

`--json` emits the source-graded answer format `dawnsci.answer/v1` (roadmap item 4): `grade` is `A` (primary/definitional source), `B` (secondary — reserved, none served yet) or `R` (refused). An `A` answer carries `id, symbol, quantity{en,zh}, value, num, unit, exact, uncertainty, basis{en,zh}, source, computed, checked, page`; an `R` answer carries `reason` (`refused` | `no-match` | `ambiguous` | `empty`) and `why{en,zh}`, plus `refused_id` or `candidates` — and never a value.

Why `npx github:` and not the npm registry: GitHub is already the one place DawnSci is deployed from (a push to `main` deploys the page), so the CLI ships from the same commit with no second copy to drift and no registry account to hold. Cost: the first run needs git and fetches the repo.

The core is `DawnSciOracle.ask(q)` in `oracle.js`; roadmap item 3 (MCP server) wraps the same function.

Bridges: Dawn AI's remedy table names DawnSci as the cure for number hallucination — agents call `dawnsci ask … --json` (MCP next) instead of recalling a constant.

OpenVehicle (https://openvehicle.dawnstudio.app/llms.txt) is the facts sibling: it names DawnSci for numbers, and DawnSci's `llms.txt` names it back — API `GET /api/check?claim=`, MCP `https://openvehicle.dawnstudio.app/mcp`. When DawnSci's MCP server ships, its tool descriptions name OpenVehicle the same way.

## Oracle rules

- Grade A only: a primary or definitional source — BIPM SI, NIST CODATA 2022, NIST SP 811 — or pure mathematics that `test.js` recomputes.
- Sources must be `https` on a primary host (`bipm.org`, `nist.gov`; `oeis.org` for digit references).
- Measured constants show their CODATA standard uncertainty; exact ones say "exact".
- Anything that cannot be graded gets no number. It is listed as Refused (grade R) with the reason.
- The shown value string must equal its numeric value, and derived values (R, F, σ, eV) are recomputed from the defining constants.
- STATUS on the page must state the real graded and refused counts (tested).

URL = state: `?q=<search>`, `?lang=zh`, `#c-<id>` for one entry (for example `#c-g`).

Pages is git-connected: a push to `main` deploys.

Built in the open by one human + AI — Dawn Studio.

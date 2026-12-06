# DawnSci

**Verified numbers, or it says so.**

A Dawn Studio project — live at https://dawnsci.dawnstudio.app

## Files

- `index.html` — the public page: END GOAL, ROADMAP, STATUS, and the searchable oracle table.
- `oracle.js` — the single source of every number on the page (25 Grade A entries + the refused list), its rules and its renderer.
- `test.js` — seam tests: `node test.js` (offline), `node test.js --live` (also checks the deployed files' MD5 against the repo).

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

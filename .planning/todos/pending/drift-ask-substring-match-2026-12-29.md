---
title: ask() answers a different question with Grade A
created: 2026-12-29
severity: high
source: .planning/audits/drift-2026-12-29.md F1
files: oracle.js, test.js
---

**Problem:** One substring hit is served as Grade A: `newton`, `kelvin`, `gold`, `volt`, `speed`. The exact name `Boltzmann constant` is refused as ambiguous.

**Fix:** Match an exact id, symbol or full name (en or zh) first. Then require whole-word matches on names only, and return candidates instead of a value when the query is only part of a name. Keep the page search (`matches`) as loose as it is.

**Done when:** The five `known()` probes at test.js:869-870 become `ok()`, `NAME_AMBIGUOUS` is empty, and every graded name still resolves.

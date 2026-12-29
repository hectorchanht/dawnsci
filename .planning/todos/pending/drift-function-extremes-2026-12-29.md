---
title: Functions give Grade A to overflowed or cancelled results
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md F3
files: oracle.js, test.js
---

**Problem:** `xyk.swap` returns Infinity or pay 0 as Grade A. `apy.fromRate` returns apy 0 or a rounded value for tiny rates.

**Fix:** Refuse non-finite or zero results in `xyk.swap`, as `rug.pull` does. Compute apy as `Math.expm1(n * Math.log1p(rate))`.

**Done when:** The five `known()` probes at test.js:862-868 become `ok()`.

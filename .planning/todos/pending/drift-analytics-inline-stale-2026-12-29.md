---
title: Inlined Dawn Analytics is v1.3.0, canonical is v1.5.0
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md F4
files: index.html, .github/workflows/test.yml
---

**Problem:** The inline copy differs from the canonical module and CI does not notice.

**Fix:** Re-inline `dawn-analytics/browser/dawn-analytics.js`, keeping the site snippet below it, and run its `check-inline.mjs` in CI. Read the v1.4.0 and v1.5.0 changes first.

**Done when:** `check-inline.mjs index.html` exits 0, in CI too.

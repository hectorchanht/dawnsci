---
title: README.en.md has no tests
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md F8
files: test.js
---

**Problem:** The documentation checks read README.md only.

**Fix:** Run the same checks over both files, and compare their code blocks and graded count.

**Done when:** Removing `bridge.drain` from README.en.md fails test.js.

**Closed 2026-12-29:** test.js compares commands, function signatures, links and graded count across both files. Checked by removing `DawnSciOracle.bridge.drain(` from README.en.md: test.js fails.

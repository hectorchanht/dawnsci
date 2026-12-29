---
title: Two test waves are not on origin/main
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md F6
files: test.js
---

**Problem:** `579b80a` and `b52545d` are on local main only, so CI on main runs 832 checks instead of 940.

**Fix:** Push local `main` after this audit is merged into it. The push triggers a Pages deploy; only test.js and .planning/ differ, and neither is published. Then clear the merged worktrees rug-pull and coverage-burn-2026-12-07, -14 and -21, after checking that no session uses them.

**Done when:** `git log origin/main..main` is empty and CI on main reports 940 or more.

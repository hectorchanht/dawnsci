---
title: Function answers carry the constants' check date
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md F9
files: oracle.js
---

**Problem:** Every function returns `checked: 2026-12-06`, before the functions existed.

**Fix:** Give each function its own date, or drop the field from `dawnsci.fn/v1`. Check OpenDeFi's use of the field first.

**Done when:** No function's `checked` date is earlier than its ship date.

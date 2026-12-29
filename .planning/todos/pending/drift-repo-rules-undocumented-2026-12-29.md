---
title: Repo pitfalls are not written down
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md F7
files: CLAUDE.md (new), README.md, README.en.md
---

**Problem:** No CLAUDE.md, and the READMEs omit the publish allowlist and chrome files.

**Fix:** Add a short CLAUDE.md: allowlist in `_routes.json`, chrome through `dawn-chrome.json` and sync, both READMEs together, STATUS counts, the test commands, and a todo for each new `known()` probe. Add the missing files to both READMEs.

**Done when:** CLAUDE.md exists and both Files lists name the publish and chrome files.

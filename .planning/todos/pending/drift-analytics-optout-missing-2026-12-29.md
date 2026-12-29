---
title: No working analytics opt-out on this site
created: 2026-12-29
severity: high
source: .planning/audits/drift-2026-12-29.md F2
files: index.html
---

**Problem:** The comment promises an opt-out in the footer or settings; the page has none. The dawnstudio.app/privacy toggle writes localStorage on another origin.

**Fix:** Best fixed once for the fleet, in the shared chrome footer or the analytics module, because every subdomain on this pattern may have the same gap (not checked here). Otherwise add a control here that calls `DA.setOptOut`.

**Done when:** Switching it off on dawnsci.dawnstudio.app stops events after a reload, and a test covers it.

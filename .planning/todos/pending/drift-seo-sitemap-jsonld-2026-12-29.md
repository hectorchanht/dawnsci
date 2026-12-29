---
title: No sitemap or structured data
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md F10
files: index.html, sitemap.xml (new), _routes.json
---

**Problem:** `/sitemap.xml` answers 404 and the page has no JSON-LD.

**Fix:** Add both, and list `/sitemap.xml` in `_routes.json`, or it will still answer 404.

**Done when:** `/sitemap.xml` answers 200 live and the JSON-LD parses.

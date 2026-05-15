---
type: meta
title: "Dashboard"
created: 2026-05-13
updated: 2026-05-13
tags: []
status: active
---
# Wiki Dashboard

Navigation: [[index]] | [[overview]] | [[log]] | [[hot]]

The dashboard uses **Obsidian Bases**. Open [dashboard.base](dashboard.base) directly for the interactive view.

Bases, CSS snippets, and any Dataview fallback below are vault-local browsing aids. Obsidian community plugins are optional and are not required for Codex workflows.

---

## Legacy Dataview Dashboard (Optional)

If you prefer Dataview, the queries below remain as a fallback.

### Recent Activity

```dataview
TABLE type, status, updated FROM "wiki" SORT updated DESC LIMIT 15
```

### Seed Pages (Need Development)

```dataview
LIST FROM "wiki" WHERE status = "seed" SORT updated ASC
```

### Entities Missing Sources

```dataview
LIST FROM "wiki/entities" WHERE !sources OR length(sources) = 0
```

### Open Questions

```dataview
LIST FROM "wiki/questions" WHERE status = "developing" OR status = "seed" SORT updated DESC
```

### Comparisons

```dataview
TABLE verdict FROM "wiki/comparisons" SORT updated DESC
```

### Sources

```dataview
TABLE author, date_published, updated FROM "wiki/sources" WHERE type = "source" SORT updated DESC LIMIT 10
```

---
type: meta
title: "Getting Started"
created: 2026-05-13
updated: 2026-05-13
tags: []
status: active
---
# Getting Started with Nutrition Demo Wiki

Welcome. This vault is a compounding knowledge base built for Codex-friendly wiki operations.

---

## Three-Step Quick Start

Follow the sequence below when starting a new line of research.

### 1. Add a source

Put a file into `.raw/` or point `/wiki ingest` at a local file or URL.

### 2. Ingest it

Run:

```text
/wiki ingest <url|file>
```

The ingest workflow preserves raw provenance and compiles linked wiki pages under `wiki/`.

### 3. Ask and file durable answers

Run:

```text
/wiki query "<question>"
/wiki research "<topic|question>"
```

Use `wiki/questions/` and `wiki/reports/` for answers or reports worth keeping.

---

## Key Pages

- [[index]]
- [[overview]]
- [[hot]]
- [[dashboard]]
- [Wiki Map.canvas](Wiki Map.canvas)

## Operating Loop

1. Start from `wiki/hot.md`
2. Check `wiki/index.md` or the relevant sub-index
3. Write compiled pages under `wiki/`
4. Refresh indexes, log, and hot cache
5. Run lint before claiming completion

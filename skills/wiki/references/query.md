# Query

`/wiki query` answers from the target wiki first. It should not silently file every answer.

Workflow:

1. Resolve the named vault.
2. Read `wiki/hot.md`.
3. Read `wiki/index.md` and relevant sub-indexes.
4. Open only the pages needed to answer well.
5. Answer with reader-facing citations to compiled wiki pages.
6. If the answer is durable or high-value, ask whether to save it under `wiki/questions/`.
7. When saving, include compiled citations in the body and `.raw/` provenance paths in frontmatter or a provenance section.
8. After saving, refresh indexes, log, hot cache, and lint.

If the wiki lacks evidence, say what is missing and suggest sources or research instead of filling gaps from memory.

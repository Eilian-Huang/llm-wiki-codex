---
name: wiki-query
description: >
  Operation surface for /wiki query. Resolves a named vault, answers from compiled
  wiki pages with citations, offers to save durable answers, and closes saved
  answers with index, log, hot-cache, and lint updates.
---

# Wiki Query

`/wiki query` answers from the target wiki first. It is read-heavy by default and
becomes a write only when the user accepts a save offer.

## References

Load these before acting:

- `../wiki/references/commands.md`
- `../wiki/references/query.md`

## Prelude

1. Resolve `--wiki <name>` to the target vault path.
2. Read `wiki/hot.md` first.
3. Read `wiki/index.md` and any relevant sub-indexes before opening individual compiled pages.
4. Open only the pages needed to answer well.

## Workflow

1. Choose a query depth:
   - `quick`: use hot cache and index for simple fact lookup or recent-context checks.
   - `standard`: use hot cache, index, relevant sub-indexes, and targeted compiled pages.
   - `deep`: traverse cross-references and suggest research when evidence is thin.
2. Use `node scripts/wiki-query.js --vault <absolute-path> plan --question "<question>" --mode quick|standard|deep --json` when you need a deterministic read plan.
3. Answer from compiled wiki pages, not from guesswork about the vault.
4. Cite reader-facing compiled pages in the response.
5. If the wiki lacks evidence, say what is missing and suggest ingest or research instead of filling the gap from memory.
6. If the answer is durable or high-value, ask whether to save it under `wiki/questions/`.
7. Save only after explicit user approval.
8. When saving, prefer `node scripts/wiki-query.js --vault <absolute-path> save --title "<title>" --question "<question>" --answer "<answer>" ...` if that helper exists. Otherwise, write the equivalent `wiki/questions/` page directly with compiled citations and raw provenance links.

## Closeout

After saving an answer:

1. Refresh indexes with `node scripts/wiki-index.js --vault <absolute-path>`.
2. Append a concise save entry to `wiki/log.md`.
3. Refresh `wiki/hot.md` with the saved answer and any newly linked pages.
4. Run `node scripts/wiki-lint.js --vault <absolute-path>`.

## Guardrails

- Do not silently file every answer.
- Do not invent save flags; the save decision happens through the chat offer.
- Do not bypass the hot-cache and index prelude.
- Do not present vault-specific claims without compiled-page support.

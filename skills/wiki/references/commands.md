# Commands

The first-version command surface is intentionally small:

```text
/wiki
/wiki init --wiki <name>
/wiki research "<topic|question>" --wiki <name> [--deep] [--plan] [--sources N]
/wiki query "<question>" --wiki <name>
/wiki ingest <url|file> --wiki <name>
/wiki lint --wiki <name>
/wiki canvas --wiki <name>
```

`--wiki <name>` selects a named Obsidian vault from `~/.config/llm-wiki-codex/vaults.json`. It does not select a topic folder.

Every write command should finish with:

```powershell
node scripts/wiki-index.js --vault <absolute-path>
node scripts/wiki-lint.js --vault <absolute-path>
```

Deterministic postcondition helpers are available for file writes that the skills have already decided to make:

```powershell
node scripts/wiki-ingest.js --vault <absolute-path> --source <file-or-url> --title "Source Title"
node scripts/wiki-query.js --vault <absolute-path> save --title "Answer Title" --question "Question" --answer "Answer" --source "wiki/sources/source-title.md"
node scripts/wiki-research.js validate-lane-packet --packet <file> --json
node scripts/wiki-research.js --vault <absolute-path> merge-lanes --topic "Topic" --packet <file> --json
node scripts/wiki-research.js --vault <absolute-path> file-report --topic "Topic" --summary "Summary" --source "wiki/sources/source-title.md"
```

Deferred commands for later versions: inventory, dataset, audit, output, assess, ingest-collection, and thesis.

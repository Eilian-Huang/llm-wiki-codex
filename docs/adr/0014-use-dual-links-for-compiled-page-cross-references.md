# Use Dual Links for Compiled-page Cross-references

We decided that compiled wiki pages should use dual links: an Obsidian wikilink plus a standard Markdown link on the same line. This preserves Obsidian graph behavior while keeping links usable for Codex, GitHub, and plain Markdown readers.

## Consequences

- Cross-references should look like `[[Creatine]] ([Creatine](../concepts/Creatine.md))` or the equivalent path for the actual file.
- Filename style can remain claude-obsidian-friendly; the decision does not require slug-only filenames.
- Link linting must validate both the wikilink target and the Markdown path when feasible.

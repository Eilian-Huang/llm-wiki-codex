---
name: obsidian-markdown
description: >
  Quick reference for writing Obsidian-flavored Markdown in vault pages: wikilinks,
  embeds, callouts, properties, tags, tables, Mermaid, and footnotes.
---

# Obsidian Markdown

Use this helper when writing or editing wiki pages. Keep `/wiki` as the command
surface; this skill is only about note syntax.

## Core links

- Basic wikilink: `[[Note Name]]`
- Aliased wikilink: `[[Note Name|Label]]`
- Heading link: `[[Note Name#Heading]]`
- Embed: `![[Note Name]]`
- Dual link for compiled pages: `[[Creatine]] ([Creatine](../concepts/Creatine.md))`

Prefer wikilinks for internal note relationships. Use normal Markdown links for
external URLs only.

## Callouts

Use Obsidian callouts for contradictions, gaps, and important takeaways.

```markdown
> [!note]
> General note.

> [!contradiction] Conflicting claim
> [[Page A]] and [[Page B]] disagree on dosage.

> [!tip] Key takeaway
> Short, durable guidance.
```

Built-in callouts include `note`, `tip`, `warning`, `question`, `success`,
`failure`, `bug`, `example`, and `quote`.

## Properties

Frontmatter is YAML between `---` lines. For wiki pages in this repo, follow
`../wiki/references/frontmatter.md`.

Key rules:

- Keep dates as `YYYY-MM-DD` for compiled pages.
- Quote wikilinks inside YAML: `"[[Page Name]]"`.
- Prefer list form over inline arrays when hand-writing durable metadata.
- Keep internal links in `related`, `sources`, or similar fields as wikilinks.

## Common syntax

```markdown
**bold**
*italic*
~~strike~~
==highlight==
`inline code`
```

```markdown
| Column A | Column B |
|----------|----------|
| Value    | Value    |
```

````markdown
```mermaid
graph TD
    A[Source] --> B[Concept]
```
````

```markdown
Sentence with a footnote.[^1]

[^1]: Footnote text.
```

## Guardrails

- Do not use Markdown file-path links for internal note relationships when a
  wikilink is appropriate.
- Do not use HTML for routine note formatting.
- Do not put headings inside callout bodies unless the rendered result is known
  to be acceptable.
- Do not invent syntax for Bases or Canvas files here; use the dedicated helper
  when working with `.base` or `.canvas`.

# CSS Snippets

`/wiki init` creates a vault-local snippet at
`.obsidian/snippets/vault-colors.css`. It is part of the initialized vault, not
the product root.

## What it does

The generated snippet has two jobs:

- color key wiki folders in the file explorer, including reports and theses
- style wiki-specific callouts for source notes, gaps, and follow-ups

The default callouts covered by the snippet are:

- `contradiction`
- `gap`
- `key-insight`
- `stale`
- `follow-up`
- `source-note`

Without the snippet enabled, those callouts still render as normal Obsidian
callouts, just without the custom colors and icons.

## How to enable it

In Obsidian:

1. Open Settings.
2. Go to Appearance.
3. Open CSS Snippets.
4. Refresh snippets if needed.
5. Enable `vault-colors`.

`/wiki init` also seeds conservative `.obsidian` defaults so the snippet can be
enabled without extra plugin installs.

## Bases and dashboard tie-in

The same init flow also creates `wiki/meta/dashboard.base` and enables the
Obsidian Bases core plugin in `.obsidian/core-plugins.json`. The snippet is
visual polish; Bases is the interactive dashboard layer for common vault health,
research reports, theses, open questions, and source provenance views.

## Guardrails

- Do not write snippet files into the product root.
- Do not require community plugins for the default snippet behavior.
- Keep Bases and CSS snippet usage optional and vault-local.
- Do not overwrite an existing user-customized `vault-colors.css` during init.

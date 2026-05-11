#!/usr/bin/env node
"use strict";

const path = require("node:path");
const { initDragonScale } = require("./lib/dragonscale");
const { ensureDir, writeTextIfMissing } = require("./lib/fs");

const WIKI_DIRS = [
  "sources",
  "entities",
  "concepts",
  "comparisons",
  "questions",
  "domains",
  "theses",
  "reports",
  "meta",
  "canvases"
];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = true;
      }
    }
  }
  return args;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function frontmatter(type, title) {
  const date = today();
  return `---\ntype: ${type}\ntitle: ${JSON.stringify(title)}\ncreated: ${date}\nupdated: ${date}\ntags: []\nstatus: active\n---\n`;
}

function indexTemplate(title) {
  return `${frontmatter("meta", title)}# ${title}\n\n| File | Summary | Tags | Updated |\n|------|---------|------|---------|\n`;
}

function textFile(text) {
  return `${text.trim()}\n`;
}

function jsonFile(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function vaultAgentsTemplate() {
  return textFile(`
# LLM Wiki Codex Vault Protocol

This vault is a durable, Obsidian-compatible wiki maintained through Codex and deterministic helper scripts.

## Operating Rules

- The wiki is the durable artifact; chat is the control surface.
- Read \`wiki/hot.md\` at the start of every wiki operation when it exists.
- Read \`wiki/index.md\` or relevant sub-indexes before opening many individual pages.
- Treat \`.raw/\` as immutable after ingestion.
- Treat \`wiki/\` as compiled, agent-maintained synthesis.
- Use dual links for compiled cross-references when practical: \`[[Name]] ([Name](../concepts/Name.md))\`.
- After meaningful writes, refresh indexes, append \`wiki/log.md\`, refresh \`wiki/hot.md\`, and run lint.

## Commands

\`\`\`text
/wiki
/wiki ingest <url|file>
/wiki query "<question>"
/wiki research "<topic|question>"
/wiki lint
/wiki canvas
\`\`\`

## Vault Layout

- \`.raw/\` stores source provenance and ingestion manifests.
- \`wiki/sources/\` stores compiled source pages.
- \`wiki/concepts/\`, \`wiki/entities/\`, and \`wiki/comparisons/\` store synthesized knowledge pages.
- \`wiki/reports/\` stores durable research outputs.
- \`wiki/meta/\` stores dashboards and maintenance artifacts.
- \`wiki/canvases/\` stores file-based Obsidian canvases.
  `);
}

function gettingStartedTemplate(title) {
  return `${frontmatter("meta", "Getting Started")}# Getting Started with ${title}

Welcome. This vault is a compounding knowledge base built for Codex-friendly wiki operations.

---

## Three-Step Quick Start

Follow the sequence below when starting a new line of research.

### 1. Add a source

Put a file into \`.raw/\` or point \`/wiki ingest\` at a local file or URL.

### 2. Ingest it

Run:

\`\`\`text
/wiki ingest <url|file>
\`\`\`

The ingest workflow preserves raw provenance and compiles linked wiki pages under \`wiki/\`.

### 3. Ask and file durable answers

Run:

\`\`\`text
/wiki query "<question>"
/wiki research "<topic|question>"
\`\`\`

Use \`wiki/questions/\` and \`wiki/reports/\` for answers or reports worth keeping.

---

## Key Pages

- [[index]]
- [[overview]]
- [[hot]]
- [[dashboard]]
- [Wiki Map.canvas](Wiki Map.canvas)

## Operating Loop

1. Start from \`wiki/hot.md\`
2. Check \`wiki/index.md\` or the relevant sub-index
3. Write compiled pages under \`wiki/\`
4. Refresh indexes, log, and hot cache
5. Run lint before claiming completion
`;
}

function dashboardBaseTemplate() {
  return textFile(`
filters:
  and:
    - file.inFolder("wiki")
    - file.ext == "md"
formulas:
  age_days: (now() - file.mtime).days
properties:
  type:
    displayName: Type
  status:
    displayName: Status
  updated:
    displayName: Updated
  formula.age_days:
    displayName: Days Since Edit
views:
  - type: table
    name: Recent Activity
    groupBy:
      property: type
      direction: ASC
    order:
      - file.name
      - type
      - status
      - updated
      - formula.age_days
    limit: 15
  - type: list
    name: Seed Pages (Need Development)
    filters:
      and:
        - status == "seed"
    order:
      - file.name
      - updated
  - type: list
    name: Entities Missing Sources
    filters:
      and:
        - file.inFolder("wiki/entities")
        - or:
            - "!sources"
            - sources.length == 0
    order:
      - file.name
  - type: list
    name: Open Questions
    filters:
      and:
        - file.inFolder("wiki/questions")
        - or:
            - status == "developing"
            - status == "seed"
    order:
      - file.name
      - updated
  - type: table
    name: Comparisons
    filters:
      and:
        - file.inFolder("wiki/comparisons")
    order:
      - file.name
      - verdict
      - updated
  - type: table
    name: Sources
    filters:
      and:
        - file.inFolder("wiki/sources")
        - type == "source"
    order:
      - file.name
      - author
      - date_published
      - updated
    limit: 10
  `);
}

function dashboardTemplate() {
  return `${frontmatter("meta", "Dashboard")}# Wiki Dashboard

Navigation: [[index]] | [[overview]] | [[log]] | [[hot]]

The dashboard uses **Obsidian Bases**. Open [dashboard.base](dashboard.base) directly for the interactive view.

---

## Legacy Dataview Dashboard (Optional)

If you prefer Dataview, the queries below remain as a fallback.

### Recent Activity

\`\`\`dataview
TABLE type, status, updated FROM "wiki" SORT updated DESC LIMIT 15
\`\`\`

### Seed Pages (Need Development)

\`\`\`dataview
LIST FROM "wiki" WHERE status = "seed" SORT updated ASC
\`\`\`

### Entities Missing Sources

\`\`\`dataview
LIST FROM "wiki/entities" WHERE !sources OR length(sources) = 0
\`\`\`

### Open Questions

\`\`\`dataview
LIST FROM "wiki/questions" WHERE status = "developing" OR status = "seed" SORT updated DESC
\`\`\`

### Comparisons

\`\`\`dataview
TABLE verdict FROM "wiki/comparisons" SORT updated DESC
\`\`\`

### Sources

\`\`\`dataview
TABLE author, date_published, updated FROM "wiki/sources" WHERE type = "source" SORT updated DESC LIMIT 10
\`\`\`
`;
}

function graphConfig() {
  return {
    "collapse-filter": false,
    search: "path:wiki",
    showTags: false,
    showAttachments: false,
    hideUnresolved: true,
    showOrphans: false,
    "collapse-color-groups": false,
    colorGroups: [
      { query: "path:wiki/domains", color: { a: 1, rgb: 5227007 } },
      { query: "path:wiki/entities", color: { a: 1, rgb: 12945088 } },
      { query: "path:wiki/concepts", color: { a: 1, rgb: 14474410 } },
      { query: "path:wiki/sources", color: { a: 1, rgb: 13537656 } },
      { query: "path:wiki/questions", color: { a: 1, rgb: 6986069 } },
      { query: "path:wiki/comparisons", color: { a: 1, rgb: 13658473 } },
      { query: "path:wiki/meta", color: { a: 1, rgb: 5676246 } },
      { query: "path:.raw", color: { a: 0.65, rgb: 8421504 } }
    ],
    showArrow: true,
    textFadeMultiplier: -1,
    nodeSizeMultiplier: 1.8,
    lineSizeMultiplier: 1.2,
    centerStrength: 0.5,
    repelStrength: 30,
    linkStrength: 1.5,
    linkDistance: 120,
    scale: 1
  };
}

function appConfig() {
  return {
    userIgnoreFilters: [
      "_templates/",
      "_attachments/",
      ".raw/"
    ]
  };
}

function appearanceConfig() {
  return {
    enabledCssSnippets: ["vault-colors"]
  };
}

function corePluginsConfig() {
  return {
    "file-explorer": true,
    "global-search": true,
    switcher: true,
    graph: true,
    backlink: true,
    canvas: true,
    "outgoing-link": true,
    "tag-pane": true,
    properties: true,
    "page-preview": true,
    templates: true,
    "command-palette": true,
    "editor-status": true,
    bookmarks: true,
    outline: true,
    "file-recovery": true,
    bases: true
  };
}

function vaultColorsTemplate() {
  return textFile(`
:root {
  --wiki-1: #4fc1ff;
  --wiki-2: #c586c0;
  --wiki-3: #dcdcaa;
  --wiki-4: #ce9178;
  --wiki-5: #6a9955;
  --wiki-6: #d16969;
  --wiki-7: #569cd6;
}

.nav-folder-title[data-path^="wiki/domains"]     { color: var(--wiki-1); }
.nav-folder-title[data-path^="wiki/entities"]    { color: var(--wiki-2); }
.nav-folder-title[data-path^="wiki/concepts"]    { color: var(--wiki-3); }
.nav-folder-title[data-path^="wiki/sources"]     { color: var(--wiki-4); }
.nav-folder-title[data-path^="wiki/questions"]   { color: var(--wiki-5); }
.nav-folder-title[data-path^="wiki/comparisons"] { color: var(--wiki-6); }
.nav-folder-title[data-path^="wiki/meta"]        { color: var(--wiki-7); }
.nav-folder-title[data-path=".raw"]              { color: #808080; opacity: 0.6; }

.callout[data-callout='contradiction'] {
  --callout-color: 209, 105, 105;
  --callout-icon: lucide-alert-triangle;
}
.callout[data-callout='gap'] {
  --callout-color: 220, 220, 170;
  --callout-icon: lucide-help-circle;
}
.callout[data-callout='key-insight'] {
  --callout-color: 79, 193, 255;
  --callout-icon: lucide-lightbulb;
}
.callout[data-callout='stale'] {
  --callout-color: 128, 128, 128;
  --callout-icon: lucide-clock;
}
  `);
}

function mainCanvasTemplate() {
  return jsonFile({
    nodes: [
      {
        id: "title",
        type: "text",
        text: "# Main Canvas\nStarter workspace for clustering sources, concepts, and reports.",
        x: -220,
        y: -280,
        width: 520,
        height: 90
      },
      {
        id: "general",
        type: "group",
        x: -320,
        y: -120,
        width: 920,
        height: 520,
        color: "5",
        label: "General"
      },
      {
        id: "index",
        type: "file",
        file: "wiki/index.md",
        x: -220,
        y: 20,
        width: 260,
        height: 100,
        color: "5"
      },
      {
        id: "start",
        type: "file",
        file: "wiki/getting-started.md",
        x: 100,
        y: 20,
        width: 260,
        height: 100,
        color: "4"
      },
      {
        id: "dashboard",
        type: "file",
        file: "wiki/meta/dashboard.md",
        x: 420,
        y: 20,
        width: 260,
        height: 100,
        color: "2"
      }
    ],
    edges: [
      {
        id: "edge-index-start",
        fromNode: "index",
        fromSide: "right",
        toNode: "start",
        toSide: "left",
        label: "begin here"
      },
      {
        id: "edge-start-dashboard",
        fromNode: "start",
        fromSide: "right",
        toNode: "dashboard",
        toSide: "left",
        label: "monitor"
      }
    ]
  });
}

function wikiMapCanvasTemplate() {
  return jsonFile({
    nodes: [
      {
        id: "title",
        type: "text",
        text: "# Wiki Map\nStarter navigation graph for the vault.",
        x: -240,
        y: -360,
        width: 520,
        height: 80
      },
      {
        id: "hub",
        type: "file",
        file: "wiki/index.md",
        x: -100,
        y: -40,
        width: 320,
        height: 160,
        color: "5"
      },
      {
        id: "overview",
        type: "file",
        file: "wiki/overview.md",
        x: -520,
        y: -20,
        width: 260,
        height: 90,
        color: "5"
      },
      {
        id: "hot",
        type: "file",
        file: "wiki/hot.md",
        x: -180,
        y: -240,
        width: 260,
        height: 90,
        color: "5"
      },
      {
        id: "log",
        type: "file",
        file: "wiki/log.md",
        x: 240,
        y: -240,
        width: 260,
        height: 90,
        color: "5"
      },
      {
        id: "dashboard",
        type: "file",
        file: "wiki/meta/dashboard.md",
        x: 420,
        y: 0,
        width: 280,
        height: 100,
        color: "2"
      },
      {
        id: "getting-started",
        type: "file",
        file: "wiki/getting-started.md",
        x: 180,
        y: 220,
        width: 280,
        height: 100,
        color: "4"
      },
      {
        id: "sources",
        type: "file",
        file: "wiki/sources/_index.md",
        x: -520,
        y: 220,
        width: 280,
        height: 100,
        color: "4"
      },
      {
        id: "concepts",
        type: "file",
        file: "wiki/concepts/_index.md",
        x: -180,
        y: 260,
        width: 280,
        height: 100,
        color: "2"
      },
      {
        id: "entities",
        type: "file",
        file: "wiki/entities/_index.md",
        x: -860,
        y: 0,
        width: 280,
        height: 100,
        color: "6"
      }
    ],
    edges: [
      { id: "hub-overview", fromNode: "hub", fromSide: "left", toNode: "overview", toSide: "right" },
      { id: "hub-hot", fromNode: "hub", fromSide: "top", toNode: "hot", toSide: "bottom" },
      { id: "hub-log", fromNode: "hub", fromSide: "top", toNode: "log", toSide: "bottom" },
      { id: "hub-dashboard", fromNode: "hub", fromSide: "right", toNode: "dashboard", toSide: "left" },
      { id: "hub-start", fromNode: "hub", fromSide: "bottom", toNode: "getting-started", toSide: "top" },
      { id: "hub-sources", fromNode: "hub", fromSide: "bottom", toNode: "sources", toSide: "top", label: "sources" },
      { id: "hub-concepts", fromNode: "hub", fromSide: "bottom", toNode: "concepts", toSide: "top", label: "concepts" },
      { id: "hub-entities", fromNode: "hub", fromSide: "left", toNode: "entities", toSide: "right", label: "entities" }
    ]
  });
}

function templateFile(type, title, body) {
  return `${frontmatter(type, title)}# ${title}\n\n${body.trim()}\n`;
}

function sourceTemplateFile() {
  return templateFile(
    "source",
    "Source Title",
    `
## Summary

[2-3 sentence summary of the source.]

## Key Claims

-

## Entities Mentioned

- [[]] -

## Concepts Introduced

- [[]] -

## Provenance

- Raw source:
- Source URL:
- Retrieved:

## Notes

-
`
  );
}

function conceptTemplateFile() {
  return templateFile(
    "concept",
    "Concept Title",
    `
## Definition

[What this concept is. Declarative, present tense. One clear paragraph.]

## How It Works

[Mechanism or explanation.]

## Why It Matters

[Significance in this domain.]

## Examples

-

## Connections

-

## Sources

-
`
  );
}

function questionTemplateFile() {
  return templateFile(
    "question",
    "Question Title",
    `
**Question:** [Restate the original query.]

## Answer

[The synthesized answer, with citations to specific wiki pages.]

## Confidence

[draft | solid | definitive] - [why]

## Related Questions

-

## Sources

-
`
  );
}

function entityTemplateFile() {
  return templateFile(
    "entity",
    "Entity Title",
    `
## Overview

[Who or what this is. One paragraph.]

## Key Facts

-

## Connections

-

## Sources

-
`
  );
}

function comparisonTemplateFile() {
  return templateFile(
    "comparison",
    "Comparison Title",
    `
## Overview

[Why these subjects are being compared and what question this answers.]

## Comparison

| Dimension | Subject A | Subject B |
|-----------|-----------|-----------|
| | | |

## Verdict

[One clear conclusion: which option is better for which use case.]

## Sources

-
`
  );
}

function reportTemplateFile() {
  return templateFile(
    "report",
    "Report Title",
    `
## Summary

## Key Findings

## Sources

## Open Questions
`
  );
}

function initVault(vault, title = "LLM Wiki", options = {}) {
  if (!path.isAbsolute(vault)) throw new Error(`--vault must be absolute: ${vault}`);

  for (const dir of [
    ".raw/articles",
    ".raw/images",
    ".raw/papers",
    ".raw/repos",
    ".raw/notes",
    ".raw/data",
    "_templates",
    "_attachments",
    ".obsidian",
    "wiki"
  ]) {
    ensureDir(path.join(vault, dir));
  }

  for (const dir of WIKI_DIRS) {
    ensureDir(path.join(vault, "wiki", dir));
    if (dir !== "canvases") {
      writeTextIfMissing(path.join(vault, "wiki", dir, "_index.md"), indexTemplate(`${dir} Index`));
    }
  }

  const manifest = path.join(vault, ".raw", ".manifest.json");
  writeTextIfMissing(manifest, `${JSON.stringify({ version: 1, sources: [] }, null, 2)}\n`);

  writeTextIfMissing(path.join(vault, "wiki", "index.md"), indexTemplate(`${title} Index`));
  writeTextIfMissing(
    path.join(vault, "wiki", "hot.md"),
    `${frontmatter("meta", "Hot Cache")}# Recent Context\n\nUse this page as the session prelude for the vault.\n\n## Last Updated\n${today()} - Vault initialized.\n\n## Key Recent Facts\n- Empty wiki initialized.\n\n## Recent Changes\n- Created initial wiki structure.\n\n## Active Threads\n- None.\n`
  );
  writeTextIfMissing(
    path.join(vault, "wiki", "log.md"),
    `${frontmatter("meta", "Log")}# Log\n\nChronological record of meaningful vault operations.\n\n## [${today()}] init | ${title}\n- Initialized the vault structure and starter assets.\n`
  );
  writeTextIfMissing(path.join(vault, "wiki", "overview.md"), `${frontmatter("meta", "Overview")}# ${title}\n\nThis wiki is ready for sources, research, and queries.\n`);
  writeTextIfMissing(path.join(vault, "_templates", "source.md"), sourceTemplateFile());
  writeTextIfMissing(path.join(vault, "_templates", "concept.md"), conceptTemplateFile());
  writeTextIfMissing(path.join(vault, "_templates", "question.md"), questionTemplateFile());
  writeTextIfMissing(path.join(vault, "AGENTS.md"), vaultAgentsTemplate());
  writeTextIfMissing(path.join(vault, "wiki", "getting-started.md"), gettingStartedTemplate(title));
  writeTextIfMissing(path.join(vault, "wiki", "meta", "dashboard.base"), dashboardBaseTemplate());
  writeTextIfMissing(path.join(vault, "wiki", "meta", "dashboard.md"), dashboardTemplate());
  writeTextIfMissing(path.join(vault, ".obsidian", "graph.json"), jsonFile(graphConfig()));
  writeTextIfMissing(path.join(vault, ".obsidian", "app.json"), jsonFile(appConfig()));
  writeTextIfMissing(path.join(vault, ".obsidian", "appearance.json"), jsonFile(appearanceConfig()));
  writeTextIfMissing(path.join(vault, ".obsidian", "core-plugins.json"), jsonFile(corePluginsConfig()));
  writeTextIfMissing(path.join(vault, ".obsidian", "snippets", "vault-colors.css"), vaultColorsTemplate());
  writeTextIfMissing(path.join(vault, "wiki", "canvases", "main.canvas"), mainCanvasTemplate());
  writeTextIfMissing(path.join(vault, "wiki", "Wiki Map.canvas"), wikiMapCanvasTemplate());
  writeTextIfMissing(path.join(vault, "_templates", "entity.md"), entityTemplateFile());
  writeTextIfMissing(path.join(vault, "_templates", "comparison.md"), comparisonTemplateFile());
  writeTextIfMissing(path.join(vault, "_templates", "report.md"), reportTemplateFile());
  if (options.dragonscale) {
    initDragonScale(vault);
  }

  return vault;
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.vault) {
    console.error('Usage: node scripts/wiki-init.js --vault <absolute-path> --title "Wiki Title" [--dragonscale|--no-dragonscale]');
    return 2;
  }
  try {
    initVault(path.resolve(args.vault), args.title || "LLM Wiki", { dragonscale: !args["no-dragonscale"] });
    console.log(`initialized ${path.resolve(args.vault)}`);
    return 0;
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { initVault, WIKI_DIRS };

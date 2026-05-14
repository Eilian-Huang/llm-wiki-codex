# LLM Wiki Codex

This context defines the product language for building a Codex-native Obsidian wiki companion from the LLM Wiki pattern, the claude-obsidian vault experience, and llm-wiki's research infrastructure.

## Language

**Codex-native Obsidian Wiki Companion**:
The product being built: a Codex plugin and workflow layer that maintains an Obsidian-compatible wiki vault while using llm-wiki-style research, provenance, audit, and compilation flows.
_Avoid_: claude-obsidian port, llm-wiki fork, generic RAG app

**Vault UX**:
The Obsidian-facing authoring and navigation experience, including `wiki/`, hot cache, graph/canvas affordances, templates, and scaffolded note structure.
_Avoid_: frontend, UI shell

**Vault Structure**:
The default on-disk layout inherited from claude-obsidian: `.raw/`, `wiki/`, `_templates/`, `_attachments/`, and root agent instructions.
_Avoid_: hub, topic wiki

**Raw Source Layer**:
The immutable `.raw/` layer inside each named vault where retrieved articles, papers, repositories, notes, and data are stored with provenance frontmatter.
_Avoid_: source summaries, compiled pages

**URL Ingest**:
The `/wiki ingest` path that fetches a user- or agent-supplied HTTP(S) URL, stores a provenance-bearing `.raw/articles/` record, and compiles a source page without pretending to perform autonomous web research.
_Avoid_: live web research, crawler

**Readable Extraction**:
The zero-dependency, best-effort cleanup that strips obvious HTML boilerplate from URL sources while recording cleanup status for auditability.
_Avoid_: exact defuddle parity, fact extraction

**Image Source Record**:
The `.raw/images/` Markdown provenance record for a local image source. It may include supplied OCR or vision notes, but must record `vision_status: not_supplied` when no image-understanding step happened.
_Avoid_: generated caption when no vision step ran

**Source Delta Manifest**:
The `.raw/.manifest.json` source registry that records source identity, kind, hash, raw record path, compiled pages, timestamps, and DragonScale address mappings so unchanged ingests can be skipped safely.
_Avoid_: inventory system, dataset registry

**Source Provenance**:
Structured metadata on raw source files that records where evidence came from, when it was retrieved, how credible it is, and which research session ingested it.
_Avoid_: citation when referring to source-file metadata

**Compiled Citation**:
A reader-facing citation or link from one compiled wiki page to another compiled page such as a concept, source summary, question, report, or thesis.
_Avoid_: provenance link

**Provenance Link**:
A traceability link from a compiled wiki page back to one or more immutable `.raw/` source files.
_Avoid_: reader citation

**Dual Link**:
A cross-reference that includes both an Obsidian wikilink and a standard Markdown link on the same line.
_Avoid_: wikilink-only, markdown-only when linking compiled pages

**Compiled Frontmatter**:
The concise YAML metadata used on compiled `wiki/` pages, including type, title, dates, tags, status, confidence, related pages, reader-facing sources, and raw provenance links.
_Avoid_: raw provenance schema

**Hot Cache**:
The bounded `wiki/hot.md` recent-context cache read at the start of wiki operations and refreshed after meaningful writes.
_Avoid_: log, full index

**File Canvas**:
An Obsidian `.canvas` artifact maintained by Codex through filesystem writes, without requiring Obsidian REST API, MCP, or GUI automation.
_Avoid_: live canvas, REST canvas

**Media Canvas Node**:
A vault-relative `.canvas` file node for an image, PDF, Markdown note, or other attachment. Codex may size common media nodes for review, but the stored path must remain portable and confined to the named vault.
_Avoid_: absolute media path, external file node

**DragonScale Default**:
The V2 posture where DragonScale memory capabilities are enabled by default: `.vault-meta/`, deterministic addresses, log folds, DragonScale-aware lint, boundary-first research suggestions, and semantic tiling when local dependencies are available.
_Avoid_: optional extension, manual add-on, disabled-by-default memory layer

**Semantic Tiling Provider**:
A local-only DragonScale mechanism that compares compiled wiki pages for overlap and returns `available`, `skipped-no-provider`, `skipped-no-model`, `review`, or `error` without calling remote embedding endpoints in the baseline helper.
_Avoid_: remote embedding service, required dependency

**Semantic Tiling Cache**:
The `.vault-meta/tiling-cache.json` artifact written by the tiling helper when a local provider runs, containing status, thresholds, provider metadata, and review/error pairs for lint.
_Avoid_: source manifest, research report

**Semantic Tiling Report**:
An optional `wiki/meta/` Markdown report generated from tiling results. It must stay vault-confined and is a maintenance artifact, not a compiled source or research report.
_Avoid_: external report path, source page

**Boundary Score Reason**:
The outbound, inbound, and score details returned with DragonScale boundary candidates so no-topic research selection can explain why a page is on the edge of the graph.
_Avoid_: hidden heuristic

**First-run Helper**:
A Codex-only Node utility that creates or updates the named vault registry and runs vault init, index, lint, and DragonScale status in one local setup flow.
_Avoid_: installer, multi-runtime setup, Obsidian plugin installer

**Vault-Local Scaffold**:
The first-version setup behavior that creates only files and folders inside the target named vault, including basic `.obsidian/` config, templates, wiki directories, indexes, hot cache, log, overview, and optional CSS snippet.
_Avoid_: Obsidian installer, plugin installer, global Obsidian setup

**Optional Obsidian Integration**:
User-managed Obsidian REST, MCP, CLI, or GUI automation that may help a personal workflow but is not required by the Codex product runtime, install path, init path, or verification path.
_Avoid_: required Obsidian integration, hidden runtime dependency

**Operation Lifecycle Helper**:
An explicit Codex-local helper for wiki operation preflight and closeout. Preflight is read-only; closeout refreshes indexes, optional log entry, hot cache, and lint without becoming a runtime hook, auto-commit hook, or Obsidian automation layer.
_Avoid_: hook, auto-commit hook, global session hook

**Operation Preflight**:
The read-only half of the **Operation Lifecycle Helper**. It reports hot-cache summary, index freshness, initialized-vault checks, DragonScale status, and semantic tiling state without creating files or changing vault state.
_Avoid_: session hook, hidden restore

**Operation Closeout**:
The explicit write-side half of the **Operation Lifecycle Helper**. It refreshes indexes, appends a log entry only when given a message, refreshes bounded hot cache, and runs lint without mutating `.raw/` or reserving DragonScale addresses.
_Avoid_: auto-commit, implicit hook, worker-owned closeout

**Curated Example Vault**:
A small tracked vault under `examples/` that demonstrates canonical product shape and supports smoke tests without becoming a runtime dependency.
_Avoid_: reference checkout, product-root wiki dependency

**Wiki Init**:
The user-facing `/wiki init` command that performs **Vault-Local Scaffold** for a named vault.
_Avoid_: /wiki scaffold

**First-Version Command Set**:
The bounded command surface for the first version: `/wiki`, `/wiki init`, `/wiki research`, `/wiki query`, `/wiki ingest`, `/wiki lint`, and `/wiki canvas`.
_Avoid_: inventory, dataset, audit, output, assess, ingest-collection, thesis as first-version commands

**Durable Follow-up**:
A future-facing question, gap, source candidate, or next action captured inside research reports rather than promoted to a first-version inventory system.
_Avoid_: inventory record, dataset manifest

**Structural Provenance Lint**:
The first-version lint workflow that validates vault structure, frontmatter, links, raw manifests, provenance links, index freshness, hot cache bounds, orphan pages, and research-output linkage without performing fresh external fact-checking.
_Avoid_: audit, truth-seeking audit

**Codex Plugin Primary**:
The implementation shape where the product ships only for Codex as a plugin with skills, references, scripts, and plugin metadata.
_Avoid_: Claude-first packaging, multi-runtime mirror, editor-specific compatibility bundle

**Portable Protocol Fallback**:
The secondary `AGENTS.md` protocol that lets another capable agent follow the wiki workflow without installing the Codex plugin.
_Avoid_: primary implementation

**Node Utility Scripts**:
Deterministic Node.js scripts used by the Codex plugin for registry resolution, scaffold, lint, index maintenance, canvas maintenance, and other structured file operations.
_Avoid_: PowerShell scripts, prompt-only file operations

**Zero-Dependency Scripts**:
Node utility scripts that rely only on the Node.js standard library in the first version.
_Avoid_: npm package dependency

**Fixture Structural Tests**:
Node-based tests that validate deterministic behavior against golden and broken vault fixtures, focusing on scaffold, lint, index, registry, and canvas correctness.
_Avoid_: mock agent tests, web research content tests

**Raw Provenance Frontmatter**:
The detailed YAML metadata used on `.raw/` files, including URL/path, source type, ingestion time, credibility, research session, retriever, and extracted claims.
_Avoid_: compiled page schema

**Compiled Wiki Layer**:
The human-readable `wiki/` layer where Codex writes synthesized pages such as sources, entities, concepts, comparisons, questions, theses, reports, domains, and meta pages.
_Avoid_: raw layer, output layer

**Research Report**:
A compiled `wiki/reports/` page that preserves the actionable synthesis or playbook produced by a research run.
_Avoid_: output artifact

**Research Thesis**:
A compiled `wiki/theses/` page that tracks a claim, evidence for and against it, caveats, verdict, and confidence.
_Avoid_: topic article

**Thesis Output Mode**:
An optional `/wiki research` output that writes a linked `wiki/theses/` page from the same research operation without creating a public `/wiki thesis` command.
_Avoid_: separate thesis command

**Research Quality Sections**:
The required report sections for richer research output: claim table, evidence for, evidence against, caveats, confidence, rejected sources, and durable follow-ups.
_Avoid_: summary-only report

**Wiki Command**:
The canonical user-facing command language rooted at `/wiki`, with subcommands such as `/wiki init`, `/wiki research`, `/wiki query`, `/wiki ingest`, and `/wiki lint`.
_Avoid_: @obsidian-wiki, @wiki when referring to the product-facing command name

**Write-Through Research**:
The default behavior where `/wiki research` writes sources, compiled pages, indexes, logs, and hot cache updates into the target named vault rather than returning only a chat summary.
_Avoid_: dry run, chat-only research

**Save Offer Query**:
The default `/wiki query` behavior where Codex answers in chat and proactively asks whether to file durable, high-value answers into `wiki/questions/`.
_Avoid_: automatic query write-back, --save, --no-save

**Query Depth**:
The internal `/wiki query` read strategy: quick reads hot cache and index, standard reads relevant compiled pages, and deep traverses cross-references and suggests research when evidence is insufficient.
_Avoid_: save mode, separate query command

**Research Plan Mode**:
An explicit `/wiki research --plan` mode that decomposes a research request into lanes, paths, and source targets for confirmation before any write-through execution.
_Avoid_: default planning

**Topic Hub Structure**:
The llm-wiki layout that stores multiple isolated wikis under a shared hub registry such as `topics/<name>/`.
_Avoid_: vault structure

**Research Pipeline**:
The Codex-driven workflow for searching, ingesting, scoring, compiling, and filing sourced knowledge into the wiki.
_Avoid_: autoresearch when referring to the broader Codex workflow

**Research Orchestration Substrate**:
The deterministic local-source helper layer that plans research lanes, ingests provided source files, compiles source pages, writes a research report, and leaves live source gathering to Codex agents.
_Avoid_: live web crawler, fake autonomous research

**Multi-Agent Research**:
A research workflow where Codex launches independent specialist lanes for different search angles or sub-questions, then compiles their findings into the vault.
_Avoid_: single-agent web search, simple search

**Research Lane**:
A specialist agent role inside **Multi-Agent Research**, such as academic, technical, applied, trends, contrarian, historical, adjacent, or data.
_Avoid_: worker when referring to research-specialist roles

**Lane Packet**:
The structured JSON returned by a research lane to the parent operation, containing lane name, query angle, source candidates, accepted sources, rejected sources with reasons, claims, evidence for, evidence against, caveats, confidence, status, and follow-ups.
_Avoid_: direct vault write, worker patch

**Parent Merge**:
The parent-owned step that validates lane packets, ingests accepted sources, files the merged report, updates shared vault state, and runs lint.
_Avoid_: child write-through, decentralized merge

**Boundary-First Topic Selection**:
The no-topic research behavior where DragonScale boundary candidates are offered for user selection before any write-through research begins.
_Avoid_: automatic agenda execution

**Named Wiki Target**:
A user-facing research target such as `--wiki nutrition` that selects which wiki or vault scope receives research outputs.
_Avoid_: folder name when the target may be an alias or registry entry

**Named Vault**:
An Obsidian vault addressable by a stable alias such as `nutrition` and containing its own `.raw/`, `wiki/`, hot cache, templates, and attachments.
_Avoid_: topic, domain, namespace

**Vault Registry**:
The Codex-readable JSON config that maps named vault aliases to absolute vault paths and records the default vault.
_Avoid_: hub registry, workspace config

**Implementation Trunk**:
The codebase and directory structure that new work treats as the primary shape to preserve and extend.
_Avoid_: source of truth, base repo

**Research Capability Donor**:
A source project whose workflows are selectively adapted into the implementation trunk without taking over its structure.
_Avoid_: backend, dependency, upstream

## Folder Parity Decisions

The folder sweep resolved how `claude-obsidian` root folders map into the Codex-native product.

- Keep product-root runtime surfaces small: `.codex-plugin/`, `skills/`, `scripts/`, `tests/`, `docs/`, `README.md`, `AGENTS.md`, and `CONTEXT.md`.
- Generate vault-local assets through **Wiki Init**: `.raw/`, `.obsidian/`, `_templates/`, `_attachments/`, `wiki/`, and vault-local agent instructions.
- Absorb reference command, agent, bin, and hook behavior into Codex skills, deterministic Node scripts, docs, and explicit closeout rules instead of copying those folders.
- Treat root `wiki/` from the reference project as a demo vault, not a product-root dependency. Use curated examples under `examples/` instead of depending on ignored reference checkouts.
- Keep `.raw/` in first-version init because it is the **Raw Source Layer** and provenance manifest home.
- Do not create `.vault-meta/` in first-version init; V2 should create it by default as part of **DragonScale Default**.
- Do not port `.claude-plugin/`, `.windsurf/`, generated prompt mirrors, or multi-runtime packaging generators; they are compatibility packaging/editor surfaces, while this product is **Codex Plugin Primary**.
- Do not copy community Obsidian plugin bundles, Obsidian workspace state, release/session notes, or media demo assets into the first-version product root.
- First-version helper references now exist for Obsidian Markdown, Obsidian Bases, frontmatter, CSS snippets, and optional defuddle-style ingest cleanup.
- Init-generated templates and starter assets are protected by golden snapshot tests under `tests/fixtures/init-vault-snapshots/`.

## Relationships

- A **Codex-native Obsidian Wiki Companion** combines **Vault UX** with a **Research Pipeline**.
- **Vault UX** is optimized for human browsing and Obsidian graph/canvas use.
- **Vault Structure** is the default on-disk structure for the product.
- **Raw Source Layer** uses `.raw/` inside each **Named Vault**.
- **URL Ingest**, **Readable Extraction**, and **Image Source Record** are concrete source-ingest paths inside the **Raw Source Layer**.
- **Source Delta Manifest** prevents duplicate source pages and preserves DragonScale address stability across repeated ingest.
- **Source Provenance** is required on files written to the **Raw Source Layer**.
- Query answer pages use **Compiled Citations** for reader-facing references and **Provenance Links** for auditability.
- **Compiled Frontmatter** stays concise; **Raw Provenance Frontmatter** carries detailed retrieval and credibility metadata.
- **Hot Cache** is part of the operation prelude for **Wiki Command** workflows.
- **Hot Cache** must be refreshed after research, ingest, saved query answers, scaffold changes, and other meaningful wiki writes.
- **File Canvas** is the first-version canvas capability.
- **Media Canvas Node** extends **File Canvas** without requiring live Obsidian automation.
- **Optional Obsidian Integration** stays outside **Vault-Local Scaffold** and required install.
- **Operation Lifecycle Helper** replaces useful hook discipline with explicit Codex-local commands.
- **Operation Preflight** is read-only; **Operation Closeout** is explicit and parent-owned after writes.
- **Curated Example Vault** preserves onboarding value after reference checkout removal.
- **Vault-Local Scaffold** is the first-version setup scope.
- **First-run Helper** reduces setup friction without becoming a packaging layer.
- **Wiki Init** is the command name for **Vault-Local Scaffold**.
- **First-Version Command Set** is closed unless a later decision explicitly reopens scope.
- First-version workflows capture **Durable Follow-ups** in reports instead of implementing inventory or dataset commands.
- **Structural Provenance Lint** is the first-version quality gate; full audit is deferred.
- **DragonScale Default** is the V2 memory-layer posture, not a manual optional add-on.
- **Semantic Tiling Provider** is local-only in the baseline helper; missing provider or model states skip explicitly.
- **Semantic Tiling Cache** is consumed by **Structural Provenance Lint** to surface review and error pairs.
- **Semantic Tiling Report** is optional vault-local maintenance output under `wiki/meta/`.
- **Boundary Score Reason** explains **Boundary-First Topic Selection** without mutating the vault.
- **Codex Plugin Primary** is the implementation shape.
- **Portable Protocol Fallback** is secondary.
- **Node Utility Scripts** provide deterministic filesystem and structured-data operations for the first version.
- First-version **Node Utility Scripts** are **Zero-Dependency Scripts**.
- **Fixture Structural Tests** are the first-version test strategy.
- **Compiled Wiki Layer** uses claude-obsidian's human-readable categories plus `wiki/theses/` and `wiki/reports/`.
- Cross-references between compiled pages should use **Dual Link** format.
- **Research Report** and **Research Thesis** are first-class pages in the **Compiled Wiki Layer**.
- **Thesis Output Mode** belongs to **Write-Through Research** and must not become a separate public command.
- **Research Quality Sections** keep research outputs auditable beyond a summary paragraph.
- **Wiki Command** is the canonical user-facing entry point, even if a Codex runtime must implement it through a skill/router rather than a native slash-command registry.
- **Write-Through Research** is the default for `/wiki research`; preview behavior requires explicit `--dry-run` or `--plan`.
- **Save Offer Query** is the default for `/wiki query`; query answers are not written automatically.
- **Query Depth** changes how much wiki context is read, not whether answers are saved.
- **Research Plan Mode** is opt-in. Ordinary `/wiki research` does not stop for plan confirmation.
- **Topic Hub Structure** is not the default structure for this product.
- The **Research Pipeline** is optimized for Codex execution, provenance, and durable wiki updates.
- The **Research Orchestration Substrate** makes local-source research write-through deterministic and testable.
- **Multi-Agent Research** is a required first-version capability of the **Research Pipeline**.
- Default **Multi-Agent Research** uses five **Research Lanes**: academic, technical, applied, trends, and contrarian.
- Deep **Multi-Agent Research** adds historical, adjacent, and data **Research Lanes** for a total of eight.
- A **Research Lane** returns a **Lane Packet** instead of writing shared vault files.
- **Parent Merge** owns accepted-source ingest, report filing, DragonScale address sync, index/log/hot refresh, and lint.
- **Boundary-First Topic Selection** offers no-topic DragonScale suggestions without auto-writing.
- `--retardmax` is not part of the first-version command language.
- **Named Wiki Target** selects a **Named Vault**.
- A **Named Vault** preserves the full **Vault Structure** instead of becoming a subfolder inside another vault.
- The **Vault Registry** lives at `~/.config/llm-wiki-codex/vaults.json`.
- `claude-obsidian` is the **Implementation Trunk**.
- `llm-wiki` is a **Research Capability Donor** for the **Research Pipeline**.
- Folder parity preserves the **Implementation Trunk** at the behavior and vault-shape level, not by copying every reference root folder.
- `.raw/` and `.obsidian/` are first-version **Vault-Local Scaffold** outputs, while `.vault-meta/` becomes a default V2 scaffold output under **DragonScale Default**.
- The **First-run Helper** composes **Vault Registry**, **Wiki Init**, **DragonScale Default**, **Structural Provenance Lint**, and index refresh into one Codex-only setup path.
- The **Research Orchestration Substrate** supports **Multi-Agent Research** without replacing live Codex agent judgment for source discovery.
- `.claude-plugin/`, `.windsurf/`, generated prompt mirrors, and multi-runtime packaging generators are rejected product surfaces because **Codex Plugin Primary** is the packaging contract.
- REST, MCP, CLI, and GUI Obsidian integrations are **Optional Obsidian Integration** references, not product-runtime requirements.
- The **Operation Lifecycle Helper** must not mutate `.raw/`, reserve DragonScale addresses, stage git changes, commit, or install hooks.

## Example dialogue

> **Dev:** "Are we building a direct claude-obsidian port?"
> **Domain expert:** "No. We are building a **Codex-native Obsidian Wiki Companion** that keeps the **Vault UX** but uses a stronger **Research Pipeline** from llm-wiki."
>
> **Dev:** "Should the Codex plugin follow llm-wiki's topic hub structure?"
> **Domain expert:** "No. `claude-obsidian` is the **Implementation Trunk** because its vault structure is the preferred product shape."
>
> **Dev:** "Can research create `topics/<name>/` hubs by default?"
> **Domain expert:** "No. Research should fit into the existing **Vault Structure** unless the user explicitly asks for a separate topic workspace."
>
> **Dev:** "What does `--wiki nutrition` target?"
> **Domain expert:** "It targets the `nutrition` **Named Vault**, not a domain folder inside the current vault."
>
> **Dev:** "Where do aliases like `nutrition` come from?"
> **Domain expert:** "Codex reads the **Vault Registry** at `~/.config/llm-wiki-codex/vaults.json`."
>
> **Dev:** "Should research write sources into `raw/` like llm-wiki?"
> **Domain expert:** "No. Research writes immutable sources into the vault's **Raw Source Layer** at `.raw/`, with strong **Source Provenance**."
>
> **Dev:** "Where do research playbooks and verdicts go?"
> **Domain expert:** "They belong in the **Compiled Wiki Layer** as **Research Reports** and **Research Theses**."
>
> **Dev:** "Should the command be `@obsidian-wiki`?"
> **Domain expert:** "No. The canonical **Wiki Command** is `/wiki` because this product owns the wiki namespace after the reference projects are removed."
>
> **Dev:** "Does `/wiki research` just answer in chat?"
> **Domain expert:** "No. `/wiki research` performs **Write-Through Research** into the target **Named Vault** by default."
>
> **Dev:** "Does `/wiki query` write every answer back?"
> **Domain expert:** "No. `/wiki query` uses **Save Offer Query**: answer first, then ask whether durable answers should be filed."
>
> **Dev:** "Should saved answers link directly to `.raw/` sources?"
> **Domain expert:** "Saved answers should read through **Compiled Citations** while retaining **Provenance Links** for audit."
>
> **Dev:** "Should links be Obsidian-only?"
> **Domain expert:** "No. Compiled-page cross-references should use **Dual Link** format."
>
> **Dev:** "Should every wiki page carry full research-session metadata?"
> **Domain expert:** "No. Use concise **Compiled Frontmatter** on wiki pages and detailed **Raw Provenance Frontmatter** on `.raw/` files."
>
> **Dev:** "Should Codex keep using `wiki/hot.md`?"
> **Domain expert:** "Yes. **Hot Cache** is a required prelude and must stay bounded rather than becoming a log."
>
> **Dev:** "Does canvas require Obsidian API integration?"
> **Domain expert:** "No. First-version canvas support is **File Canvas**: write and maintain `.canvas` files only."
>
> **Dev:** "Is DragonScale optional in V2?"
> **Domain expert:** "No. Use **DragonScale Default**: enable the memory layer by default, while dependency-heavy checks such as semantic tiling skip explicitly when local prerequisites are missing."
>
> **Dev:** "Should scaffold install Obsidian plugins?"
> **Domain expert:** "No. First-version setup is **Vault-Local Scaffold** only."
>
> **Dev:** "What is the setup command called?"
> **Domain expert:** "Use **Wiki Init**: `/wiki init`, not `/wiki scaffold`."
>
> **Dev:** "What commands ship first?"
> **Domain expert:** "Use the **First-Version Command Set** only: status, init, research, query, ingest, lint, and canvas."
>
> **Dev:** "Should the first version include inventory and dataset commands?"
> **Domain expert:** "No. Capture **Durable Follow-ups** inside reports and leave inventory/dataset as future work."
>
> **Dev:** "Does lint re-check facts on the web?"
> **Domain expert:** "No. First-version lint is **Structural Provenance Lint**, not a full audit."
>
> **Dev:** "Should this ship as Claude-first with generated Codex mirrors?"
> **Domain expert:** "No. It is **Codex Plugin Primary** with a **Portable Protocol Fallback**. Do not plan multi-runtime packaging for V2."
>
> **Dev:** "Should deterministic helpers be written in PowerShell?"
> **Domain expert:** "No. Use **Node Utility Scripts** for cross-platform structured file operations."
>
> **Dev:** "Should scripts depend on npm packages?"
> **Domain expert:** "No. First-version helpers are **Zero-Dependency Scripts**."
>
> **Dev:** "Should tests mock research agents?"
> **Domain expert:** "No. Use **Fixture Structural Tests** for deterministic scaffold, lint, index, registry, and canvas behavior."
>
> **Dev:** "How many agents does research run?"
> **Domain expert:** "Default research runs five **Research Lanes**; `--deep` runs eight. Do not ship `--retardmax` in the first version."
>
> **Dev:** "Should ordinary research ask for confirmation after planning?"
> **Domain expert:** "No. Only **Research Plan Mode** stops for confirmation."

## Flagged ambiguities

- "Codex version" was resolved to mean **Codex-native Obsidian Wiki Companion**, not a direct `claude-obsidian` port or a cosmetic wrapper around `llm-wiki`.
- "source of truth" was resolved to **Implementation Trunk**. For this project, `claude-obsidian` is the **Implementation Trunk**, while `llm-wiki` is a **Research Capability Donor**.
- "structure" was resolved to **Vault Structure** by default. Do not introduce **Topic Hub Structure** as the default layout.
- "`--wiki nutrition`" was resolved to mean selecting the `nutrition` **Named Vault**.
- "registry" was resolved to **Vault Registry** at `~/.config/llm-wiki-codex/vaults.json`, not llm-wiki's hub registry.
- "source layer" was resolved to **Raw Source Layer** at `.raw/`, using llm-wiki-style **Source Provenance**.
- "compiled research outputs" were resolved to **Research Report** pages in `wiki/reports/` and **Research Thesis** pages in `wiki/theses/`.
- "entry point" was resolved to **Wiki Command** `/wiki`, not `@obsidian-wiki`.
- "research side effect" was resolved to **Write-Through Research** by default, with explicit dry-run or plan modes for previews.
- "research parallelism" was resolved to five default **Research Lanes**, eight with `--deep`, and no first-version `--retardmax`.
- "research planning" was resolved to opt-in **Research Plan Mode** via `--plan`; default research executes without plan confirmation.
- "query write-back" was resolved to **Save Offer Query**. Do not add `--save` or `--no-save` flags unless a later decision reopens command complexity.
- "saved-answer citation" was resolved to **Compiled Citations** plus **Provenance Links**.
- "link format" was resolved to **Dual Link** for compiled-page cross-references while preserving claude-obsidian filename style.
- "frontmatter schema" was resolved to concise **Compiled Frontmatter** for `wiki/` and detailed **Raw Provenance Frontmatter** for `.raw/`.
- "`hot.md`" was resolved to **Hot Cache**, read at wiki-operation start and refreshed after meaningful writes.
- "canvas" was resolved to **File Canvas** for the first version, with no Obsidian REST API, MCP, or GUI dependency.
- "DragonScale" was resolved to **DragonScale Default** for V2: default-on vault-local memory state and checks, with dependency-aware skips for semantic tiling.
- "setup" was resolved to **Wiki Init** as the command name and **Vault-Local Scaffold** as the behavior.
- "first-version commands" were resolved to **First-Version Command Set**; inventory, dataset, audit, output, assess, ingest-collection, and thesis are out of scope.
- "inventory and dataset" were resolved out of first-version scope; use **Durable Follow-ups** in reports instead.
- "lint and audit" were resolved to first-version **Structural Provenance Lint** only; full truth-seeking audit is future work.
- "implementation packaging" was resolved to **Codex Plugin Primary** plus **Portable Protocol Fallback**, with multi-runtime packaging explicitly rejected rather than deferred.
- "script language" was resolved to **Node Utility Scripts** for deterministic helpers.
- "script dependencies" were resolved to **Zero-Dependency Scripts** for the first version.
- "testing" was resolved to **Fixture Structural Tests** rather than web research content tests or mock agent tests.
- "folder parity" was resolved to behavior mapping, not one-to-one directory copying. Product-root folders stay Codex-native; vault folders are created by **Wiki Init**; DragonScale is default-on for V2, while multi-runtime compatibility folders are rejected.

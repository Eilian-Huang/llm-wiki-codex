#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { ensureCompiledPageAddress, readBoundary } = require("./lib/dragonscale");
const { parseFrontmatter, stringifyFrontmatter } = require("./lib/frontmatter");
const { pathExists, readText, writeText } = require("./lib/fs");
const { slugify } = require("./lib/slug");
const { ingestAnySource, ingestSource } = require("./wiki-ingest");
const { generateIndexes } = require("./wiki-index");
const { lintVault } = require("./wiki-lint");

const DEFAULT_LANES = ["academic", "technical", "applied", "trends", "contrarian"];
const DEEP_LANES = ["historical", "adjacent", "data"];
const LANE_STATUSES = new Set(["complete", "partial", "blocked", "skipped"]);

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json" || arg === "--deep" || arg === "--thesis") {
      args[arg.slice(2)] = true;
      continue;
    }
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`Missing value for --${key}.`);
      }
      if (key === "source") {
        if (!Array.isArray(args.source)) args.source = [];
        args.source.push(value);
      } else if (key === "packet") {
        if (!Array.isArray(args.packet)) args.packet = [];
        args.packet.push(value);
      } else {
        args[key] = value;
      }
      i += 1;
      continue;
    }
    args._.push(arg);
  }
  return args;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function ensureTrailingNewline(text) {
  return text.endsWith("\n") ? text : `${text}\n`;
}

function toPosix(value) {
  return value.replace(/\\/g, "/");
}

function unique(items) {
  return [...new Set(items.filter(Boolean))].sort();
}

function readJsonFile(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function appendLogEntry(vault, kind, pageSlug, title, pageRelative) {
  const file = path.join(vault, "wiki", "log.md");
  const line = `## [${today()}] ${kind} | ${title}\n- Page: [[${pageSlug}|${title}]] (${toPosix(pageRelative)})\n`;
  const next = pathExists(file) ? `${readText(file).replace(/\s*$/, "\n\n")}${line}` : stringifyFrontmatter(
    { type: "meta", title: "Log", created: today(), updated: today(), tags: [], status: "active" },
    `# Log\n\n${line}`
  );
  writeText(file, ensureTrailingNewline(next));
}

function appendHotEntry(vault, summaryLine) {
  const file = path.join(vault, "wiki", "hot.md");
  const prefix = pathExists(file)
    ? readText(file).replace(/\s*$/, "\n")
    : stringifyFrontmatter(
        { type: "meta", title: "Hot Cache", created: today(), updated: today(), tags: [], status: "active" },
        "# Recent Context\n\n## Last Updated\n\n## Key Recent Facts\n\n## Recent Changes\n\n## Active Threads\n\n"
      ).replace(/\s*$/, "\n");
  writeText(file, `${prefix}- ${today()} ${summaryLine}\n`);
}

function readPageReference(vault, relativePath) {
  const file = path.join(vault, relativePath);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    throw new Error(`Referenced page does not exist: ${relativePath}`);
  }
  const parsed = parseFrontmatter(readText(file));
  return {
    file,
    relative: toPosix(relativePath),
    slug: path.basename(relativePath, ".md"),
    title: parsed.data.title || path.basename(relativePath, ".md"),
    raw: parsed.data.provenance && Array.isArray(parsed.data.provenance.raw) ? parsed.data.provenance.raw : []
  };
}

function listCompiledPages(vault, dirName) {
  const dir = path.join(vault, "wiki", dirName);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md") && name !== "_index.md")
    .sort()
    .map((name) => readPageReference(vault, `wiki/${dirName}/${name}`));
}

function linkLine(fromFile, page) {
  return `- [[${page.slug}|${page.title}]] ([${page.slug}](${toPosix(path.relative(path.dirname(fromFile), page.file))}))`;
}

function sectionOrPlaceholder(label, prefix, lines) {
  if (lines.length) return [label, `- Directory: ${prefix}`, ...lines, ""];
  return [label, `- No linked pages yet under ${prefix}.`, ""];
}

function laneNames(deep) {
  return deep ? [...DEFAULT_LANES, ...DEEP_LANES] : [...DEFAULT_LANES];
}

function parsePositiveInteger(value, flagName, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number.parseInt(String(value), 10);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`${flagName} must be a positive integer.`);
  }
  return parsed;
}

function laneObjective(name, topic) {
  switch (name) {
    case "academic":
      return `Find formal or research-grade claims about ${topic}.`;
    case "technical":
      return `Capture implementation details, mechanisms, or architecture around ${topic}.`;
    case "applied":
      return `Track practical usage patterns, operating guidance, and field constraints for ${topic}.`;
    case "trends":
      return `Note current movement, momentum, or changing viewpoints affecting ${topic}.`;
    case "contrarian":
      return `Look for disagreements, failure modes, or anti-consensus takes on ${topic}.`;
    case "historical":
      return `Trace how ${topic} changed over time and what earlier baselines still matter.`;
    case "adjacent":
      return `Probe nearby concepts that could expand or challenge the current framing of ${topic}.`;
    case "data":
      return `Look for measurable evidence, datasets, or quantified signals related to ${topic}.`;
    default:
      return `Research ${topic} from the ${name} lane.`;
  }
}

function buildLanePlan(topic, deep, totalSources) {
  const names = laneNames(deep);
  const base = Math.floor(totalSources / names.length);
  const remainder = totalSources % names.length;
  return names.map((name, index) => ({
    name,
    objective: laneObjective(name, topic),
    sourceBudget: base + (index < remainder ? 1 : 0)
  }));
}

function buildBoundaryContext(vault) {
  const boundary = readBoundary(vault, 3);
  if (boundary.skipped) {
    return {
      status: "skipped",
      reason: boundary.reason,
      suggestions: []
    };
  }
  return {
    status: "available",
    suggestions: boundary.items.map((item) => ({
      title: item.title,
      file: item.file,
      score: item.score,
      updated: item.updated,
      suggestion: `Use ${item.title} as a boundary probe because it sits on a high-outbound edge.`
    }))
  };
}

function planResearch(vault, { topic, deep, sources }) {
  const root = path.resolve(vault);
  if (!topic) return planTopicSelection(root);
  const totalSources = parsePositiveInteger(sources, "--sources", laneNames(Boolean(deep)).length);
  return {
    mode: "plan",
    vault: root,
    topic,
    deep: Boolean(deep),
    sourceBudget: {
      total: totalSources
    },
    lanes: buildLanePlan(topic, Boolean(deep), totalSources),
    dragonscale: {
      boundary: buildBoundaryContext(root)
    },
    notes: [
      "Deterministic planning can only shape local-source execution and vault-local follow-through.",
      "Live web discovery and source gathering remain an agentic layer responsibility."
    ]
  };
}

function planTopicSelection(vault) {
  const root = path.resolve(vault);
  const boundary = buildBoundaryContext(root);
  if (boundary.status === "available" && boundary.suggestions.length > 0) {
    return {
      mode: "topic-selection",
      vault: root,
      requiresSelection: true,
      topic: null,
      dragonscale: { boundary },
      notes: [
        "No topic was supplied.",
        "Select one boundary candidate or rerun research with an explicit topic before write-through execution."
      ]
    };
  }
  return {
    mode: "topic-required",
    vault: root,
    requiresTopic: true,
    topic: null,
    dragonscale: { boundary },
    notes: ["No topic was supplied and no DragonScale boundary candidates are available."]
  };
}

function normalizeSourceList(source) {
  if (Array.isArray(source)) return source.filter(Boolean);
  return source ? [source] : [];
}

function lintRelevantFindings(result) {
  return result.findings.filter(
    (finding) => !(finding.code === "empty-section" && finding.file === "wiki/index.md")
  );
}

function asArray(value, field) {
  if (!Array.isArray(value)) throw new Error(`lane packet ${field} must be an array.`);
  return value;
}

function requiredString(value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`lane packet ${field} must be a non-empty string.`);
  }
  return value.trim();
}

function normalizeCandidate(item, index) {
  if (typeof item === "string") return { source: item };
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new Error(`lane packet source_candidates[${index}] must be an object or string.`);
  }
  const source = item.source || item.url || item.path || item.title;
  if (typeof source !== "string" || source.trim() === "") {
    throw new Error(`lane packet source_candidates[${index}] must include source, url, path, or title.`);
  }
  return {
    ...(item.title ? { title: String(item.title) } : {}),
    source: String(source),
    ...(item.reason ? { reason: String(item.reason) } : {})
  };
}

function normalizeRejectedSource(item, index) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new Error(`lane packet rejected_sources[${index}] must be an object.`);
  }
  return {
    source: requiredString(item.source || item.url || item.path || item.title, `rejected_sources[${index}].source`),
    reason: requiredString(item.reason, `rejected_sources[${index}].reason`)
  };
}

function normalizeClaim(item, index) {
  if (typeof item === "string") return { claim: item };
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new Error(`lane packet claims[${index}] must be an object or string.`);
  }
  return {
    claim: requiredString(item.claim || item.text, `claims[${index}].claim`),
    ...(item.source ? { source: String(item.source) } : {})
  };
}

function normalizeOptionalStringArray(value, field) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error(`lane packet ${field} must be an array when provided.`);
  return value.map((item, index) => requiredString(item, `${field}[${index}]`));
}

function normalizeLanePacket(data, packetFile = null) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("lane packet must be a JSON object.");
  }
  const status = requiredString(data.status, "status");
  if (!LANE_STATUSES.has(status)) {
    throw new Error(`lane packet status must be one of: ${[...LANE_STATUSES].join(", ")}.`);
  }
  if (typeof data.confidence !== "string" && typeof data.confidence !== "number") {
    throw new Error("lane packet confidence must be a string or number.");
  }
  return {
    lane: requiredString(data.lane || data.name, "lane"),
    query: requiredString(data.query || data.search_angle, "query"),
    source_candidates: asArray(data.source_candidates, "source_candidates").map(normalizeCandidate),
    accepted_sources: asArray(data.accepted_sources, "accepted_sources").map((item, index) =>
      requiredString(item, `accepted_sources[${index}]`)
    ),
    rejected_sources: asArray(data.rejected_sources, "rejected_sources").map(normalizeRejectedSource),
    claims: asArray(data.claims, "claims").map(normalizeClaim),
    evidence_for: normalizeOptionalStringArray(data.evidence_for, "evidence_for"),
    evidence_against: normalizeOptionalStringArray(data.evidence_against, "evidence_against"),
    caveats: normalizeOptionalStringArray(data.caveats, "caveats"),
    confidence: data.confidence,
    status,
    followups: Array.isArray(data.followups)
      ? data.followups.map((item, index) => requiredString(item, `followups[${index}]`))
      : [],
    ...(packetFile ? { packet_file: path.resolve(packetFile) } : {})
  };
}

function validateLanePacketFile(packetFile) {
  if (!packetFile) throw new Error("validate-lane-packet requires --packet <file>.");
  const file = path.resolve(packetFile);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    throw new Error(`lane packet does not exist: ${file}`);
  }
  return normalizeLanePacket(readJsonFile(file), file);
}

function validateLanePacketCommand({ packet }) {
  const packetFiles = normalizeSourceList(packet);
  if (packetFiles.length !== 1) throw new Error("validate-lane-packet requires exactly one --packet <file>.");
  return {
    mode: "validate-lane-packet",
    valid: true,
    packet: validateLanePacketFile(packetFiles[0])
  };
}

function defaultRunLocalSummary(topic, sourceCount, deep) {
  const depth = deep ? "deep-lane" : "default-lane";
  return `Deterministic local ${depth} research baseline for ${topic}, compiled from ${sourceCount} local source${sourceCount === 1 ? "" : "s"}.`;
}

function tableCell(value) {
  return String(value || "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();
}

function claimTableRows(packets, fallbackSummary, fallbackSource = "local sources") {
  const rows = ["| Lane | Claim | Source | Confidence |", "|---|---|---|---|"];
  const claims = packets.flatMap((packet) =>
    packet.claims.map((item) => ({
      lane: packet.lane,
      claim: item.claim,
      source: item.source || fallbackSource,
      confidence: packet.confidence
    }))
  );
  if (claims.length === 0) {
    rows.push(`| local | ${tableCell(fallbackSummary)} | ${tableCell(fallbackSource)} | medium |`);
    return rows;
  }
  for (const item of claims) {
    rows.push(`| ${tableCell(item.lane)} | ${tableCell(item.claim)} | ${tableCell(item.source)} | ${tableCell(item.confidence)} |`);
  }
  return rows;
}

function evidenceForLines(packets, sourcePages, fallbackSummary) {
  const lines = packets.flatMap((packet) => packet.evidence_for.map((item) => `- ${packet.lane}: ${item}`));
  if (lines.length) return lines;
  if (packets.some((packet) => packet.claims.length > 0)) {
    return packets.flatMap((packet) => packet.claims.map((item) => `- ${packet.lane}: ${item.claim}`));
  }
  return [`- ${fallbackSummary}`, `- Compiled from ${sourcePages.length} accepted source page${sourcePages.length === 1 ? "" : "s"}.`];
}

function evidenceAgainstLines(packets) {
  const explicit = packets.flatMap((packet) => packet.evidence_against.map((item) => `- ${packet.lane}: ${item}`));
  if (explicit.length) return explicit;
  const rejected = packets.flatMap((packet) =>
    packet.rejected_sources.map((item) => `- ${packet.lane}: rejected ${item.source} because ${item.reason}`)
  );
  if (rejected.length) return rejected;
  return ["- No counter-evidence was supplied to the deterministic helper."];
}

function caveatLines(packets) {
  const explicit = packets.flatMap((packet) => packet.caveats.map((item) => `- ${packet.lane}: ${item}`));
  const blocked = packets
    .filter((packet) => packet.status === "blocked" || packet.status === "skipped")
    .map((packet) => `- ${packet.lane}: lane status is ${packet.status}; preserve as a confidence caveat.`);
  const lines = [...explicit, ...blocked];
  return lines.length ? lines : ["- Deterministic helper quality is limited to the supplied sources and lane packets."];
}

function confidenceLines(packets, sourcePages) {
  if (packets.length === 0) {
    return [`- medium: based on ${sourcePages.length} supplied source page${sourcePages.length === 1 ? "" : "s"}.`];
  }
  return packets.map((packet) => `- ${packet.lane}: ${packet.confidence} (${packet.status})`);
}

function qualitySections({ packets = [], sourcePages, summary }) {
  return [
    "## Claim Table",
    ...claimTableRows(packets, summary, sourcePages.map((page) => page.relative).join(", ") || "local sources"),
    "",
    "## Evidence For",
    ...evidenceForLines(packets, sourcePages, summary),
    "",
    "## Evidence Against",
    ...evidenceAgainstLines(packets),
    "",
    "## Caveats",
    ...caveatLines(packets),
    "",
    "## Confidence",
    ...confidenceLines(packets, sourcePages),
    ""
  ];
}

function thesisSlug(topic) {
  return `thesis-${slugify(topic)}`;
}

function thesisRelativePath(topic) {
  return `wiki/theses/${thesisSlug(topic)}.md`;
}

function thesisLinkLine(topic) {
  const slug = thesisSlug(topic);
  return `- [[${slug}|Research Thesis: ${topic}]] ([${slug}](../theses/${slug}.md))`;
}

function reportLinkFromThesis(topic) {
  const slug = `research-${slugify(topic)}`;
  return `- [[${slug}|Research Report: ${topic}]] ([${slug}](../reports/${slug}.md))`;
}

function writeResearchThesis(vault, { topic, summary, sourcePages, rawLinks, packets = [] }) {
  const root = path.resolve(vault);
  const pageRelative = thesisRelativePath(topic);
  const pageFile = path.join(root, pageRelative);
  const address = ensureCompiledPageAddress(root, pageRelative);
  const body = [
    `# Research Thesis: ${topic}`,
    "",
    summary,
    "",
    "## Thesis",
    summary,
    "",
    "## Verdict",
    "- developing: preserve this thesis as a sourced working claim, not a final audit verdict.",
    "",
    ...qualitySections({ packets, sourcePages, summary }),
    "## Source Report",
    reportLinkFromThesis(topic),
    "",
    ...sectionOrPlaceholder("## Sources", "wiki/sources/", sourcePages.map((page) => linkLine(pageFile, page))),
    "## Provenance",
    ...rawLinks.map((item) => `- ${item}`),
    ""
  ].join("\n");
  const frontmatter = {
    type: "thesis",
    title: `Research Thesis: ${topic}`,
    created: today(),
    updated: today(),
    tags: [],
    summary,
    confidence: packets.length ? "mixed" : "medium",
    provenance: { raw: rawLinks }
  };
  if (address) frontmatter.address = address;
  writeText(pageFile, stringifyFrontmatter(frontmatter, body));
  return { pageFile, pageRelative, slug: thesisSlug(topic), rawLinks };
}

function fileResearchReport(vault, { topic, summary, source, sources, lanes, thesis }) {
  const root = path.resolve(vault);
  const sourcePaths = unique([...normalizeSourceList(sources), ...normalizeSourceList(source)]);
  if (!topic || !summary || sourcePaths.length === 0) {
    throw new Error("file-report requires --topic, --summary, and at least one --source.");
  }

  const sourcePages = sourcePaths.map((item) => readPageReference(root, item));
  const concepts = listCompiledPages(root, "concepts");
  const entities = listCompiledPages(root, "entities");
  const slug = slugify(topic);
  const pageRelative = `wiki/reports/research-${slug}.md`;
  const pageFile = path.join(root, pageRelative);
  const rawLinks = unique(sourcePages.flatMap((page) => page.raw));
  if (rawLinks.length === 0) {
    throw new Error("file-report requires the source page to carry provenance.raw links.");
  }
  const address = ensureCompiledPageAddress(root, pageRelative);

  const laneLines = unique(normalizeSourceList(lanes)).map((lane) => `- ${lane}`);
  const sourceLines = sourcePages.flatMap((page) => [linkLine(pageFile, page), `- Source path: ${page.relative}`]);
  const thesisLines = thesis ? ["## Research Thesis", thesisLinkLine(topic), ""] : [];
  const body = [
    `# Research Report: ${topic}`,
    "",
    summary,
    "",
    "## Summary",
    summary,
    "",
    ...qualitySections({ sourcePages, summary }),
    "## Deterministic Scope",
    "- This report was written from local `--source` files only.",
    "- Live source discovery remains an agentic workflow concern.",
    "",
    ...(laneLines.length ? ["## Research Lanes", ...laneLines, ""] : []),
    ...sectionOrPlaceholder("## Sources", "wiki/sources/", sourceLines),
    ...sectionOrPlaceholder("## Concepts", "wiki/concepts/", concepts.map((page) => linkLine(pageFile, page))),
    ...sectionOrPlaceholder("## Entities", "wiki/entities/", entities.map((page) => linkLine(pageFile, page))),
    ...thesisLines,
    "## Provenance",
    ...rawLinks.map((item) => `- ${item}`),
    ""
  ].join("\n");

  const frontmatter = {
    type: "report",
    title: `Research Report: ${topic}`,
    created: today(),
    updated: today(),
    tags: [],
    summary,
    provenance: { raw: rawLinks }
  };
  if (address) {
    frontmatter.address = address;
  }

  writeText(pageFile, stringifyFrontmatter(frontmatter, body));
  const thesisResult = thesis
    ? writeResearchThesis(root, { topic, summary, sourcePages, rawLinks })
    : null;

  appendLogEntry(root, "research-report", `research-${slug}`, `Research Report: ${topic}`, pageRelative);
  appendHotEntry(root, `filed report [[research-${slug}|Research Report: ${topic}]] from ${sourcePages.length} local source${sourcePages.length === 1 ? "" : "s"}.`);
  generateIndexes(root);

  return {
    pageFile,
    pageRelative,
    slug: `research-${slug}`,
    rawLinks,
    sources: sourcePages.map((page) => page.relative),
    thesis: thesisResult
  };
}

function laneStatusLines(packets) {
  return packets.map((packet) => `- ${packet.lane}: ${packet.status} (confidence: ${packet.confidence})`);
}

function rejectedSourceLines(packets) {
  return packets.flatMap((packet) =>
    packet.rejected_sources.map((item) => `- ${packet.lane}: ${item.source} | ${item.reason}`)
  );
}

function claimLines(packets) {
  return packets.flatMap((packet) =>
    packet.claims.map((item) => `- ${packet.lane}: ${item.claim}${item.source ? ` (source: ${item.source})` : ""}`)
  );
}

function followupLines(packets) {
  return packets.flatMap((packet) => packet.followups.map((item) => `- ${packet.lane}: ${item}`));
}

function candidateLines(packets) {
  return packets.flatMap((packet) =>
    packet.source_candidates.map((item) => `- ${packet.lane}: ${item.title ? `${item.title} | ` : ""}${item.source}${item.reason ? ` | ${item.reason}` : ""}`)
  );
}

function fileLaneMergeReport(vault, { topic, packets, sourcePages, summary, thesis }) {
  const root = path.resolve(vault);
  const slug = slugify(topic);
  const pageRelative = `wiki/reports/research-${slug}.md`;
  const pageFile = path.join(root, pageRelative);
  const concepts = listCompiledPages(root, "concepts");
  const entities = listCompiledPages(root, "entities");
  const rawLinks = unique(sourcePages.flatMap((page) => page.raw));
  if (rawLinks.length === 0) {
    throw new Error("merge-lanes requires at least one accepted source with raw provenance.");
  }
  const address = ensureCompiledPageAddress(root, pageRelative);
  const sourceLines = sourcePages.flatMap((page) => [linkLine(pageFile, page), `- Source path: ${page.relative}`]);
  const rejectedLines = rejectedSourceLines(packets);
  const claims = claimLines(packets);
  const followups = followupLines(packets);
  const candidates = candidateLines(packets);
  const thesisLines = thesis ? ["## Research Thesis", thesisLinkLine(topic), ""] : [];
  const body = [
    `# Research Report: ${topic}`,
    "",
    summary,
    "",
    "## Summary",
    summary,
    "",
    ...qualitySections({ packets, sourcePages, summary }),
    "## Deterministic Scope",
    "- This report merged validated lane packets returned to the parent operation.",
    "- Parent operation owned all `.raw/`, `.vault-meta/`, index, log, and hot-cache writes.",
    "- Live source discovery remains an agentic workflow concern.",
    "",
    "## Lane Statuses",
    ...laneStatusLines(packets),
    "",
    ...(claims.length ? ["## Extracted Claims", ...claims, ""] : ["## Extracted Claims", "- No extracted claims were supplied.", ""]),
    ...(rejectedLines.length ? ["## Rejected Sources", ...rejectedLines, ""] : ["## Rejected Sources", "- No rejected sources were supplied.", ""]),
    ...(followups.length ? ["## Follow-ups", ...followups, ""] : ["## Follow-ups", "- No durable follow-ups were supplied.", ""]),
    ...(candidates.length ? ["## Source Candidates", ...candidates, ""] : ["## Source Candidates", "- No source candidates were supplied.", ""]),
    ...sectionOrPlaceholder("## Sources", "wiki/sources/", sourceLines),
    ...sectionOrPlaceholder("## Concepts", "wiki/concepts/", concepts.map((page) => linkLine(pageFile, page))),
    ...sectionOrPlaceholder("## Entities", "wiki/entities/", entities.map((page) => linkLine(pageFile, page))),
    ...thesisLines,
    "## Provenance",
    ...rawLinks.map((item) => `- ${item}`),
    ""
  ].join("\n");

  const frontmatter = {
    type: "report",
    title: `Research Report: ${topic}`,
    created: today(),
    updated: today(),
    tags: [],
    summary,
    confidence: "mixed",
    provenance: { raw: rawLinks }
  };
  if (address) {
    frontmatter.address = address;
  }

  writeText(pageFile, stringifyFrontmatter(frontmatter, body));
  const thesisResult = thesis
    ? writeResearchThesis(root, { topic, summary, sourcePages, rawLinks, packets })
    : null;

  appendLogEntry(root, "research-report", `research-${slug}`, `Research Report: ${topic}`, pageRelative);
  appendHotEntry(root, `merged lane packets into [[research-${slug}|Research Report: ${topic}]] from ${sourcePages.length} accepted source${sourcePages.length === 1 ? "" : "s"}.`);
  generateIndexes(root);

  return {
    pageFile,
    pageRelative,
    slug: `research-${slug}`,
    rawLinks,
    sources: sourcePages.map((page) => page.relative),
    thesis: thesisResult
  };
}

async function mergeLanePackets(vault, { topic, packet, thesis }) {
  const root = path.resolve(vault);
  if (!topic) throw new Error("merge-lanes requires --topic.");
  const packetFiles = normalizeSourceList(packet);
  if (packetFiles.length === 0) throw new Error("merge-lanes requires at least one --packet <file>.");
  const packets = packetFiles.map(validateLanePacketFile);
  const acceptedSources = unique(packets.flatMap((item) => item.accepted_sources));
  if (acceptedSources.length === 0) {
    throw new Error("merge-lanes requires at least one accepted source.");
  }

  const ingested = [];
  for (const acceptedSource of acceptedSources) {
    const result = await ingestAnySource(root, acceptedSource);
    ingested.push(result);
  }

  const sourcePages = unique(ingested.map((item) => item.compiledRelative)).map((item) => readPageReference(root, item));
  const summary = `Merged ${packets.length} validated research lane packet${packets.length === 1 ? "" : "s"} for ${topic}, preserving accepted sources, rejected-source notes, claims, confidence, and follow-ups.`;
  const report = fileLaneMergeReport(root, { topic, packets, sourcePages, summary, thesis: Boolean(thesis) });
  const lint = lintVault(root);
  const relevantFindings = lintRelevantFindings(lint);
  if (relevantFindings.length > 0) {
    throw new Error(
      `merge-lanes produced lint findings: ${relevantFindings
        .slice(0, 5)
        .map((finding) => `${finding.code} ${finding.file}`)
        .join("; ")}`
    );
  }

  return {
    mode: "merge-lanes",
    vault: root,
    topic,
    packetCount: packets.length,
    acceptedSourceCount: acceptedSources.length,
    laneStatuses: Object.fromEntries(packets.map((item) => [item.lane, item.status])),
    ingested: ingested.map((item) => ({
      raw: item.rawRelative,
      compiled: item.compiledRelative,
      skipped: Boolean(item.skipped)
    })),
    report: {
      pageRelative: report.pageRelative,
      rawLinks: report.rawLinks,
      sources: report.sources
    },
    ...(report.thesis
      ? {
          thesis: {
            pageRelative: report.thesis.pageRelative,
            rawLinks: report.thesis.rawLinks
          }
        }
      : {}),
    lint: {
      ok: true,
      skipped: lint.skipped || [],
      findings: relevantFindings
    }
  };
}

function runLocalResearch(vault, { topic, source, deep, summary, thesis }) {
  const root = path.resolve(vault);
  if (!topic) throw new Error("run-local requires --topic.");
  const sourceFiles = unique(normalizeSourceList(source).map((item) => path.resolve(item)));
  if (sourceFiles.length === 0) {
    throw new Error("run-local requires at least one --source <file>.");
  }

  const plan = planResearch(root, { topic, deep, sources: String(sourceFiles.length) });
  const ingested = sourceFiles.map((file) => ingestSource(root, file));
  const report = fileResearchReport(root, {
    topic,
    summary: summary || defaultRunLocalSummary(topic, ingested.length, Boolean(deep)),
    sources: ingested.map((item) => item.compiledRelative),
    lanes: plan.lanes.map((lane) => lane.name),
    thesis: Boolean(thesis)
  });
  const lint = lintVault(root);
  const relevantFindings = lintRelevantFindings(lint);
  if (relevantFindings.length > 0) {
    throw new Error(
      `run-local produced lint findings: ${relevantFindings
        .slice(0, 5)
        .map((finding) => `${finding.code} ${finding.file}`)
        .join("; ")}`
    );
  }

  return {
    mode: "run-local",
    vault: root,
    topic,
    deep: Boolean(deep),
    plan,
    ingested: ingested.map((item) => ({
      raw: item.rawRelative,
      compiled: item.compiledRelative
    })),
    report: {
      pageRelative: report.pageRelative,
      rawLinks: report.rawLinks,
      sources: report.sources
    },
    ...(report.thesis
      ? {
          thesis: {
            pageRelative: report.thesis.pageRelative,
            rawLinks: report.thesis.rawLinks
          }
        }
      : {}),
    lint: {
      ok: true,
      skipped: lint.skipped || [],
      findings: relevantFindings
    }
  };
}

function printResult(result, json) {
  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  if (result.mode === "plan") {
    console.log(`planned ${result.topic}`);
    return;
  }
  if (result.mode === "run-local") {
    console.log(`saved ${result.report.pageRelative}`);
    return;
  }
  if (result.mode === "topic-selection") {
    console.log("select a boundary topic before write-through research");
    return;
  }
  if (result.mode === "topic-required") {
    console.log("research topic required");
    return;
  }
  if (result.mode === "validate-lane-packet") {
    console.log(`valid ${result.packet.lane}`);
    return;
  }
  if (result.mode === "merge-lanes") {
    console.log(`saved ${result.report.pageRelative}`);
    return;
  }
  console.log(`saved ${result.pageRelative}`);
}

function usage() {
  return [
    "Usage:",
    "  node scripts/wiki-research.js --vault <absolute-path> plan --topic <topic> [--deep] [--sources <N>] [--json]",
    "  node scripts/wiki-research.js --vault <absolute-path> plan [--json]",
    "  node scripts/wiki-research.js --vault <absolute-path> run-local --topic <topic> --source <file> [--source <file> ...] [--deep] [--summary <summary>] [--thesis] [--json]",
    "  node scripts/wiki-research.js validate-lane-packet --packet <file> [--json]",
    "  node scripts/wiki-research.js --vault <absolute-path> merge-lanes --topic <topic> --packet <file> [--packet <file> ...] [--thesis] [--json]",
    "  node scripts/wiki-research.js --vault <absolute-path> file-report --topic <topic> --summary <summary> --source <wiki/sources/page.md> [--source <wiki/sources/page.md> ...] [--thesis] [--json]"
  ].join("\n");
}

async function main(argv = process.argv.slice(2)) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    return 2;
  }

  const command = args._[0];
  const commands = ["plan", "run-local", "validate-lane-packet", "merge-lanes", "file-report"];
  const requiresVault = command !== "validate-lane-packet";
  if (!command || !commands.includes(command) || (requiresVault && !args.vault)) {
    console.error(usage());
    return 2;
  }

  try {
    const root = args.vault ? path.resolve(args.vault) : null;
    let result;
    if (command === "validate-lane-packet") {
      result = validateLanePacketCommand(args);
    } else if (command === "plan") {
      result = planResearch(root, args);
    } else if (command === "run-local") {
      result = runLocalResearch(root, args);
    } else if (command === "merge-lanes") {
      result = await mergeLanePackets(root, args);
    } else {
      result = fileResearchReport(root, args);
    }
    printResult(result, Boolean(args.json));
    return 0;
  } catch (error) {
    console.error(error.stack || error.message);
    return 1;
  }
}

if (require.main === module) {
  main().then((code) => {
    process.exitCode = code;
  });
}

module.exports = {
  DEFAULT_LANES,
  DEEP_LANES,
  fileResearchReport,
  mergeLanePackets,
  planResearch,
  runLocalResearch,
  validateLanePacketFile,
  parseArgs
};

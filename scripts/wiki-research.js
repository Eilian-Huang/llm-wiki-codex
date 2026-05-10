#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { ensureCompiledPageAddress, readBoundary } = require("./lib/dragonscale");
const { parseFrontmatter, stringifyFrontmatter } = require("./lib/frontmatter");
const { pathExists, readText, writeText } = require("./lib/fs");
const { slugify } = require("./lib/slug");
const { ingestSource } = require("./wiki-ingest");
const { generateIndexes } = require("./wiki-index");
const { lintVault } = require("./wiki-lint");

const DEFAULT_LANES = ["academic", "technical", "applied", "trends", "contrarian"];
const DEEP_LANES = ["historical", "adjacent", "data"];

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json" || arg === "--deep") {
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
  if (!topic) throw new Error("plan requires --topic.");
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

function normalizeSourceList(source) {
  if (Array.isArray(source)) return source.filter(Boolean);
  return source ? [source] : [];
}

function lintRelevantFindings(result) {
  return result.findings.filter(
    (finding) => !(finding.code === "empty-section" && finding.file === "wiki/index.md")
  );
}

function defaultRunLocalSummary(topic, sourceCount, deep) {
  const depth = deep ? "deep-lane" : "default-lane";
  return `Deterministic local ${depth} research baseline for ${topic}, compiled from ${sourceCount} local source${sourceCount === 1 ? "" : "s"}.`;
}

function fileResearchReport(vault, { topic, summary, source, sources, lanes }) {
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
  const body = [
    `# Research Report: ${topic}`,
    "",
    summary,
    "",
    "## Summary",
    summary,
    "",
    "## Deterministic Scope",
    "- This report was written from local `--source` files only.",
    "- Live source discovery remains an agentic workflow concern.",
    "",
    ...(laneLines.length ? ["## Research Lanes", ...laneLines, ""] : []),
    ...sectionOrPlaceholder("## Sources", "wiki/sources/", sourceLines),
    ...sectionOrPlaceholder("## Concepts", "wiki/concepts/", concepts.map((page) => linkLine(pageFile, page))),
    ...sectionOrPlaceholder("## Entities", "wiki/entities/", entities.map((page) => linkLine(pageFile, page))),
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

  appendLogEntry(root, "research-report", `research-${slug}`, `Research Report: ${topic}`, pageRelative);
  appendHotEntry(root, `filed report [[research-${slug}|Research Report: ${topic}]] from ${sourcePages.length} local source${sourcePages.length === 1 ? "" : "s"}.`);
  generateIndexes(root);

  return {
    pageFile,
    pageRelative,
    slug: `research-${slug}`,
    rawLinks,
    sources: sourcePages.map((page) => page.relative)
  };
}

function runLocalResearch(vault, { topic, source, deep, summary }) {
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
    lanes: plan.lanes.map((lane) => lane.name)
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
  console.log(`saved ${result.pageRelative}`);
}

function usage() {
  return [
    "Usage:",
    "  node scripts/wiki-research.js --vault <absolute-path> plan --topic <topic> [--deep] [--sources <N>] [--json]",
    "  node scripts/wiki-research.js --vault <absolute-path> run-local --topic <topic> --source <file> [--source <file> ...] [--deep] [--summary <summary>] [--json]",
    "  node scripts/wiki-research.js --vault <absolute-path> file-report --topic <topic> --summary <summary> --source <wiki/sources/page.md> [--source <wiki/sources/page.md> ...] [--json]"
  ].join("\n");
}

function main(argv = process.argv.slice(2)) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    return 2;
  }

  const command = args._[0];
  if (!args.vault || !command || !["plan", "run-local", "file-report"].includes(command)) {
    console.error(usage());
    return 2;
  }

  try {
    const root = path.resolve(args.vault);
    let result;
    if (command === "plan") {
      result = planResearch(root, args);
    } else if (command === "run-local") {
      result = runLocalResearch(root, args);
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
  process.exitCode = main();
}

module.exports = {
  DEFAULT_LANES,
  DEEP_LANES,
  fileResearchReport,
  planResearch,
  runLocalResearch,
  parseArgs
};

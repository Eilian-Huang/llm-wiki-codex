#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { parseFrontmatter, stringifyFrontmatter } = require("./lib/frontmatter");
const { pathExists, readText, writeText } = require("./lib/fs");
const { slugify } = require("./lib/slug");
const { generateIndexes } = require("./wiki-index");

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      args[arg.slice(2)] = argv[i + 1];
      i += 1;
    } else {
      args._.push(arg);
    }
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

function unique(items) {
  return [...new Set(items.filter(Boolean))].sort();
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

function fileResearchReport(vault, { topic, summary, source }) {
  const root = path.resolve(vault);
  if (!topic || !summary || !source) throw new Error("file-report requires --topic, --summary, and --source.");

  const sourcePage = readPageReference(root, source);
  const concepts = listCompiledPages(root, "concepts");
  const entities = listCompiledPages(root, "entities");
  const slug = slugify(topic);
  const pageRelative = `wiki/reports/research-${slug}.md`;
  const pageFile = path.join(root, pageRelative);
  const rawLinks = unique(sourcePage.raw);
  if (rawLinks.length === 0) {
    throw new Error("file-report requires the source page to carry provenance.raw links.");
  }

  const body = [
    `# Research Report: ${topic}`,
    "",
    summary,
    "",
    "## Summary",
    summary,
    "",
    ...sectionOrPlaceholder("## Sources", "wiki/sources/", [linkLine(pageFile, sourcePage), `- Source path: ${sourcePage.relative}`]),
    ...sectionOrPlaceholder("## Concepts", "wiki/concepts/", concepts.map((page) => linkLine(pageFile, page))),
    ...sectionOrPlaceholder("## Entities", "wiki/entities/", entities.map((page) => linkLine(pageFile, page))),
    "## Provenance",
    ...rawLinks.map((item) => `- ${item}`),
    ""
  ].join("\n");

  writeText(
    pageFile,
    stringifyFrontmatter(
      {
        type: "report",
        title: `Research Report: ${topic}`,
        created: today(),
        updated: today(),
        tags: [],
        summary,
        provenance: { raw: rawLinks }
      },
      body
    )
  );

  appendLogEntry(root, "research-report", `research-${slug}`, `Research Report: ${topic}`, pageRelative);
  appendHotEntry(root, `filed report [[research-${slug}|Research Report: ${topic}]] from [[${sourcePage.slug}|${sourcePage.title}]].`);
  generateIndexes(root);

  return { pageFile, pageRelative, slug: `research-${slug}`, rawLinks };
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.vault || args._[0] !== "file-report") {
    console.error(
      "Usage: node scripts/wiki-research.js --vault <absolute-path> file-report --topic <topic> --summary <summary> --source <wiki/sources/page.md>"
    );
    return 2;
  }
  try {
    const result = fileResearchReport(path.resolve(args.vault), args);
    console.log(`saved ${result.pageRelative}`);
    return 0;
  } catch (error) {
    console.error(error.stack || error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { fileResearchReport, parseArgs };

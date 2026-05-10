#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { ensureCompiledPageAddress } = require("./lib/dragonscale");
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

function readCompiledSource(vault, sourceRelative) {
  if (!sourceRelative) return null;
  const file = path.join(vault, sourceRelative);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    throw new Error(`Compiled source does not exist: ${sourceRelative}`);
  }
  const parsed = parseFrontmatter(readText(file));
  const raw = parsed.data.provenance && Array.isArray(parsed.data.provenance.raw) ? parsed.data.provenance.raw : [];
  return {
    file,
    relative: toPosix(sourceRelative),
    slug: path.basename(sourceRelative, ".md"),
    title: parsed.data.title || path.basename(sourceRelative, ".md"),
    raw
  };
}

function saveQuery(vault, { title, question, answer, source, raw }) {
  const root = path.resolve(vault);
  if (!title || !question || !answer) throw new Error("save requires --title, --question, and --answer.");

  const slug = slugify(title);
  const pageRelative = `wiki/questions/${slug}.md`;
  const pageFile = path.join(root, pageRelative);
  const compiledSource = readCompiledSource(root, source);
  const rawLinks = unique([...(compiledSource ? compiledSource.raw : []), raw ? toPosix(raw) : null]);
  if (rawLinks.length === 0) {
    throw new Error("save requires raw provenance from --source or --raw to remain lint-compatible.");
  }
  const address = ensureCompiledPageAddress(root, pageRelative);

  const sourceLines = compiledSource
    ? [`- [[${compiledSource.slug}|${compiledSource.title}]] ([${compiledSource.slug}](${toPosix(path.relative(path.dirname(pageFile), compiledSource.file))}))`]
    : ["- No compiled source citation was provided."];
  const provenanceLines = rawLinks.map((item) => `- ${item}`);

  const body = [
    `# ${title}`,
    "",
    `Saved answer for: ${question}`,
    "",
    "## Question",
    question,
    "",
    "## Answer",
    answer,
    "",
    "## Sources",
    ...sourceLines,
    "",
    "## Provenance",
    ...provenanceLines,
    ""
  ].join("\n");

  const frontmatter = {
    type: "question",
    title,
    created: today(),
    updated: today(),
    tags: [],
    summary: answer.split(/\r?\n/).find((line) => line.trim()) || title,
    provenance: { raw: rawLinks }
  };
  if (address) {
    frontmatter.address = address;
  }

  writeText(pageFile, stringifyFrontmatter(frontmatter, body));

  appendLogEntry(root, "query-save", slug, title, pageRelative);
  appendHotEntry(root, `saved answer [[${slug}|${title}]] to wiki/questions/.`);
  generateIndexes(root);

  return { pageFile, pageRelative, slug, rawLinks };
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.vault || args._[0] !== "save") {
    console.error(
      "Usage: node scripts/wiki-query.js --vault <absolute-path> save --title <title> --question <text> --answer <text> [--source <compiled-page>] [--raw <raw-path>]"
    );
    return 2;
  }
  try {
    const result = saveQuery(path.resolve(args.vault), args);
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

module.exports = { saveQuery, parseArgs };

#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { hasDragonScale, reserveAddress } = require("./lib/dragonscale");
const { parseFrontmatter, stringifyFrontmatter } = require("./lib/frontmatter");
const { pathExists, readJson, readText, writeJson, writeText } = require("./lib/fs");
const { slugify } = require("./lib/slug");
const { generateIndexes } = require("./wiki-index");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      args[arg.slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function nowIso() {
  return new Date().toISOString();
}

function toPosix(value) {
  return value.replace(/\\/g, "/");
}

function ensureTrailingNewline(text) {
  return text.endsWith("\n") ? text : `${text}\n`;
}

function deriveTitle(sourceFile, explicitTitle) {
  if (explicitTitle) return explicitTitle;
  return path.basename(sourceFile, path.extname(sourceFile));
}

function summarize(text, fallback) {
  const parsed = parseFrontmatter(text);
  const line = parsed.body
    .split(/\r?\n/)
    .map((item) => item.trim())
    .find((item) => item && !item.startsWith("#") && !item.startsWith(">") && !item.startsWith("|"));
  if (!line) return fallback;
  const sentence = line.match(/^(.+?[.!?])(?:\s|$)/);
  return (sentence ? sentence[1] : line).slice(0, 220);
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

function loadManifest(vault) {
  const file = path.join(vault, ".raw", ".manifest.json");
  const parsed = readJson(file);
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.sources)) {
    throw new Error("Invalid .raw/.manifest.json: expected an object with a sources array.");
  }
  return { file, parsed };
}

function buildRawContent(title, sourcePath, sourceBody) {
  return stringifyFrontmatter(
    {
      type: "raw_source",
      title,
      source_path: sourcePath,
      source_type: "note",
      ingested_at: nowIso(),
      credibility: "unreviewed",
      research_session: `${today()}-manual-ingest`,
      retrieved_by: "wiki-ingest",
      claims: []
    },
    ensureTrailingNewline(sourceBody.replace(/\r\n/g, "\n"))
  );
}

function buildCompiledSourceContent(title, summary, sourcePath, rawRelative, address) {
  const body = [
    `# ${title}`,
    "",
    summary,
    "",
    "## Summary",
    summary,
    "",
    "## Source Record",
    `Original file: \`${sourcePath}\``,
    `Raw provenance: ${rawRelative}`,
    "",
    "## Provenance",
    `- ${rawRelative}`,
    ""
  ].join("\n");
  const frontmatter = {
    type: "source",
    title,
    created: today(),
    updated: today(),
    tags: [],
    summary,
    provenance: { raw: [rawRelative] }
  };
  if (address) {
    frontmatter.address = address;
  }
  return stringifyFrontmatter(
    frontmatter,
    body
  );
}

function readExistingAddress(compiledFile) {
  if (!pathExists(compiledFile)) return null;
  const existing = parseFrontmatter(readText(compiledFile)).data.address;
  if (typeof existing === "string" && /^c-\d{6}$/.test(existing)) {
    return existing;
  }
  return null;
}

function ingestSource(vault, sourceFile, title) {
  const root = path.resolve(vault);
  const absoluteSource = path.resolve(sourceFile);
  if (!fs.existsSync(absoluteSource) || !fs.statSync(absoluteSource).isFile()) {
    throw new Error(`Source file does not exist: ${absoluteSource}`);
  }

  const resolvedTitle = deriveTitle(absoluteSource, title);
  const slug = slugify(resolvedTitle);
  const rawRelative = `.raw/notes/${slug}.md`;
  const compiledRelative = `wiki/sources/${slug}.md`;
  const rawFile = path.join(root, rawRelative);
  const compiledFile = path.join(root, compiledRelative);
  const sourceBody = readText(absoluteSource);
  const rawContent = buildRawContent(resolvedTitle, absoluteSource, sourceBody);
  const address = hasDragonScale(root) ? readExistingAddress(compiledFile) || reserveAddress(root) : null;

  if (!pathExists(rawFile)) {
    writeText(rawFile, rawContent);
  }

  const summary = summarize(sourceBody, `${resolvedTitle} source record.`);
  writeText(compiledFile, buildCompiledSourceContent(resolvedTitle, summary, absoluteSource, rawRelative, address));

  const { file: manifestFile, parsed: manifest } = loadManifest(root);
  const nextEntry = {
    title: resolvedTitle,
    raw: rawRelative,
    compiled: compiledRelative,
    source_path: absoluteSource,
    ingested_at: today()
  };
  const nextSources = manifest.sources.filter((entry) => entry.raw !== rawRelative);
  nextSources.push(nextEntry);
  nextSources.sort((left, right) => left.raw.localeCompare(right.raw));
  const nextManifest = { ...manifest, sources: nextSources };
  if (address) {
    const priorAddressMap =
      manifest.address_map && typeof manifest.address_map === "object" && !Array.isArray(manifest.address_map)
        ? manifest.address_map
        : {};
    nextManifest.address_map = {
      ...priorAddressMap,
      [compiledRelative]: address
    };
  }
  writeJson(manifestFile, nextManifest);

  appendLogEntry(root, "ingest", slug, resolvedTitle, compiledRelative);
  appendHotEntry(root, `ingested [[${slug}|${resolvedTitle}]] from \`${toPosix(absoluteSource)}\`.`);
  generateIndexes(root);

  return { rawFile, compiledFile, rawRelative, compiledRelative, slug, title: resolvedTitle };
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.vault || !args.source) {
    console.error("Usage: node scripts/wiki-ingest.js --vault <absolute-path> --source <file> [--title <title>]");
    return 2;
  }
  try {
    const result = ingestSource(path.resolve(args.vault), args.source, args.title);
    console.log(`ingested ${result.compiledRelative}`);
    return 0;
  } catch (error) {
    console.error(error.stack || error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { ingestSource, parseArgs };

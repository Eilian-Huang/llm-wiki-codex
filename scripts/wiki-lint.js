#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { readText } = require("./lib/fs");
const { parseFrontmatter } = require("./lib/frontmatter");
const { extractMarkdownLinks, extractWikiLinks, normalizeObsidianTarget } = require("./lib/links");
const { COMPILED_DIRS, generateIndexes } = require("./wiki-index");

const REQUIRED_DIRS = [
  ".raw",
  ".raw/articles",
  ".raw/papers",
  ".raw/repos",
  ".raw/notes",
  ".raw/data",
  "wiki",
  ...COMPILED_DIRS.map((dir) => `wiki/${dir}`),
  "wiki/meta",
  "wiki/canvases",
  "_templates",
  "_attachments"
];

const REQUIRED_FILES = ["wiki/index.md", "wiki/hot.md", "wiki/log.md", "wiki/overview.md", ".raw/.manifest.json"];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--json") args.json = true;
    else if (argv[i].startsWith("--")) {
      args[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function walkMarkdown(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkMarkdown(full));
    else if (entry.isFile() && entry.name.endsWith(".md")) out.push(full);
  }
  return out.sort();
}

function rel(vault, file) {
  return path.relative(vault, file).replace(/\\/g, "/");
}

function add(findings, code, severity, vault, file, message) {
  const displayFile = typeof file === "string" && path.isAbsolute(file) ? rel(vault, file) : file;
  findings.push({ code, severity, file: displayFile, message });
}

function wikiTargets(vault) {
  const targets = new Set();
  for (const file of walkMarkdown(path.join(vault, "wiki"))) {
    targets.add(path.basename(file, ".md"));
  }
  return targets;
}

function isCompiledPage(vault, file) {
  const relative = rel(vault, file);
  return COMPILED_DIRS.some((dir) => relative.startsWith(`wiki/${dir}/`)) && !relative.endsWith("/_index.md");
}

function resolveMarkdownHref(baseFile, href) {
  const clean = href.split("#")[0];
  return path.resolve(path.dirname(baseFile), clean);
}

function findEmptySections(text) {
  const headings = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index].match(/^(#{1,6})\s+(.+?)\s*$/);
    if (!match) continue;
    headings.push({ line: index, level: match[1].length, title: match[2].trim() });
  }

  return headings.filter((heading, index) => {
    const nextBoundary = headings
      .slice(index + 1)
      .find((candidate) => candidate.level <= heading.level);
    const nextHeadingLine = nextBoundary ? nextBoundary.line : lines.length;
    for (let lineIndex = heading.line + 1; lineIndex < nextHeadingLine; lineIndex += 1) {
      if (lines[lineIndex].trim()) return false;
    }
    return true;
  });
}

function lintVault(vault) {
  const findings = [];
  const root = path.resolve(vault);

  for (const dir of REQUIRED_DIRS) {
    const target = path.join(root, dir);
    if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) add(findings, "missing-required-path", "error", root, dir, `Required directory is missing: ${dir}`);
  }
  for (const file of REQUIRED_FILES) {
    const target = path.join(root, file);
    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) add(findings, "missing-required-path", "error", root, file, `Required file is missing: ${file}`);
  }

  const manifest = path.join(root, ".raw", ".manifest.json");
  if (fs.existsSync(manifest)) {
    try {
      const parsed = JSON.parse(readText(manifest));
      if (!Array.isArray(parsed.sources)) add(findings, "invalid-manifest", "error", root, manifest, "Manifest must contain a sources array.");
    } catch {
      add(findings, "invalid-manifest", "error", root, manifest, "Manifest is not valid JSON.");
    }
  }

  const targets = wikiTargets(root);
  const wikiFiles = walkMarkdown(path.join(root, "wiki"));
  const mdFiles = [...wikiFiles, ...walkMarkdown(path.join(root, ".raw"))];

  const stems = new Map();
  for (const file of wikiFiles) {
    const stem = path.basename(file, ".md");
    if (stem === "_index") continue;
    const key = stem.toLowerCase();
    if (!stems.has(key)) stems.set(key, []);
    stems.get(key).push(file);
  }
  for (const files of stems.values()) {
    if (files.length < 2) continue;
    const related = files.map((file) => rel(root, file)).sort().join(", ");
    for (const file of files) {
      add(
        findings,
        "duplicate-wiki-filename-stem",
        "error",
        root,
        file,
        `Duplicate wiki filename stem creates ambiguous wikilinks: ${related}`
      );
    }
  }

  for (const file of mdFiles) {
    const text = readText(file);
    const parsed = parseFrontmatter(text);
    if (file.includes(`${path.sep}.raw${path.sep}`) && !rel(root, file).endsWith(".raw/.manifest.json")) {
      if (!parsed.hasFrontmatter || parsed.data.type !== "raw_source") add(findings, "missing-raw-provenance", "error", root, file, "Raw source is missing raw_source provenance frontmatter.");
    }
    if (isCompiledPage(root, file)) {
      if (!parsed.hasFrontmatter) {
        add(findings, "missing-frontmatter", "error", root, file, "Compiled page is missing frontmatter.");
      } else {
        const missingFields = ["type", "title", "created", "updated"].filter((field) => !parsed.data[field]);
        if (missingFields.length) {
          add(
            findings,
            "missing-frontmatter",
            "error",
            root,
            file,
            `Compiled page frontmatter must include: ${missingFields.join(", ")}.`
          );
        }
      }
      const rawLinks = parsed.data.provenance && Array.isArray(parsed.data.provenance.raw) ? parsed.data.provenance.raw : [];
      if (rawLinks.length === 0) add(findings, "missing-provenance-links", "error", root, file, "Compiled page has no provenance.raw links.");
      for (const rawLink of rawLinks) {
        const target = path.resolve(root, rawLink);
        if (!fs.existsSync(target)) add(findings, "missing-provenance-links", "error", root, file, `Missing raw provenance target: ${rawLink}`);
      }
    }
    if (file.startsWith(path.join(root, "wiki"))) {
      for (const section of findEmptySections(parsed.body || text)) {
        add(findings, "empty-section", "warning", root, file, `Section "${section.title}" has no content beneath the heading.`);
      }
    }

    for (const link of extractMarkdownLinks(text)) {
      const target = resolveMarkdownHref(file, link.href);
      if (!fs.existsSync(target)) add(findings, "broken-markdown-link", "error", root, file, `Broken Markdown link: ${link.href}`);
    }
    for (const link of extractWikiLinks(text)) {
      if (!targets.has(normalizeObsidianTarget(link.target))) add(findings, "unresolved-wikilink", "error", root, file, `Unresolved wikilink: ${link.raw}`);
    }
  }

  const index = path.join(root, "wiki", "index.md");
  if (fs.existsSync(index)) {
    const expected = generateIndexes(root, { write: false }).get(index);
    if (readText(index) !== expected) add(findings, "stale-index", "warning", root, index, "wiki/index.md is stale. Run wiki-index.");
  }

  const hot = path.join(root, "wiki", "hot.md");
  if (fs.existsSync(hot)) {
    const words = readText(hot).split(/\s+/).filter(Boolean).length;
    if (words > 500) add(findings, "overlong-hot-cache", "warning", root, hot, `Hot cache has ${words} words; keep it under 500.`);
  }

  for (const file of walkMarkdown(path.join(root, "wiki"))) {
    if (!isCompiledPage(root, file)) continue;
    const base = path.basename(file, ".md");
    const inbound = mdFiles.some((other) => other !== file && readText(other).includes(`[[${base}`));
    if (!inbound) add(findings, "orphan-compiled-page", "warning", root, file, "Compiled page has no inbound wikilinks.");
  }

  for (const file of walkMarkdown(path.join(root, "wiki", "reports"))) {
    if (path.basename(file) === "_index.md") continue;
    const text = readText(file);
    for (const required of ["wiki/sources/", "wiki/concepts/", "wiki/entities/"]) {
      if (!text.includes(required)) add(findings, "research-report-linkage", "warning", root, file, `Research report should link to ${required}.`);
    }
  }

  return { ok: findings.length === 0, findings };
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.vault) {
    console.error("Usage: node scripts/wiki-lint.js --vault <absolute-path> [--json]");
    return 2;
  }
  const result = lintVault(path.resolve(args.vault));
  if (args.json) console.log(JSON.stringify(result, null, 2));
  else if (result.ok) console.log("ok");
  else for (const finding of result.findings) console.log(`${finding.severity} ${finding.code} ${finding.file}: ${finding.message}`);
  return result.ok ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { lintVault };

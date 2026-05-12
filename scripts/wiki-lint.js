#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { readText } = require("./lib/fs");
const { hasDragonScale, peekAddress } = require("./lib/dragonscale");
const { parseFrontmatter } = require("./lib/frontmatter");
const { extractMarkdownLinks, extractWikiLinks, normalizeObsidianTarget } = require("./lib/links");
const { COMPILED_DIRS, generateIndexes } = require("./wiki-index");

const REQUIRED_DIRS = [
  ".raw",
  ".raw/articles",
  ".raw/images",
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
const DRAGONSCALE_ADDRESS_PATTERN = /^c-\d{6}$/;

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

function addSkipped(skipped, code, vault, file, message) {
  const displayFile = typeof file === "string" && path.isAbsolute(file) ? rel(vault, file) : file;
  skipped.push({ code, status: "skipped", file: displayFile, message });
}

function semanticTilingSkippedStatus(status) {
  return status === "skipped" || status === "skipped-no-provider" || status === "skipped-no-model";
}

function lintSemanticTilingCache(root, findings, skipped) {
  const cacheFile = path.join(root, ".vault-meta", "tiling-cache.json");
  if (!fs.existsSync(cacheFile) || !fs.statSync(cacheFile).isFile()) return;

  let cache;
  try {
    cache = JSON.parse(readText(cacheFile));
  } catch {
    add(findings, "invalid-semantic-tiling-cache", "error", root, cacheFile, "Semantic tiling cache is not valid JSON.");
    return;
  }

  if (semanticTilingSkippedStatus(cache.status)) {
    addSkipped(
      skipped,
      "semantic-tiling-skipped",
      root,
      cacheFile,
      cache.reason || `Semantic tiling skipped with status ${cache.status}.`
    );
    return;
  }

  const pairs = Array.isArray(cache.pairs) ? cache.pairs : [];
  for (const pair of pairs) {
    if (!pair || typeof pair !== "object") continue;
    const left = typeof pair.left === "string" ? pair.left : cacheFile;
    const right = typeof pair.right === "string" ? pair.right : "unknown target";
    const score = Number.isFinite(Number(pair.score)) ? Number(pair.score).toFixed(4) : "unknown";
    if (pair.severity === "review") {
      add(
        findings,
        "semantic-tiling-review",
        "warning",
        root,
        left,
        `Semantic tiling review pair with ${right} at score ${score}: ${pair.reason || "review threshold met"}.`
      );
    }
    if (pair.severity === "error") {
      add(
        findings,
        "semantic-tiling-error",
        "error",
        root,
        left,
        `Semantic tiling error pair with ${right} at score ${score}: ${pair.reason || "error threshold met"}.`
      );
    }
  }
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

function isDragonScalePage(vault, file, parsed) {
  return isCompiledPage(vault, file) && parsed.data.type !== "meta" && parsed.data.type !== "fold";
}

function parseDragonScaleAddress(address) {
  if (!DRAGONSCALE_ADDRESS_PATTERN.test(String(address || ""))) return null;
  return Number.parseInt(String(address).slice(2), 10);
}

function lintDragonScaleState(root, findings, skipped, manifestData, wikiFiles) {
  if (!hasDragonScale(root)) return;

  const manifestAddressMap =
    manifestData && manifestData.address_map && typeof manifestData.address_map === "object" && !Array.isArray(manifestData.address_map)
      ? manifestData.address_map
      : null;

  const assigned = new Map();
  let maxAssigned = 0;

  for (const file of wikiFiles) {
    const parsed = parseFrontmatter(readText(file));
    if (!isDragonScalePage(root, file, parsed)) continue;

    const relative = rel(root, file);
    const address = parsed.data.address;
    if (!address) {
      add(findings, "missing-dragonscale-address", "error", root, file, "DragonScale page is missing address frontmatter.");
      continue;
    }

    const numeric = parseDragonScaleAddress(address);
    if (numeric === null) {
      add(findings, "invalid-dragonscale-address", "error", root, file, `DragonScale address must match c-000001 format, got: ${address}`);
      continue;
    }

    maxAssigned = Math.max(maxAssigned, numeric);
    if (!assigned.has(address)) assigned.set(address, []);
    assigned.get(address).push(file);

    if (!manifestAddressMap || manifestAddressMap[relative] !== address) {
      add(
        findings,
        "missing-address-map-entry",
        "error",
        root,
        file,
        `Manifest address_map is missing or inconsistent for ${relative}.`
      );
    }
  }

  for (const [address, files] of assigned.entries()) {
    if (files.length < 2) continue;
    const related = files.map((file) => rel(root, file)).sort().join(", ");
    for (const file of files) {
      add(
        findings,
        "duplicate-dragonscale-address",
        "error",
        root,
        file,
        `DragonScale address ${address} is duplicated across: ${related}`
      );
    }
  }

  try {
    const nextAddress = peekAddress(root);
    const nextValue = parseDragonScaleAddress(nextAddress);
    if (nextValue !== null && maxAssigned >= nextValue) {
      add(
        findings,
        "stale-dragonscale-counter",
        "error",
        root,
        path.join(root, ".vault-meta", "address-counter.txt"),
        `DragonScale counter is stale: next address ${nextAddress} does not advance beyond assigned address c-${String(maxAssigned).padStart(6, "0")}.`
      );
    }
  } catch {
    // Keep lint focused on the contract codes for this phase.
  }

  const thresholdsFile = path.join(root, ".vault-meta", "tiling-thresholds.json");
  if (!fs.existsSync(thresholdsFile) || !fs.statSync(thresholdsFile).isFile()) return;
  try {
    const parsed = JSON.parse(readText(thresholdsFile));
    const tiling = parsed && parsed.semantic_tiling;
    if (tiling && semanticTilingSkippedStatus(tiling.status)) {
      addSkipped(
        skipped,
        "semantic-tiling-skipped",
        root,
        thresholdsFile,
        tiling.reason || "Semantic tiling is skipped because local embeddings are unavailable."
      );
    }
  } catch {
    // Ignore malformed optional threshold metadata here.
  }
  lintSemanticTilingCache(root, findings, skipped);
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
  const skipped = [];
  const root = path.resolve(vault);
  let manifestData = null;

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
      manifestData = JSON.parse(readText(manifest));
      if (!Array.isArray(manifestData.sources)) add(findings, "invalid-manifest", "error", root, manifest, "Manifest must contain a sources array.");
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

  lintDragonScaleState(root, findings, skipped, manifestData, wikiFiles);

  return { ok: findings.length === 0, findings, skipped };
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.vault) {
    console.error("Usage: node scripts/wiki-lint.js --vault <absolute-path> [--json]");
    return 2;
  }
  const result = lintVault(path.resolve(args.vault));
  if (args.json) console.log(JSON.stringify(result, null, 2));
  else {
    if (result.ok) console.log("ok");
    else for (const finding of result.findings) console.log(`${finding.severity} ${finding.code} ${finding.file}: ${finding.message}`);
    for (const item of result.skipped || []) console.log(`skipped ${item.code} ${item.file}: ${item.message}`);
  }
  return result.ok ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { lintVault };

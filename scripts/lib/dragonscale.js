"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { parseFrontmatter, stringifyFrontmatter } = require("./frontmatter");
const { extractWikiLinks } = require("./links");
const { COMPILED_DIRS, generateIndexes } = require("../wiki-index");
const { ensureDir, pathExists, readJson, readText, writeJson, writeText, writeTextIfMissing } = require("./fs");

const ADDRESS_PATTERN = /\bc-(\d{6})\b/g;
const DEFAULT_THRESHOLDS = {
  fold: { default_k: 3, min_entries: 4 },
  boundary: { top_default: 10, recency_half_life_days: 30 },
  semantic_tiling: {
    enabled: false,
    status: "skipped",
    reason: "local embeddings unavailable by default"
  }
};

function resolveVault(vault) {
  return path.resolve(vault);
}

function metadataDir(vault) {
  return path.join(resolveVault(vault), ".vault-meta");
}

function counterFile(vault) {
  return path.join(metadataDir(vault), "address-counter.txt");
}

function legacyPagesFile(vault) {
  return path.join(metadataDir(vault), "legacy-pages.txt");
}

function thresholdsFile(vault) {
  return path.join(metadataDir(vault), "tiling-thresholds.json");
}

function manifestFile(vault) {
  return path.join(resolveVault(vault), ".raw", ".manifest.json");
}

function wikiRoot(vault) {
  return path.join(resolveVault(vault), "wiki");
}

function rel(vault, file) {
  return path.relative(resolveVault(vault), file).replace(/\\/g, "/");
}

function formatAddress(value) {
  return `c-${String(value).padStart(6, "0")}`;
}

function isDragonScaleAddress(value) {
  return typeof value === "string" && /^c-\d{6}$/.test(value);
}

function addressNumber(address) {
  if (!isDragonScaleAddress(address)) return null;
  return Number.parseInt(address.slice(2), 10);
}

function parseAddressCounter(text) {
  const value = Number.parseInt(String(text).trim(), 10);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error("Invalid DragonScale counter file.");
  }
  return value;
}

function readCounter(vault) {
  const file = counterFile(vault);
  if (!pathExists(file)) {
    throw new Error("DragonScale is not initialized for this vault.");
  }
  return parseAddressCounter(readText(file));
}

function walkMarkdown(dir) {
  if (!pathExists(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkMarkdown(full));
    else if (entry.isFile() && entry.name.endsWith(".md")) files.push(full);
  }
  return files.sort();
}

function scanAddresses(text) {
  const matches = [];
  for (const match of String(text).matchAll(ADDRESS_PATTERN)) {
    matches.push(Number.parseInt(match[1], 10));
  }
  return matches;
}

function hasDragonScale(vault) {
  return pathExists(counterFile(vault));
}

function initDragonScale(vault) {
  const root = resolveVault(vault);
  ensureDir(metadataDir(root));
  ensureDir(path.join(root, ".raw"));

  const created = {
    counter: writeTextIfMissing(counterFile(root), "1\n"),
    legacyPages: writeTextIfMissing(legacyPagesFile(root), ""),
    thresholds: writeTextIfMissing(thresholdsFile(root), `${JSON.stringify(DEFAULT_THRESHOLDS, null, 2)}\n`),
    manifest: writeTextIfMissing(manifestFile(root), `${JSON.stringify({ version: 1, sources: [] }, null, 2)}\n`)
  };

  return { vault: root, created };
}

function peekAddress(vault) {
  return formatAddress(readCounter(vault));
}

function reserveAddress(vault) {
  const nextCounter = readCounter(vault);
  writeText(counterFile(vault), `${nextCounter + 1}\n`);
  return formatAddress(nextCounter);
}

function readManifest(vault) {
  const file = manifestFile(vault);
  if (!pathExists(file)) {
    return {
      file,
      data: { version: 1, sources: [] }
    };
  }
  const data = readJson(file);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid DragonScale manifest.");
  }
  if (!Array.isArray(data.sources)) {
    throw new Error("Invalid DragonScale manifest: sources must be an array.");
  }
  return { file, data };
}

function readCompiledPageAddress(vault, pageRelative) {
  const file = path.join(resolveVault(vault), pageRelative);
  if (!pathExists(file)) return null;
  const parsed = parseFrontmatter(readText(file));
  return isDragonScaleAddress(parsed.data.address) ? parsed.data.address : null;
}

function ensureCounterBeyond(vault, address) {
  const numeric = addressNumber(address);
  if (numeric === null || !hasDragonScale(vault)) return;
  const nextCounter = readCounter(vault);
  if (nextCounter <= numeric) {
    writeText(counterFile(vault), `${numeric + 1}\n`);
  }
}

function ensureManifestAddressMap(vault, pageRelative, address) {
  if (!hasDragonScale(vault) || !isDragonScaleAddress(address)) {
    return null;
  }
  const root = resolveVault(vault);
  const { file, data } = readManifest(root);
  const existingMap =
    data.address_map && typeof data.address_map === "object" && !Array.isArray(data.address_map)
      ? data.address_map
      : {};
  if (existingMap[pageRelative] !== address) {
    writeJson(file, {
      ...data,
      address_map: {
        ...existingMap,
        [pageRelative]: address
      }
    });
  }
  ensureCounterBeyond(root, address);
  return address;
}

function ensureCompiledPageAddress(vault, pageRelative) {
  const root = resolveVault(vault);
  if (!hasDragonScale(root)) return null;
  const { data } = readManifest(root);
  const existingMap =
    data.address_map && typeof data.address_map === "object" && !Array.isArray(data.address_map)
      ? data.address_map
      : {};
  const address =
    readCompiledPageAddress(root, pageRelative) ||
    (isDragonScaleAddress(existingMap[pageRelative]) ? existingMap[pageRelative] : null) ||
    reserveAddress(root);
  ensureManifestAddressMap(root, pageRelative, address);
  return address;
}

function rebuildAddressCounter(vault) {
  const root = resolveVault(vault);
  ensureDir(metadataDir(root));

  let max = 0;
  let scannedFiles = 0;
  for (const file of walkMarkdown(wikiRoot(root))) {
    scannedFiles += 1;
    for (const value of scanAddresses(readText(file))) {
      if (value > max) max = value;
    }
  }

  const nextCounter = max + 1 || 1;
  writeText(counterFile(root), `${nextCounter}\n`);
  return {
    scannedFiles,
    maxAddress: max > 0 ? formatAddress(max) : null,
    nextCounter,
    nextAddress: formatAddress(nextCounter)
  };
}

function readDragonScaleStatus(vault) {
  const root = resolveVault(vault);
  const files = {
    counter: pathExists(counterFile(root)),
    legacyPages: pathExists(legacyPagesFile(root)),
    thresholds: pathExists(thresholdsFile(root))
  };
  const enabled = files.counter;
  const nextCounter = enabled ? readCounter(root) : null;
  return {
    vault: root,
    enabled,
    manifestPresent: pathExists(manifestFile(root)),
    nextCounter,
    nextAddress: enabled ? formatAddress(nextCounter) : null,
    files
  };
}

function parseLogEntries(logText) {
  const normalized = logText.replace(/\r\n/g, "\n");
  const matches = [...normalized.matchAll(/^## \[(.+?)\] ([^|]+?) \| (.+?)\n([\s\S]*?)(?=^## |\s*$)/gm)];
  return matches.map((match) => ({
    date: match[1],
    kind: match[2].trim(),
    title: match[3].trim(),
    body: match[4].trimEnd(),
    raw: `${match[0].trimEnd()}\n`
  }));
}

function summarizeFold(entries) {
  return entries.map((entry) => `- [${entry.date}] ${entry.kind}: ${entry.title}`).join("\n");
}

function toFoldId(entries, k) {
  const digest = crypto
    .createHash("sha1")
    .update(`${k}\n${entries.map((entry) => entry.raw).join("\n")}`)
    .digest("hex")
    .slice(0, 10);
  return `fold-${String(2 ** k).padStart(2, "0")}-${digest}`;
}

function refreshFoldIndexes(vault) {
  const root = resolveVault(vault);
  ensureDir(path.join(wikiRoot(root), "folds"));
  generateIndexes(root);
}

function appendFoldLog(vault, foldId, count) {
  const logFile = path.join(wikiRoot(vault), "log.md");
  const text = readText(logFile).replace(/\s*$/, "\n\n");
  writeText(logFile, `${text}## [${new Date().toISOString().slice(0, 10)}] fold | ${foldId}\n- Folded ${count} log entries into wiki/folds/${foldId}.md\n`);
}

function buildFoldPlan(vault, k) {
  const logFile = path.join(wikiRoot(vault), "log.md");
  const entries = parseLogEntries(readText(logFile)).filter((entry) => entry.kind !== "fold");
  const count = 2 ** k;
  const selected = entries.slice(-count);
  if (selected.length === 0) {
    throw new Error("No non-fold log entries are available to fold.");
  }
  const foldId = toFoldId(selected, k);
  return {
    foldId,
    k,
    entryCount: selected.length,
    sourceDates: {
      first: selected[0].date,
      last: selected[selected.length - 1].date
    },
    outputFile: path.join(wikiRoot(vault), "folds", `${foldId}.md`),
    selected
  };
}

function buildFoldContent(plan) {
  const date = new Date().toISOString().slice(0, 10);
  const summary = `Fold of ${plan.entryCount} log entries from ${plan.sourceDates.first} to ${plan.sourceDates.last}.`;
  const body = [
    `# ${plan.foldId}`,
    "",
    "## Summary",
    summary,
    "",
    "## Extracted Entries",
    summarizeFold(plan.selected),
    "",
    "## Source Log Entries",
    ...plan.selected.flatMap((entry) => [entry.raw.trimEnd(), ""])
  ].join("\n");

  return stringifyFrontmatter(
    {
      type: "fold",
      title: plan.foldId,
      created: date,
      updated: date,
      tags: ["dragonscale", "fold"],
      summary
    },
    `${body}\n`
  );
}

function runFold(vault, { k, commit }) {
  const root = resolveVault(vault);
  const plan = buildFoldPlan(root, k);
  if (!commit) {
    return {
      dryRun: true,
      committed: false,
      foldId: plan.foldId,
      entryCount: plan.entryCount,
      outputFile: rel(root, plan.outputFile)
    };
  }
  if (pathExists(plan.outputFile)) {
    throw new Error(`duplicate fold commit: ${rel(root, plan.outputFile)} already exists`);
  }
  ensureDir(path.dirname(plan.outputFile));
  writeText(plan.outputFile, buildFoldContent(plan));
  refreshFoldIndexes(root);
  appendFoldLog(root, plan.foldId, plan.entryCount);
  return {
    dryRun: false,
    committed: true,
    foldId: plan.foldId,
    entryCount: plan.entryCount,
    outputFile: rel(root, plan.outputFile)
  };
}

function boundaryFiles(vault) {
  const root = resolveVault(vault);
  const dirs = [...COMPILED_DIRS, "folds"].map((dir) => path.join(wikiRoot(root), dir));
  return dirs.flatMap((dir) => walkMarkdown(dir)).filter((file) => path.basename(file) !== "_index.md");
}

function fileRecency(file, parsed) {
  const updated = parsed.data && parsed.data.updated ? Date.parse(parsed.data.updated) : Number.NaN;
  if (Number.isFinite(updated)) return updated;
  return fs.statSync(file).mtimeMs;
}

function readBoundary(vault, top = DEFAULT_THRESHOLDS.boundary.top_default) {
  const root = resolveVault(vault);
  if (!hasDragonScale(root)) {
    return {
      ok: true,
      skipped: true,
      reason: "DragonScale is not initialized for this vault.",
      items: []
    };
  }

  const files = boundaryFiles(root);
  const pages = new Map();
  const inbound = new Map();

  for (const file of files) {
    const text = readText(file);
    const parsed = parseFrontmatter(text);
    const key = path.basename(file, ".md").toLowerCase();
    const outbound = extractWikiLinks(text)
      .map((link) => link.target.toLowerCase())
      .filter(Boolean);
    pages.set(key, {
      file: rel(root, file),
      title: parsed.data.title || path.basename(file, ".md"),
      recency: fileRecency(file, parsed),
      outbound
    });
    if (!inbound.has(key)) inbound.set(key, 0);
  }

  for (const page of pages.values()) {
    const unique = new Set(page.outbound.filter((target) => pages.has(target)));
    page.outDegree = unique.size;
    for (const target of unique) {
      inbound.set(target, (inbound.get(target) || 0) + 1);
    }
  }

  const items = [...pages.entries()]
    .map(([key, page]) => ({
      file: page.file,
      title: page.title,
      outDegree: page.outDegree,
      inDegree: inbound.get(key) || 0,
      score: page.outDegree - (inbound.get(key) || 0),
      updated: new Date(page.recency).toISOString()
    }))
    .sort((left, right) => right.score - left.score || Date.parse(right.updated) - Date.parse(left.updated) || left.file.localeCompare(right.file))
    .slice(0, Math.max(0, top));

  return { ok: true, skipped: false, items };
}

module.exports = {
  isDragonScaleAddress,
  hasDragonScale,
  initDragonScale,
  peekAddress,
  reserveAddress,
  ensureCompiledPageAddress,
  ensureManifestAddressMap,
  rebuildAddressCounter,
  readDragonScaleStatus,
  runFold,
  readBoundary
};

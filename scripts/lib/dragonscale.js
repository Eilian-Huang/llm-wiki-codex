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
const TILING_CACHE_VERSION = 1;
const DEFAULT_TILING_REVIEW_THRESHOLD = 0.35;
const DEFAULT_TILING_ERROR_THRESHOLD = 0.75;
const SUPPORTED_TILING_PROVIDERS = new Set(["local-token-overlap", "local-embedding-json"]);
const TILING_STOP_WORDS = new Set([
  "about",
  "after",
  "also",
  "and",
  "are",
  "because",
  "between",
  "but",
  "for",
  "from",
  "has",
  "have",
  "into",
  "its",
  "not",
  "that",
  "the",
  "their",
  "this",
  "through",
  "with"
]);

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

function tilingCacheFile(vault) {
  return path.join(metadataDir(vault), "tiling-cache.json");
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

function stripFencedCodeBlocks(markdown) {
  const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
  const kept = [];
  let fence = null;

  for (const line of lines) {
    const match = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (match) {
      const marker = match[1];
      if (!fence) {
        fence = { char: marker[0], length: marker.length };
        continue;
      }
      if (marker[0] === fence.char && marker.length >= fence.length) {
        fence = null;
        continue;
      }
    }
    if (!fence) kept.push(line);
  }

  return kept.join("\n");
}

function readSemanticTilingThresholds(vault, providerConfig = {}) {
  let reviewThreshold = DEFAULT_TILING_REVIEW_THRESHOLD;
  let errorThreshold = DEFAULT_TILING_ERROR_THRESHOLD;

  try {
    const parsed = readJson(thresholdsFile(vault));
    const semantic = parsed && parsed.semantic_tiling && typeof parsed.semantic_tiling === "object"
      ? parsed.semantic_tiling
      : {};
    if (Number.isFinite(Number(semantic.review_threshold))) {
      reviewThreshold = Number(semantic.review_threshold);
    }
    if (Number.isFinite(Number(semantic.error_threshold))) {
      errorThreshold = Number(semantic.error_threshold);
    }
  } catch {
    // Tiling thresholds are optional metadata; use conservative defaults.
  }

  if (Number.isFinite(Number(providerConfig.review_threshold))) {
    reviewThreshold = Number(providerConfig.review_threshold);
  }
  if (Number.isFinite(Number(providerConfig.error_threshold))) {
    errorThreshold = Number(providerConfig.error_threshold);
  }
  if (errorThreshold < reviewThreshold) {
    throw new Error("semantic tiling error_threshold must be greater than or equal to review_threshold.");
  }

  return { review_threshold: reviewThreshold, error_threshold: errorThreshold };
}

function isLoopbackHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
}

function assertLoopbackEndpoint(endpoint) {
  if (!endpoint) return;
  let parsed;
  try {
    parsed = new URL(String(endpoint));
  } catch {
    throw new Error("semantic tiling endpoint must be a valid loopback HTTP(S) URL.");
  }
  if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !isLoopbackHost(parsed.hostname)) {
    throw new Error("semantic tiling endpoint must be loopback-only.");
  }
}

function resolveVaultLocalFile(vault, baseFile, value, label) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`semantic tiling ${label} path is required.`);
  }
  const root = resolveVault(vault);
  const candidate = path.isAbsolute(value)
    ? path.resolve(value)
    : path.resolve(path.dirname(baseFile), value);
  const relative = rel(root, candidate);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`semantic tiling ${label} path must stay inside the vault.`);
  }
  if (!pathExists(candidate)) {
    throw new Error(`semantic tiling ${label} file does not exist: ${value}`);
  }
  return { file: candidate, relative };
}

function normalizeEmbeddingVector(value, key) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`semantic tiling embedding for ${key} must be a non-empty number array.`);
  }
  const vector = value.map((item) => Number(item));
  if (vector.some((item) => !Number.isFinite(item))) {
    throw new Error(`semantic tiling embedding for ${key} must contain only finite numbers.`);
  }
  return vector;
}

function readEmbeddingMap(file) {
  const parsed = readJson(file);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("semantic tiling embeddings file must be a JSON object keyed by vault-relative page path.");
  }
  const vectors = new Map();
  for (const [key, value] of Object.entries(parsed)) {
    vectors.set(key.replace(/\\/g, "/"), normalizeEmbeddingVector(value, key));
  }
  return vectors;
}

function readSemanticTilingProvider(providerFile) {
  if (!providerFile) {
    return {
      skipped: true,
      status: "skipped-no-provider",
      reason: "Local semantic tiling provider is not configured."
    };
  }

  const file = path.resolve(providerFile);
  if (!pathExists(file)) {
    throw new Error(`semantic tiling provider config does not exist: ${providerFile}`);
  }
  const config = readJson(file);
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("semantic tiling provider config must be a JSON object.");
  }
  if (config.enabled === false) {
    return {
      skipped: true,
      status: "skipped-no-provider",
      reason: "Local semantic tiling provider is disabled."
    };
  }
  assertLoopbackEndpoint(config.endpoint);
  if (!SUPPORTED_TILING_PROVIDERS.has(config.type)) {
    throw new Error(`semantic tiling provider must be one of: ${[...SUPPORTED_TILING_PROVIDERS].join(", ")}.`);
  }
  if (typeof config.model !== "string" || config.model.trim() === "") {
    return {
      skipped: true,
      status: "skipped-no-model",
      reason: "Local semantic tiling provider is missing a model name."
    };
  }

  return {
    skipped: false,
    type: config.type,
    model: config.model.trim(),
    file,
    config
  };
}

function collectSemanticTilingPages(vault) {
  const root = resolveVault(vault);
  const pages = [];
  for (const dirName of COMPILED_DIRS) {
    for (const file of walkMarkdown(path.join(wikiRoot(root), dirName))) {
      if (path.basename(file) === "_index.md") continue;
      const parsed = parseFrontmatter(readText(file));
      const content = [
        parsed.data.title || path.basename(file, ".md"),
        parsed.data.summary || "",
        parsed.body || ""
      ].join("\n");
      const tokens = tokenizeForTiling(content);
      if (tokens.size === 0) continue;
      pages.push({
        file: rel(root, file),
        title: parsed.data.title || path.basename(file, ".md"),
        tokens
      });
    }
  }
  return pages;
}

function tokenizeForTiling(text) {
  const clean = stripFencedCodeBlocks(text).toLowerCase();
  const tokens = new Set();
  for (const match of clean.matchAll(/[a-z0-9][a-z0-9-]{2,}/g)) {
    const token = match[0].replace(/^-+|-+$/g, "");
    if (token.length < 3 || TILING_STOP_WORDS.has(token)) continue;
    tokens.add(token);
  }
  return tokens;
}

function tokenJaccard(left, right) {
  let intersection = 0;
  for (const token of left) {
    if (right.has(token)) intersection += 1;
  }
  const union = new Set([...left, ...right]).size;
  return union === 0 ? 0 : intersection / union;
}

function pairSeverity(score, thresholds) {
  if (score >= thresholds.error_threshold) return "error";
  if (score >= thresholds.review_threshold) return "review";
  return null;
}

function computeSemanticTilingPairs(pages, thresholds) {
  const pairs = [];
  for (let leftIndex = 0; leftIndex < pages.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < pages.length; rightIndex += 1) {
      const left = pages[leftIndex];
      const right = pages[rightIndex];
      const score = tokenJaccard(left.tokens, right.tokens);
      const severity = pairSeverity(score, thresholds);
      if (!severity) continue;
      pairs.push({
        left: left.file,
        right: right.file,
        score: Number(score.toFixed(4)),
        severity,
        reason: `${severity === "error" ? "high" : "moderate"} semantic overlap`
      });
    }
  }
  return pairs.sort((left, right) => right.score - left.score || left.left.localeCompare(right.left) || left.right.localeCompare(right.right));
}

function cosineSimilarity(left, right) {
  const length = Math.min(left.length, right.length);
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (left.length !== right.length) {
    throw new Error("semantic tiling embedding vectors must have the same dimensions.");
  }
  if (leftNorm === 0 || rightNorm === 0) return 0;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

function computeEmbeddingTilingPairs(vault, pages, provider, thresholds) {
  const embeddingFile = resolveVaultLocalFile(vault, provider.file, provider.config.embeddings, "embeddings");
  const vectors = readEmbeddingMap(embeddingFile.file);
  const embeddedPages = pages
    .map((page) => ({ ...page, vector: vectors.get(page.file) }))
    .filter((page) => Array.isArray(page.vector));
  const pairs = [];

  for (let leftIndex = 0; leftIndex < embeddedPages.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < embeddedPages.length; rightIndex += 1) {
      const left = embeddedPages[leftIndex];
      const right = embeddedPages[rightIndex];
      const score = cosineSimilarity(left.vector, right.vector);
      const severity = pairSeverity(score, thresholds);
      if (!severity) continue;
      pairs.push({
        left: left.file,
        right: right.file,
        score: Number(score.toFixed(4)),
        severity,
        reason: `${severity === "error" ? "high" : "moderate"} embedding cosine similarity`
      });
    }
  }

  return pairs.sort((left, right) => right.score - left.score || left.left.localeCompare(right.left) || left.right.localeCompare(right.right));
}

function computeTilingPairs(vault, pages, provider, thresholds) {
  if (provider.type === "local-token-overlap") {
    return computeSemanticTilingPairs(pages, thresholds);
  }
  if (provider.type === "local-embedding-json") {
    return computeEmbeddingTilingPairs(vault, pages, provider, thresholds);
  }
  throw new Error(`Unsupported semantic tiling provider: ${provider.type}`);
}

function resolveTilingReportFile(vault, reportPath) {
  const root = resolveVault(vault);
  const resolved = path.isAbsolute(reportPath) ? path.resolve(reportPath) : path.resolve(root, reportPath);
  const relative = rel(root, resolved);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("semantic tiling report path must stay inside the vault.");
  }
  if (!relative.startsWith("wiki/meta/") || !relative.endsWith(".md")) {
    throw new Error("semantic tiling report path must be a Markdown file under wiki/meta/.");
  }
  return { file: resolved, relative };
}

function buildSemanticTilingReport(result) {
  const date = new Date().toISOString().slice(0, 10);
  const rows = result.pairs.length
    ? result.pairs.map((pair) => `| ${pair.severity} | ${pair.score.toFixed(4)} | ${pair.left} | ${pair.right} | ${pair.reason} |`)
    : ["| available | 0.0000 |  |  | No review-threshold pairs found. |"];
  const body = [
    "# Semantic Tiling Report",
    "",
    `Status: ${result.status}`,
    `Provider: ${result.provider.type} (${result.provider.model})`,
    "",
    "| Severity | Score | Left | Right | Reason |",
    "|---|---:|---|---|---|",
    ...rows,
    ""
  ].join("\n");
  return stringifyFrontmatter(
    {
      type: "meta",
      title: "Semantic Tiling Report",
      created: date,
      updated: date,
      tags: ["dragonscale", "tiling"],
      status: result.status
    },
    body
  );
}

function runSemanticTiling(vault, options = {}) {
  const root = resolveVault(vault);
  const reportTarget = options.report ? resolveTilingReportFile(root, options.report) : null;
  const provider = readSemanticTilingProvider(options.provider);

  if (provider.skipped) {
    return {
      ok: true,
      skipped: true,
      status: provider.status,
      reason: provider.reason,
      pairs: []
    };
  }

  const thresholds = readSemanticTilingThresholds(root, provider.config);
  const pages = collectSemanticTilingPages(root);
  const pairs = computeTilingPairs(root, pages, provider, thresholds);
  const status = pairs.some((pair) => pair.severity === "error") ? "error" : pairs.length > 0 ? "review" : "available";
  const result = {
    ok: status !== "error",
    skipped: false,
    status,
    provider: {
      type: provider.type,
      model: provider.model
    },
    thresholds,
    pageCount: pages.length,
    pairCount: pairs.length,
    pairs
  };

  if (!options.peek) {
    const cache = {
      version: TILING_CACHE_VERSION,
      status,
      generated_at: new Date().toISOString(),
      provider: result.provider,
      thresholds,
      page_count: pages.length,
      pair_count: pairs.length,
      pairs
    };
    writeJson(tilingCacheFile(root), cache);
    result.cacheFile = rel(root, tilingCacheFile(root));
    if (reportTarget) {
      writeText(reportTarget.file, buildSemanticTilingReport(result));
      result.reportFile = reportTarget.relative;
    }
  }

  return result;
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
    const outbound = extractWikiLinks(stripFencedCodeBlocks(parsed.body || text))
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
    .map(([key, page]) => {
      const inDegree = inbound.get(key) || 0;
      const score = page.outDegree - inDegree;
      return {
        file: page.file,
        title: page.title,
        outDegree: page.outDegree,
        inDegree,
        score,
        reasons: [`outbound=${page.outDegree}`, `inbound=${inDegree}`, `score=${score}`],
        updated: new Date(page.recency).toISOString()
      };
    })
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
  readBoundary,
  runSemanticTiling,
  stripFencedCodeBlocks,
  tilingCacheFile
};

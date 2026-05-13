#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { readDragonScaleStatus } = require("./lib/dragonscale");
const { ensureDir, pathExists, readJson, readText, writeText } = require("./lib/fs");
const { parseFrontmatter, stringifyFrontmatter } = require("./lib/frontmatter");
const { buildMasterIndex, generateIndexes } = require("./wiki-index");
const { lintVault } = require("./wiki-lint");

const REQUIRED_PATHS = [
  { path: ".raw", type: "directory" },
  { path: ".raw/.manifest.json", type: "file" },
  { path: "wiki", type: "directory" },
  { path: "wiki/index.md", type: "file" },
  { path: "wiki/hot.md", type: "file" },
  { path: "wiki/log.md", type: "file" },
  { path: "wiki/overview.md", type: "file" },
  { path: "wiki/canvases", type: "directory" },
  { path: "_templates", type: "directory" },
  { path: "_attachments", type: "directory" }
];

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(arg);
    }
  }
  return args;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function checkInitialized(vault) {
  const missing = [];
  const present = [];
  for (const item of REQUIRED_PATHS) {
    const target = path.join(vault, item.path);
    const exists = pathExists(target);
    const valid =
      exists &&
      (item.type === "directory" ? fs.statSync(target).isDirectory() : fs.statSync(target).isFile());
    if (valid) present.push(item.path);
    else missing.push(item.path);
  }
  return {
    ok: missing.length === 0,
    present,
    missing
  };
}

function compactLine(line) {
  return String(line || "").replace(/\s+/g, " ").trim();
}

function readHotSummary(vault) {
  const file = path.join(vault, "wiki", "hot.md");
  if (!pathExists(file)) {
    return {
      exists: false,
      file: "wiki/hot.md",
      wordCount: 0,
      summary: ""
    };
  }

  const text = readText(file);
  const parsed = parseFrontmatter(text);
  const body = parsed.body || text;
  const lines = body
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(compactLine)
    .filter((line) => line && !line.startsWith("#"));
  const bullets = lines.filter((line) => line.startsWith("- ")).slice(0, 5);
  const summary = (bullets.length ? bullets : lines.slice(0, 3)).join(" ").slice(0, 500);
  return {
    exists: true,
    file: "wiki/hot.md",
    wordCount: text.split(/\s+/).filter(Boolean).length,
    updated: parsed.data.updated || null,
    summary
  };
}

function readIndexFreshness(vault) {
  const file = path.join(vault, "wiki", "index.md");
  if (!pathExists(file)) {
    return {
      file: "wiki/index.md",
      status: "missing",
      fresh: false
    };
  }

  try {
    const current = readText(file);
    const expected = buildMasterIndex(vault);
    const fresh = current === expected;
    return {
      file: "wiki/index.md",
      status: fresh ? "fresh" : "stale",
      fresh
    };
  } catch (error) {
    return {
      file: "wiki/index.md",
      status: "unknown",
      fresh: false,
      error: error.message
    };
  }
}

function readSemanticTilingState(vault, dragonscaleStatus = readDragonScaleStatus(vault)) {
  const cacheFile = path.join(vault, ".vault-meta", "tiling-cache.json");
  if (pathExists(cacheFile)) {
    try {
      const cache = readJson(cacheFile);
      return {
        source: ".vault-meta/tiling-cache.json",
        status: cache.status || "unknown",
        skipped: String(cache.status || "").startsWith("skipped"),
        pairCount: Number.isInteger(cache.pair_count) ? cache.pair_count : Array.isArray(cache.pairs) ? cache.pairs.length : null,
        reason: cache.reason || null
      };
    } catch (error) {
      return {
        source: ".vault-meta/tiling-cache.json",
        status: "invalid",
        skipped: false,
        reason: error.message
      };
    }
  }

  const thresholdsFile = path.join(vault, ".vault-meta", "tiling-thresholds.json");
  if (pathExists(thresholdsFile)) {
    try {
      const thresholds = readJson(thresholdsFile);
      const semantic = thresholds.semantic_tiling || {};
      return {
        source: ".vault-meta/tiling-thresholds.json",
        status: semantic.status || (semantic.enabled ? "available" : "skipped"),
        skipped: !semantic.enabled || String(semantic.status || "").startsWith("skipped"),
        reason: semantic.reason || null
      };
    } catch (error) {
      return {
        source: ".vault-meta/tiling-thresholds.json",
        status: "invalid",
        skipped: false,
        reason: error.message
      };
    }
  }

  return {
    source: null,
    status: dragonscaleStatus.enabled ? "skipped-no-thresholds" : "skipped-no-dragonscale",
    skipped: true,
    reason: dragonscaleStatus.enabled ? "Semantic tiling thresholds are not present." : "DragonScale is not initialized for this vault."
  };
}

function preflight(vault) {
  const root = path.resolve(vault);
  const dragonscale = readDragonScaleStatus(root);
  return {
    mode: "preflight",
    vault: root,
    initialized: checkInitialized(root),
    hot: readHotSummary(root),
    index: readIndexFreshness(root),
    dragonscale,
    semanticTiling: readSemanticTilingState(root, dragonscale)
  };
}

function sanitizeMessage(message) {
  return compactLine(message).replace(/^[-*]\s+/, "");
}

function appendLogEntry(vault, message) {
  const clean = sanitizeMessage(message);
  const file = path.join(vault, "wiki", "log.md");
  if (!clean) {
    return {
      appended: false,
      file: "wiki/log.md",
      message: ""
    };
  }

  ensureDir(path.dirname(file));
  const header = stringifyFrontmatter(
    { type: "meta", title: "Log", created: today(), updated: today(), tags: [], status: "active" },
    "# Log\n\nChronological record of meaningful vault operations.\n"
  );
  const existing = pathExists(file) ? readText(file).replace(/\s*$/, "\n\n") : `${header}\n`;
  const entry = `## [${today()}] operation | Closeout\n- ${clean}\n`;
  writeText(file, `${existing}${entry}`);
  return {
    appended: true,
    file: "wiki/log.md",
    message: clean
  };
}

function parseRecentLogEntries(text) {
  return [...String(text || "").matchAll(/^## \[(.+?)\] ([^|]+?) \| (.+)$/gm)].map((match) => ({
    date: match[1],
    kind: match[2].trim(),
    title: match[3].trim()
  }));
}

function refreshHotCache(vault, message = "") {
  const logFile = path.join(vault, "wiki", "log.md");
  const hotFile = path.join(vault, "wiki", "hot.md");
  const entries = pathExists(logFile) ? parseRecentLogEntries(readText(logFile)).slice(-8).reverse() : [];
  const recent = entries.length
    ? entries.map((entry) => `- ${entry.date} ${entry.kind}: ${entry.title}`)
    : ["- No log entries available."];
  const clean = sanitizeMessage(message);
  const keyFacts = clean ? [`- ${clean}`] : recent.slice(0, 3);
  const body = [
    "# Recent Context",
    "",
    "Use this page as the session prelude for the vault.",
    "",
    "## Last Updated",
    `${today()} - Operation closeout refreshed this hot cache.`,
    "",
    "## Key Recent Facts",
    ...keyFacts,
    "",
    "## Recent Changes",
    ...recent,
    "",
    "## Active Threads",
    "- Continue from the latest meaningful wiki operation.",
    ""
  ].join("\n");
  writeText(
    hotFile,
    stringifyFrontmatter(
      { type: "meta", title: "Hot Cache", created: today(), updated: today(), tags: [], status: "active" },
      body
    )
  );
  return {
    file: "wiki/hot.md",
    recentCount: entries.length,
    wordCount: readText(hotFile).split(/\s+/).filter(Boolean).length
  };
}

function summarizeLint(lint) {
  return {
    ok: lint.ok,
    findings: lint.findings.length,
    errors: lint.findings.filter((finding) => finding.severity === "error").length,
    warnings: lint.findings.filter((finding) => finding.severity === "warning").length,
    skipped: (lint.skipped || []).length
  };
}

function closeout(vault, options = {}) {
  const root = path.resolve(vault);
  const dragonscaleBefore = readDragonScaleStatus(root);
  const indexes = generateIndexes(root);
  const log = appendLogEntry(root, options.message || "");
  const hot = refreshHotCache(root, options.message || "");
  const lint = lintVault(root);
  const dragonscaleAfter = readDragonScaleStatus(root);
  return {
    mode: "closeout",
    ok: lint.ok,
    vault: root,
    indexesWritten: indexes.size,
    log,
    hot,
    lint: summarizeLint(lint),
    dragonscale: {
      enabled: dragonscaleAfter.enabled,
      nextAddressBefore: dragonscaleBefore.nextAddress,
      nextAddressAfter: dragonscaleAfter.nextAddress
    }
  };
}

function usage() {
  return [
    "Usage:",
    "  node scripts/wiki-operation.js --vault <absolute-path> preflight",
    "  node scripts/wiki-operation.js --vault <absolute-path> closeout [--message \"summary\"]"
  ].join("\n");
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.vault || args._.length === 0) {
    console.error(usage());
    return 2;
  }

  try {
    const root = path.resolve(args.vault);
    const command = args._[0];
    if (command === "preflight") {
      console.log(JSON.stringify(preflight(root), null, 2));
      return 0;
    }
    if (command === "closeout") {
      const result = closeout(root, { message: args.message || "" });
      console.log(JSON.stringify(result, null, 2));
      return result.ok ? 0 : 1;
    }
    console.error(usage());
    return 2;
  } catch (error) {
    console.error(error.stack || error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { preflight, closeout, parseArgs, readSemanticTilingState };

#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { ensureDir, readJson, writeText } = require("./lib/fs");
const { preflight } = require("./wiki-operation");
const { lintVault } = require("./wiki-lint");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      args.json = true;
      continue;
    }
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`Missing value for --${key}.`);
      }
      args[key] = value;
      i += 1;
    }
  }
  return args;
}

function toPosix(value) {
  return value.replace(/\\/g, "/");
}

function rel(root, file) {
  return toPosix(path.relative(root, file));
}

function walkFiles(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(full, predicate));
    else if (entry.isFile() && predicate(full)) files.push(full);
  }
  return files.sort();
}

function summarizeLint(lint) {
  return {
    ok: lint.ok,
    errors: lint.findings.filter((finding) => finding.severity === "error").length,
    warnings: lint.findings.filter((finding) => finding.severity === "warning").length,
    findings: lint.findings.length,
    skipped: (lint.skipped || []).length
  };
}

function resolveCanvasNodeFile(root, nodeFile) {
  const value = String(nodeFile || "").trim();
  if (!value) return { ok: false, reason: "missing-file-field", relative: "" };
  if (path.isAbsolute(value) || /^[A-Za-z]:/.test(value)) {
    return { ok: false, reason: "absolute", relative: toPosix(value) };
  }

  const target = path.resolve(root, value);
  const relative = rel(root, target);
  if (relative.startsWith("../") || relative === ".." || path.isAbsolute(relative)) {
    return { ok: false, reason: "outside-vault", relative };
  }
  if (!fs.existsSync(target)) {
    return { ok: false, reason: "missing", relative };
  }
  return { ok: true, reason: null, relative };
}

function canvasHealth(vault) {
  const root = path.resolve(vault);
  const wikiRoot = path.join(root, "wiki");
  const canvasFiles = walkFiles(wikiRoot, (file) => file.endsWith(".canvas"));
  const brokenReferences = [];
  let nodeCount = 0;
  let fileNodeCount = 0;

  for (const canvasFile of canvasFiles) {
    let parsed;
    try {
      parsed = readJson(canvasFile);
    } catch (error) {
      brokenReferences.push({
        canvas: rel(root, canvasFile),
        nodeId: null,
        file: "",
        reason: `invalid-json: ${error.message}`
      });
      continue;
    }
    const nodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
    nodeCount += nodes.length;
    for (const node of nodes) {
      if (!node || node.type !== "file") continue;
      fileNodeCount += 1;
      const resolved = resolveCanvasNodeFile(root, node.file);
      if (!resolved.ok) {
        brokenReferences.push({
          canvas: rel(root, canvasFile),
          nodeId: node.id || null,
          file: resolved.relative || String(node.file || ""),
          reason: resolved.reason
        });
      }
    }
  }

  return {
    fileCount: canvasFiles.length,
    nodeCount,
    fileNodeCount,
    brokenReferences
  };
}

function followupStatus(vault) {
  const helper = path.join(__dirname, "wiki-followups.js");
  if (!fs.existsSync(helper)) {
    return {
      status: "not_available",
      count: null,
      reason: "Durable follow-up collector is planned for Goal 13."
    };
  }
  try {
    const { collectFollowups } = require(helper);
    const result = collectFollowups(vault);
    const active = result.counts.open + result.counts.blocked;
    return {
      status: active > 0 ? "warning" : "ok",
      count: result.counts.total,
      counts: result.counts,
      reason: active > 0
        ? `${result.counts.open} open, ${result.counts.blocked} blocked, ${result.counts.completed} completed`
        : "No durable follow-ups found."
    };
  } catch (error) {
    return {
      status: "error",
      count: null,
      reason: error.message
    };
  }
}

function dashboardStatus({ initialized, lint, canvas, index }) {
  if (!initialized.ok || lint.errors > 0) return "error";
  if (lint.warnings > 0 || canvas.brokenReferences.length > 0 || index.status === "stale") return "warning";
  return "ok";
}

function buildDashboard(vault) {
  const root = path.resolve(vault);
  const preflightResult = preflight(root);
  const lint = summarizeLint(lintVault(root));
  const canvas = canvasHealth(root);
  const followups = followupStatus(root);
  const status = dashboardStatus({
    initialized: preflightResult.initialized,
    lint,
    canvas,
    index: preflightResult.index
  });

  return {
    mode: "dashboard",
    generatedAt: new Date().toISOString(),
    vault: root,
    title: inferTitle(root),
    summary: {
      status
    },
    initialized: preflightResult.initialized,
    hot: preflightResult.hot,
    index: preflightResult.index,
    lint,
    dragonscale: preflightResult.dragonscale,
    semanticTiling: preflightResult.semanticTiling,
    canvas,
    followups
  };
}

function inferTitle(vault) {
  const overview = path.join(vault, "wiki", "overview.md");
  if (!fs.existsSync(overview)) return path.basename(vault);
  const text = fs.readFileSync(overview, "utf8");
  const heading = text.match(/^#\s+(.+)$/m);
  return heading ? heading[1].trim() : path.basename(vault);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function statusClass(value) {
  if (value === "ok" || value === "fresh" || value === true) return "ok";
  if (String(value || "").startsWith("skipped") || value === "not_available") return "skip";
  if (value === "warning" || value === "stale") return "warn";
  return "error";
}

function row(label, value, detail = "") {
  return `<tr><th>${escapeHtml(label)}</th><td><span class="pill ${statusClass(value)}">${escapeHtml(value)}</span></td><td>${escapeHtml(detail)}</td></tr>`;
}

function renderHtml(data) {
  const broken = data.canvas.brokenReferences.length
    ? data.canvas.brokenReferences.map((item) => `<li>${escapeHtml(item.canvas)}: ${escapeHtml(item.file)} (${escapeHtml(item.reason)})</li>`).join("")
    : "<li>No broken canvas file references.</li>";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Vault Health - ${escapeHtml(data.title)}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 32px; color: #1f2937; background: #f8fafc; }
    main { max-width: 980px; margin: 0 auto; }
    h1 { margin: 0 0 8px; font-size: 32px; }
    h2 { margin-top: 28px; font-size: 18px; }
    table { width: 100%; border-collapse: collapse; background: white; border: 1px solid #d8dee8; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #e5e7eb; text-align: left; vertical-align: top; }
    th { width: 180px; color: #475569; }
    .pill { display: inline-block; min-width: 72px; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 12px; text-transform: uppercase; }
    .ok { background: #dcfce7; color: #166534; }
    .warn { background: #fef3c7; color: #92400e; }
    .error { background: #fee2e2; color: #991b1b; }
    .skip { background: #e0f2fe; color: #075985; }
    code { background: #e5e7eb; padding: 2px 4px; border-radius: 4px; }
    ul { background: white; border: 1px solid #d8dee8; padding: 14px 28px; }
  </style>
</head>
<body>
  <main>
    <h1>Vault Health</h1>
    <p><strong>${escapeHtml(data.title)}</strong> · <code>${escapeHtml(data.vault)}</code></p>
    <table>
      ${row("Overall", data.summary.status, data.generatedAt)}
      ${row("Initialized", data.initialized.ok, data.initialized.missing.length ? `Missing: ${data.initialized.missing.join(", ")}` : "All required paths present")}
      ${row("Index", data.index.status, data.index.file)}
      ${row("Lint", data.lint.errors > 0 ? "error" : data.lint.warnings > 0 ? "warning" : "ok", `${data.lint.errors} errors, ${data.lint.warnings} warnings, ${data.lint.skipped} skipped`)}
      ${row("DragonScale", data.dragonscale.enabled ? "ok" : "skipped", data.dragonscale.nextAddress || "not initialized")}
      ${row("Semantic Tiling", data.semanticTiling.status, data.semanticTiling.reason || "")}
      ${row("Canvas", data.canvas.brokenReferences.length ? "warning" : "ok", `${data.canvas.fileCount} canvas files, ${data.canvas.fileNodeCount} file nodes`)}
      ${row("Follow-ups", data.followups.status, data.followups.reason || "")}
    </table>
    <h2>Hot Cache</h2>
    <p>${escapeHtml(data.hot.summary || "No hot cache summary available.")}</p>
    <h2>Canvas Warnings</h2>
    <ul>${broken}</ul>
  </main>
</body>
</html>
`;
}

function writeHtml(file, data) {
  const target = path.resolve(file);
  ensureDir(path.dirname(target));
  writeText(target, renderHtml(data));
  return target;
}

function usage() {
  return "Usage: node scripts/wiki-dashboard.js --vault <absolute-path> [--html <output.html>] [--json]";
}

function main(argv = process.argv.slice(2)) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (!args.vault) {
    console.error(usage());
    return 2;
  }

  try {
    const result = buildDashboard(args.vault);
    if (args.html) {
      result.html = writeHtml(args.html, result);
    }
    console.log(JSON.stringify(result, null, 2));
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
  buildDashboard,
  canvasHealth,
  parseArgs,
  renderHtml
};

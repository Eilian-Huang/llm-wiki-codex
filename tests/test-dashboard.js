"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { initVault } = require("../scripts/wiki-init");
const { generateIndexes } = require("../scripts/wiki-index");

const REPO_ROOT = path.resolve(__dirname, "..");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-dashboard-"));
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

function snapshotTree(root) {
  const entries = [];
  function walk(current) {
    if (!fs.existsSync(current)) return;
    const stat = fs.statSync(current);
    const relative = path.relative(root, current).replace(/\\/g, "/") || ".";
    if (stat.isDirectory()) {
      entries.push({ type: "dir", relative });
      for (const name of fs.readdirSync(current).sort()) walk(path.join(current, name));
      return;
    }
    entries.push({ type: "file", relative, text: read(current) });
  }
  walk(root);
  return entries;
}

function runDashboard(vault, ...args) {
  return spawnSync(
    process.execPath,
    [path.join(REPO_ROOT, "scripts", "wiki-dashboard.js"), "--vault", vault, ...args],
    { encoding: "utf8" }
  );
}

test("dashboard emits read-only JSON and optional standalone HTML", () => {
  const vault = tempDir();
  const outputDir = tempDir();
  const html = path.join(outputDir, "vault-health.html");
  initVault(vault, "Dashboard Wiki", { dragonscale: true });
  generateIndexes(vault);

  const before = snapshotTree(vault);
  const result = runDashboard(vault, "--html", html);
  const after = snapshotTree(vault);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(after, before);
  assert.equal(fs.existsSync(html), true);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.mode, "dashboard");
  assert.equal(payload.initialized.ok, true);
  assert.equal(payload.summary.status, "ok");
  assert.equal(payload.hot.exists, true);
  assert.equal(payload.index.status, "fresh");
  assert.equal(payload.lint.errors, 0);
  assert.equal(payload.dragonscale.enabled, true);
  assert.match(payload.semanticTiling.status, /^skipped/);
  assert.equal(payload.canvas.fileCount > 0, true);
  assert.deepEqual(payload.canvas.brokenReferences, []);
  assert.equal(payload.followups.status, "ok");
  assert.equal(payload.followups.count, 0);

  const htmlText = read(html);
  assert.match(htmlText, /<!doctype html>/i);
  assert.match(htmlText, /Vault Health/);
  assert.match(htmlText, /Dashboard Wiki/);
});

test("dashboard surfaces broken canvas references and lint warnings", () => {
  const vault = tempDir();
  initVault(vault, "Broken Dashboard Wiki", { dragonscale: true });
  write(
    path.join(vault, "wiki", "canvases", "broken.canvas"),
    `${JSON.stringify({
      nodes: [
        {
          id: "missing-file",
          type: "file",
          file: "wiki/reports/missing.md",
          x: 0,
          y: 0,
          width: 300,
          height: 200
        }
      ],
      edges: []
    }, null, 2)}\n`
  );
  fs.appendFileSync(path.join(vault, "wiki", "index.md"), "\nStale line.\n", "utf8");

  const result = runDashboard(vault);
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.summary.status, "warning");
  assert.equal(payload.index.status, "stale");
  assert.equal(payload.lint.warnings > 0, true);
  assert.equal(payload.canvas.fileCount >= 1, true);
  assert.deepEqual(payload.canvas.brokenReferences, [
    {
      canvas: "wiki/canvases/broken.canvas",
      nodeId: "missing-file",
      file: "wiki/reports/missing.md",
      reason: "missing"
    }
  ]);
});

test("dashboard reports missing initialization without creating vault files", () => {
  const vault = tempDir();
  write(path.join(vault, "wiki", "hot.md"), "# Recent Context\n\nPartial vault.\n");

  const before = snapshotTree(vault);
  const result = runDashboard(vault);
  const after = snapshotTree(vault);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(after, before);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.summary.status, "error");
  assert.equal(payload.initialized.ok, false);
  assert.equal(payload.initialized.missing.includes(".raw/.manifest.json"), true);
  assert.equal(payload.lint.errors > 0, true);
  assert.equal(payload.followups.status, "ok");
  assert.equal(payload.followups.count, 0);
});

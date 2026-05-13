"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const { initVault } = require("../scripts/wiki-init");
const { generateIndexes } = require("../scripts/wiki-index");

const REPO_ROOT = path.join(__dirname, "..");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-operation-"));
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

function runCli(vault, ...args) {
  return spawnSync(process.execPath, [path.join(REPO_ROOT, "scripts", "wiki-operation.js"), "--vault", vault, ...args], {
    encoding: "utf8"
  });
}

test("preflight is read-only and reports hot, index, DragonScale, and tiling state", () => {
  const vault = tempDir();
  initVault(vault, "Operation Wiki", { dragonscale: true });
  generateIndexes(vault);

  const before = snapshotTree(vault);
  const result = runCli(vault, "preflight");
  const after = snapshotTree(vault);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(after, before);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.mode, "preflight");
  assert.equal(payload.initialized.ok, true);
  assert.equal(payload.hot.exists, true);
  assert.equal(payload.index.status, "fresh");
  assert.equal(payload.dragonscale.enabled, true);
  assert.equal(payload.semanticTiling.status, "skipped");
});

test("preflight reports missing initialization without creating vault files", () => {
  const vault = tempDir();
  write(path.join(vault, "wiki", "hot.md"), "# Recent Context\n\nPartial vault.\n");

  const before = snapshotTree(vault);
  const result = runCli(vault, "preflight");
  const after = snapshotTree(vault);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(after, before);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.initialized.ok, false);
  assert.equal(payload.initialized.missing.includes(".raw/.manifest.json"), true);
  assert.equal(payload.index.status, "missing");
  assert.equal(payload.dragonscale.enabled, false);
});

test("closeout refreshes indexes, log, hot cache, and lint without touching raw or DragonScale counters", () => {
  const vault = tempDir();
  initVault(vault, "Closeout Wiki", { dragonscale: true });
  const manifestFile = path.join(vault, ".raw", ".manifest.json");
  const counterFile = path.join(vault, ".vault-meta", "address-counter.txt");
  const manifestBefore = read(manifestFile);
  const counterBefore = read(counterFile);

  const result = runCli(vault, "closeout", "--message", "Reviewed canvas media support.");
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.mode, "closeout");
  assert.equal(payload.log.appended, true);
  assert.equal(payload.lint.ok, true);
  assert.equal(payload.dragonscale.nextAddressBefore, payload.dragonscale.nextAddressAfter);
  assert.equal(read(manifestFile), manifestBefore);
  assert.equal(read(counterFile), counterBefore);

  assert.match(read(path.join(vault, "wiki", "log.md")), /Reviewed canvas media support/);
  assert.match(read(path.join(vault, "wiki", "hot.md")), /Reviewed canvas media support/);
  assert.match(read(path.join(vault, "wiki", "index.md")), /## sources/);
});

test("closeout without a message does not append a log entry", () => {
  const vault = tempDir();
  initVault(vault, "Quiet Closeout Wiki", { dragonscale: true });
  const beforeLog = read(path.join(vault, "wiki", "log.md"));

  const result = runCli(vault, "closeout");
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.log.appended, false);
  assert.equal(read(path.join(vault, "wiki", "log.md")), beforeLog);
});

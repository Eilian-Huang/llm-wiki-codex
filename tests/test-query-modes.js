"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { initVault } = require("../scripts/wiki-init");
const { planQuery } = require("../scripts/wiki-query");

const REPO_ROOT = path.resolve(__dirname, "..");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-query-"));
}

function runCli(vault, ...args) {
  return spawnSync(process.execPath, [path.join(REPO_ROOT, "scripts", "wiki-query.js"), "--vault", vault, ...args], {
    encoding: "utf8"
  });
}

test("query mode plans are read-only and preserve save-offer semantics", () => {
  const vault = tempDir();
  initVault(vault, "Query Mode Wiki", { dragonscale: true });
  const beforeQuestions = fs.readdirSync(path.join(vault, "wiki", "questions")).sort();

  const quick = planQuery(vault, { question: "What do we know about creatine?", mode: "quick" });
  assert.equal(quick.mode, "quick");
  assert.equal(quick.writes, false);
  assert.equal(quick.savePolicy, "offer");
  assert.deepEqual(quick.readPlan, ["wiki/hot.md", "wiki/index.md"]);

  const standard = planQuery(vault, { question: "What do we know about creatine?", mode: "standard" });
  assert.equal(standard.mode, "standard");
  assert.ok(standard.readPlan.includes("relevant sub-indexes"));
  assert.ok(standard.readPlan.includes("targeted compiled pages"));

  const deep = planQuery(vault, { question: "What do we know about creatine?", mode: "deep" });
  assert.equal(deep.mode, "deep");
  assert.ok(deep.readPlan.includes("cross-reference traversal"));
  assert.ok(deep.notes.some((note) => note.includes("suggest research")));
  assert.deepEqual(fs.readdirSync(path.join(vault, "wiki", "questions")).sort(), beforeQuestions);
});

test("query mode CLI exposes mode planning without adding an ordinary write path", () => {
  const vault = tempDir();
  initVault(vault, "Query Mode CLI Wiki");

  const result = runCli(vault, "plan", "--question", "What is tracked?", "--mode", "deep", "--json");
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.mode, "deep");
  assert.equal(payload.writes, false);
  assert.equal(payload.savePolicy, "offer");
  assert.ok(payload.readPlan.includes("cross-reference traversal"));
  assert.deepEqual(fs.readdirSync(path.join(vault, "wiki", "questions")).sort(), ["_index.md"]);

  const invalid = runCli(vault, "plan", "--question", "What is tracked?", "--mode", "exhaustive", "--json");
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /mode must be one of/i);
});

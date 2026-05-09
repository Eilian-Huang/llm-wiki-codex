"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { initVault } = require("../scripts/wiki-init");

const REPO_ROOT = path.resolve(__dirname, "..");

function read(file) {
  return fs.readFileSync(path.join(REPO_ROOT, file), "utf8");
}

function listFiles(root, predicate = () => true) {
  const base = path.join(REPO_ROOT, root);
  const files = [];
  if (!fs.existsSync(base)) return files;
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    const rel = path.join(root, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(rel, predicate));
    } else if (predicate(rel)) {
      files.push(rel);
    }
  }
  return files.sort();
}

test("active product contract does not reintroduce forbidden query or setup surfaces", () => {
  const activeFiles = [
    "README.md",
    "AGENTS.md",
    "docs/spec.md",
    "docs/install-guide.md",
    ".codex-plugin/plugin.json",
    ...listFiles("skills", (file) => file.endsWith(".md")),
  ].filter((file) => fs.existsSync(path.join(REPO_ROOT, file)));

  for (const file of activeFiles) {
    const text = read(file);
    assert.equal(text.includes("/wiki scaffold"), false, file);
    assert.equal(text.includes("SCAFFOLD"), false, file);
    assert.equal(text.includes("--save"), false, file);
    assert.equal(text.includes("--no-save"), false, file);
  }
});

test("wiki-query helper has no ordinary query write path", () => {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-contract-"));
  initVault(vault, "Contract Wiki");
  const questionsDir = path.join(vault, "wiki", "questions");
  const before = fs.readdirSync(questionsDir).sort();

  const result = spawnSync(
    process.execPath,
    [path.join(REPO_ROOT, "scripts", "wiki-query.js"), "--vault", vault, "query", "--question", "What is tracked?"],
    { encoding: "utf8" }
  );

  assert.equal(result.status, 2);
  assert.match(result.stderr, /Usage: node scripts\/wiki-query\.js/);
  assert.deepEqual(fs.readdirSync(questionsDir).sort(), before);
});

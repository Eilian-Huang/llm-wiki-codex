"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initVault } = require("../scripts/wiki-init");

const FIXTURE_ROOT = path.join(__dirname, "fixtures", "init-vault-snapshots");
const SNAPSHOT_FILES = [
  "AGENTS.md",
  "wiki/getting-started.md",
  "wiki/meta/dashboard.base",
  "wiki/meta/dashboard.md",
  "wiki/canvases/main.canvas",
  "wiki/Wiki Map.canvas",
  "_templates/source.md",
  "_templates/concept.md",
  "_templates/question.md",
  "_templates/entity.md",
  "_templates/comparison.md",
  "_templates/report.md",
  ".obsidian/graph.json",
  ".obsidian/app.json",
  ".obsidian/appearance.json",
  ".obsidian/core-plugins.json",
  ".obsidian/snippets/vault-colors.css"
];

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-init-snapshots-"));
}

function fixturePath(relativePath) {
  return path.join(FIXTURE_ROOT, ...relativePath.split("/"));
}

function vaultPath(vault, relativePath) {
  return path.join(vault, ...relativePath.split("/"));
}

function readNormalized(file) {
  return fs
    .readFileSync(file, "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, "<DATE>");
}

test("init generated templates and starter assets match golden snapshots", () => {
  const vault = tempDir();
  initVault(vault, "Golden Wiki");

  for (const relativePath of SNAPSHOT_FILES) {
    const expectedFile = fixturePath(relativePath);
    const actualFile = vaultPath(vault, relativePath);

    assert.equal(fs.existsSync(expectedFile), true, `missing fixture for ${relativePath}`);
    assert.equal(fs.existsSync(actualFile), true, `missing generated file ${relativePath}`);
    assert.equal(readNormalized(actualFile), readNormalized(expectedFile), relativePath);
  }
});

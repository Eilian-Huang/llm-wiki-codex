"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initVault } = require("../scripts/wiki-init");
const { generateIndexes } = require("../scripts/wiki-index");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-index-"));
}

test("index generation is byte-stable", () => {
  const vault = tempDir();
  initVault(vault, "Golden Wiki");
  const concept = path.join(vault, "wiki/concepts/Creatine.md");
  fs.writeFileSync(
    concept,
    `---\ntype: concept\ntitle: "Creatine"\ncreated: 2026-05-07\nupdated: 2026-05-07\ntags: [nutrition, supplement]\nsummary: "Creatine overview."\nprovenance:\n  raw:\n    - ".raw/articles/source.md"\n---\n# Creatine\n\nCreatine supports repeated high-intensity efforts.\n`,
    "utf8"
  );
  generateIndexes(vault);
  const first = fs.readFileSync(path.join(vault, "wiki/index.md"), "utf8");
  generateIndexes(vault);
  const second = fs.readFileSync(path.join(vault, "wiki/index.md"), "utf8");
  assert.equal(second, first);
  assert.equal(first.endsWith("\n\n"), false);
  assert.match(first, /\| \[Creatine\.md\]\(concepts\/Creatine\.md\) \| Creatine overview\. \| nutrition, supplement \| 2026-05-07 \|/);
});

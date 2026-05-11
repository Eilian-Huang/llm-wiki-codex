"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initVault, WIKI_DIRS } = require("../scripts/wiki-init");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-init-"));
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

test("init creates required vault-local structure", () => {
  const vault = tempDir();
  initVault(vault, "Nutrition Wiki");

  for (const dir of [".raw/articles", ".raw/images", ".raw/papers", ".raw/repos", ".raw/notes", ".raw/data", "_templates", "_attachments", ".obsidian", "wiki"]) {
    assert.equal(fs.statSync(path.join(vault, dir)).isDirectory(), true, dir);
  }
  for (const dir of WIKI_DIRS) {
    assert.equal(fs.statSync(path.join(vault, "wiki", dir)).isDirectory(), true, dir);
  }
  for (const file of [
    "AGENTS.md",
    "wiki/index.md",
    "wiki/hot.md",
    "wiki/log.md",
    "wiki/overview.md",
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
  ]) {
    assert.equal(fs.statSync(path.join(vault, file)).isFile(), true, file);
  }
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8")), { version: 1, sources: [] });
  assert.ok(fs.readFileSync(path.join(vault, "AGENTS.md"), "utf8").includes("LLM Wiki Codex Vault Protocol"));
  assert.ok(fs.readFileSync(path.join(vault, "wiki/getting-started.md"), "utf8").includes("Three-Step Quick Start"));
  assert.ok(fs.readFileSync(path.join(vault, "wiki/meta/dashboard.md"), "utf8").includes("[dashboard.base](dashboard.base)"));
  assert.ok(fs.readFileSync(path.join(vault, "wiki/meta/dashboard.base"), "utf8").includes("Recent Activity"));
  assert.ok(fs.readFileSync(path.join(vault, "_templates/source.md"), "utf8").includes("## Key Claims"));
  assert.ok(fs.readFileSync(path.join(vault, "_templates/concept.md"), "utf8").includes("## How It Works"));
  assert.ok(fs.readFileSync(path.join(vault, "_templates/question.md"), "utf8").includes("## Related Questions"));
  assert.ok(fs.readFileSync(path.join(vault, "_templates/entity.md"), "utf8").includes("## Key Facts"));
  assert.ok(fs.readFileSync(path.join(vault, "_templates/comparison.md"), "utf8").includes("| Dimension | Subject A | Subject B |"));
  assert.deepEqual(Object.keys(readJson(path.join(vault, ".obsidian/graph.json"))).includes("colorGroups"), true);
  assert.deepEqual(readJson(path.join(vault, ".obsidian/app.json")).userIgnoreFilters.includes("_templates/"), true);
  assert.deepEqual(readJson(path.join(vault, ".obsidian/appearance.json")).enabledCssSnippets.includes("vault-colors"), true);
  assert.deepEqual(readJson(path.join(vault, ".obsidian/core-plugins.json")).canvas, true);
  assert.deepEqual(readJson(path.join(vault, ".obsidian/core-plugins.json")).bases, true);
  assert.ok(fs.readFileSync(path.join(vault, ".obsidian/snippets/vault-colors.css"), "utf8").includes("--wiki-1"));
  assert.deepEqual(Array.isArray(readJson(path.join(vault, "wiki/canvases/main.canvas")).nodes), true);
  assert.deepEqual(Array.isArray(readJson(path.join(vault, "wiki/Wiki Map.canvas")).nodes), true);
});

test("init does not overwrite existing files", () => {
  const vault = tempDir();
  fs.mkdirSync(path.join(vault, "wiki"), { recursive: true });
  fs.writeFileSync(path.join(vault, "wiki/hot.md"), "KEEP\n", "utf8");
  fs.mkdirSync(path.join(vault, ".obsidian", "snippets"), { recursive: true });
  fs.writeFileSync(path.join(vault, "wiki", "Wiki Map.canvas"), "{\"nodes\":[{\"id\":\"keep\"}],\"edges\":[]}\n", "utf8");
  fs.writeFileSync(path.join(vault, ".obsidian", "snippets", "vault-colors.css"), "KEEP CSS\n", "utf8");
  initVault(vault, "Nutrition Wiki");
  assert.equal(fs.readFileSync(path.join(vault, "wiki/hot.md"), "utf8"), "KEEP\n");
  assert.equal(fs.readFileSync(path.join(vault, "wiki", "Wiki Map.canvas"), "utf8"), "{\"nodes\":[{\"id\":\"keep\"}],\"edges\":[]}\n");
  assert.equal(fs.readFileSync(path.join(vault, ".obsidian", "snippets", "vault-colors.css"), "utf8"), "KEEP CSS\n");
});

test("init can explicitly provision DragonScale metadata", () => {
  const vault = tempDir();
  initVault(vault, "Nutrition Wiki", { dragonscale: true });

  assert.equal(fs.statSync(path.join(vault, ".vault-meta")).isDirectory(), true);
  assert.equal(fs.readFileSync(path.join(vault, ".vault-meta", "address-counter.txt"), "utf8"), "1\n");
  assert.equal(fs.readFileSync(path.join(vault, ".vault-meta", "legacy-pages.txt"), "utf8"), "");

  const thresholds = readJson(path.join(vault, ".vault-meta", "tiling-thresholds.json"));
  assert.equal(thresholds.semantic_tiling.status, "skipped");
});

test("cli provisions DragonScale metadata by default", () => {
  const vault = tempDir();
  const result = childProcess.spawnSync(
    process.execPath,
    [path.join(__dirname, "..", "scripts", "wiki-init.js"), "--vault", vault, "--title", "CLI Wiki"],
    { encoding: "utf8" }
  );

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(fs.statSync(path.join(vault, ".vault-meta")).isDirectory(), true);
  assert.equal(fs.readFileSync(path.join(vault, ".vault-meta", "address-counter.txt"), "utf8"), "1\n");
});

test("cli --no-dragonscale preserves V1-style init behavior", () => {
  const vault = tempDir();
  const result = childProcess.spawnSync(
    process.execPath,
    [path.join(__dirname, "..", "scripts", "wiki-init.js"), "--vault", vault, "--title", "CLI Wiki", "--no-dragonscale"],
    { encoding: "utf8" }
  );

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(fs.existsSync(path.join(vault, ".vault-meta")), false);
});

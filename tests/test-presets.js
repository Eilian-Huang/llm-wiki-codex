"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initVault } = require("../scripts/wiki-init");
const { generateIndexes } = require("../scripts/wiki-index");
const { lintVault } = require("../scripts/wiki-lint");

const REPO_ROOT = path.resolve(__dirname, "..");
const FIXTURE_ROOT = path.join(REPO_ROOT, "tests", "fixtures", "init-preset-snapshots");
const PRESET_SNAPSHOT_FILES = {
  research: [
    "wiki/meta/presets/research.md",
    "_templates/research-evidence.md",
    "_templates/research-lane-packet.md"
  ],
  repo: [
    "wiki/meta/presets/repo.md",
    "_templates/repo-map.md",
    "_templates/repo-decision.md"
  ]
};

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-presets-"));
}

function readNormalized(file) {
  return fs
    .readFileSync(file, "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, "<DATE>");
}

function fixturePath(preset, relativePath) {
  return path.join(FIXTURE_ROOT, preset, ...relativePath.split("/"));
}

function vaultPath(vault, relativePath) {
  return path.join(vault, ...relativePath.split("/"));
}

function assertPresetSnapshot(vault, preset) {
  for (const relativePath of PRESET_SNAPSHOT_FILES[preset]) {
    assert.equal(fs.existsSync(vaultPath(vault, relativePath)), true, `missing generated ${relativePath}`);
    assert.equal(readNormalized(vaultPath(vault, relativePath)), readNormalized(fixturePath(preset, relativePath)), relativePath);
  }
}

function forbiddenPresetFiles(vault) {
  return [
    "CLAUDE.md",
    "GEMINI.md",
    ".windsurf",
    ".claude-plugin"
  ].filter((relativePath) => fs.existsSync(vaultPath(vault, relativePath)));
}

test("research preset adds only optional research onboarding assets and lints cleanly", () => {
  const vault = tempDir();
  initVault(vault, "Research Wiki", { dragonscale: true, preset: "research" });
  generateIndexes(vault);

  assertPresetSnapshot(vault, "research");
  assert.equal(fs.statSync(vaultPath(vault, ".raw/papers/literature")).isDirectory(), true);
  assert.equal(fs.statSync(vaultPath(vault, ".raw/data/datasets")).isDirectory(), true);
  assert.deepEqual(forbiddenPresetFiles(vault), []);

  const lint = lintVault(vault);
  assert.equal(lint.ok, true, JSON.stringify(lint.findings, null, 2));
});

test("repo preset adds repository onboarding assets through the init command", () => {
  const vault = tempDir();
  const result = childProcess.spawnSync(
    process.execPath,
    [
      path.join(REPO_ROOT, "scripts", "wiki-init.js"),
      "--vault",
      vault,
      "--title",
      "Repository Wiki",
      "--preset",
      "repo",
      "--no-dragonscale"
    ],
    { encoding: "utf8" }
  );
  assert.equal(result.status, 0, result.stderr || result.stdout);
  generateIndexes(vault);

  assertPresetSnapshot(vault, "repo");
  assert.equal(fs.statSync(vaultPath(vault, ".raw/repos/snapshots")).isDirectory(), true);
  assert.equal(fs.statSync(vaultPath(vault, ".raw/repos/patches")).isDirectory(), true);
  assert.deepEqual(forbiddenPresetFiles(vault), []);

  const lint = lintVault(vault);
  assert.equal(lint.ok, true, JSON.stringify(lint.findings, null, 2));
});

test("invalid preset names fail clearly without creating a vault shape", () => {
  const vault = tempDir();
  const result = childProcess.spawnSync(
    process.execPath,
    [
      path.join(REPO_ROOT, "scripts", "wiki-init.js"),
      "--vault",
      vault,
      "--title",
      "Bad Preset Wiki",
      "--preset",
      "business"
    ],
    { encoding: "utf8" }
  );

  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown preset: business/);
  assert.equal(fs.existsSync(vaultPath(vault, "wiki", "meta", "presets")), false);
});

test("preset reference documents scope without adding a new public command", () => {
  const reference = fs.readFileSync(path.join(REPO_ROOT, "skills", "wiki", "references", "presets.md"), "utf8");
  const commands = fs.readFileSync(path.join(REPO_ROOT, "skills", "wiki", "references", "commands.md"), "utf8");
  const router = fs.readFileSync(path.join(REPO_ROOT, "skills", "wiki", "SKILL.md"), "utf8");

  assert.match(reference, /research/);
  assert.match(reference, /repo/);
  assert.match(reference, /wiki-init\.js --vault <absolute-path> --title "<title>" --preset research/);
  assert.match(reference, /Do not use presets to add new public commands/);
  assert.match(commands, /\/wiki init --wiki <name> \[--preset research\|repo\]/);
  assert.match(router, /references\/presets\.md/);
});

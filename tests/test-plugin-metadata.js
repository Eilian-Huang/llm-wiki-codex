"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const REPO_ROOT = path.resolve(__dirname, "..");
const PLUGIN_FILE = path.join(REPO_ROOT, ".codex-plugin", "plugin.json");
const GUIDE_FILE = path.join(REPO_ROOT, "docs", "codex-goals-and-automations.md");

function read(relativePath) {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
}

test("Codex plugin metadata exposes the expected package fields", () => {
  const plugin = JSON.parse(fs.readFileSync(PLUGIN_FILE, "utf8"));

  assert.equal(plugin.name, "llm-wiki-codex");
  assert.equal(plugin.display_name, "LLM Wiki Codex");
  assert.match(plugin.version, /^\d+\.\d+\.\d+$/);
  assert.match(plugin.description, /Codex-native/);
  assert.equal(plugin.license, "MIT");
  assert.equal(plugin.skills, "./skills/");
  assert.ok(plugin.keywords.includes("obsidian"));
  assert.ok(plugin.keywords.includes("wiki"));
  assert.ok(plugin.keywords.includes("vault"));

  assert.equal(plugin.interface.displayName, "LLM Wiki Codex");
  assert.equal(plugin.interface.category, "Productivity");
  assert.deepEqual(plugin.interface.capabilities, ["Read", "Write", "Interactive"]);
  assert.ok(plugin.interface.defaultPrompt.every((prompt) => prompt.startsWith("/wiki")));
  assert.match(plugin.interface.brandColor, /^#[0-9A-Fa-f]{6}$/);
  assert.doesNotMatch(JSON.stringify(plugin), /claude-plugin|windsurf|GEMINI|CLAUDE/);
});

test("Codex goals and automation guide is opt-in and copy-ready", () => {
  const guide = fs.readFileSync(GUIDE_FILE, "utf8");

  assert.match(guide, /optional/i);
  assert.match(guide, /must not be created during install or init/i);
  assert.match(guide, /\.omx\/plans\/2026-05-15-codex-native-gap-optimization-goal-plan\.md/);
  assert.match(guide, /recurring vault lint reminder/i);
  assert.match(guide, /weekly follow-up review/i);
  assert.match(guide, /scheduled research planning prompt/i);
  assert.match(guide, /Objective:/);
});

test("install and README point to Codex-only packaging guidance", () => {
  const readme = read("README.md");
  const install = read("docs/install-guide.md");

  assert.match(readme, /codex-goals-and-automations\.md/);
  assert.match(install, /codex-goals-and-automations\.md/);
  assert.doesNotMatch(install, /multi-runtime packaging as an option/i);
  assert.doesNotMatch(readme, /multi-runtime packaging as an option/i);
});

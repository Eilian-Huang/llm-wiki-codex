"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { initVault } = require("../scripts/wiki-init");
const { ingestCaptureBundle } = require("../scripts/wiki-ingest");
const { lintVault } = require("../scripts/wiki-lint");

const REPO_ROOT = path.resolve(__dirname, "..");
const FIXTURES = path.join(__dirname, "fixtures", "browser-capture");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-browser-capture-"));
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

test("browser capture ingest preserves bundle provenance and copies screenshots into attachments", async () => {
  const vault = tempDir();
  initVault(vault, "Capture Wiki", { dragonscale: true });

  const first = await ingestCaptureBundle(vault, path.join(FIXTURES, "nutrition-capture.json"));
  assert.equal(first.rawRelative, ".raw/articles/dynamic-nutrition-page-20260515t120000z.md");
  assert.equal(first.compiledRelative, "wiki/sources/dynamic-nutrition-page.md");
  assert.equal(first.skipped, false);

  const screenshotRelative = "_attachments/browser-captures/dynamic-nutrition-page-20260515t120000z.png";
  assert.equal(fs.existsSync(path.join(vault, screenshotRelative)), true);

  const rawText = read(first.rawFile);
  assert.match(rawText, /^source_kind: browser_capture$/m);
  assert.match(rawText, /^source_url: https:\/\/example\.test\/original$/m);
  assert.match(rawText, /^retrieved_url: https:\/\/example\.test\/final$/m);
  assert.match(rawText, /^canonical_url: https:\/\/example\.test\/canonical$/m);
  assert.match(rawText, /^retrieved_at: 2026-05-15T12:00:00Z$/m);
  assert.match(rawText, /^rendered_title: "Dynamic Nutrition Page"$/m);
  assert.match(rawText, /^capture_method: codex-browser$/m);
  assert.match(rawText, new RegExp(`^screenshot_path: ${screenshotRelative.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "m"));
  assert.match(rawText, /partial_extraction/);
  assert.match(rawText, /Browser captured article text says creatine can support repeated sprint performance\./);

  const compiledText = read(first.compiledFile);
  assert.match(compiledText, /^address: c-000001$/m);
  assert.match(compiledText, /^source_kind: browser_capture$/m);
  assert.match(compiledText, /Original URL: https:\/\/example\.test\/original/);
  assert.match(compiledText, /Final URL: https:\/\/example\.test\/final/);
  assert.match(compiledText, /Canonical URL: https:\/\/example\.test\/canonical/);
  assert.match(compiledText, /Screenshot: `_attachments\/browser-captures\/dynamic-nutrition-page-20260515t120000z\.png`/);
  assert.match(compiledText, /Warnings: partial_extraction/);
  assert.match(compiledText, /Raw provenance: \.raw\/articles\/dynamic-nutrition-page-20260515t120000z\.md/);

  const firstRawBefore = rawText;
  const second = await ingestCaptureBundle(vault, path.join(FIXTURES, "nutrition-capture-later.json"));
  assert.equal(second.rawRelative, ".raw/articles/dynamic-nutrition-page-20260516t120000z.md");
  assert.equal(read(first.rawFile), firstRawBefore);
  assert.match(read(second.compiledFile), /Second browser capture preserves a newer rendered article body\./);

  const manifest = JSON.parse(read(path.join(vault, ".raw/.manifest.json")));
  assert.equal(manifest.sources.length, 1);
  assert.equal(manifest.sources[0].source_kind, "browser_capture");
  assert.equal(manifest.sources[0].source_url, "https://example.test/original");
  assert.match(manifest.sources[0].source_identity, /#capture-20260516t120000z$/);
  assert.deepEqual(manifest.address_map, {
    "wiki/sources/dynamic-nutrition-page.md": "c-000001"
  });

  const lint = lintVault(vault);
  const relevantFindings = lint.findings.filter(
    (finding) => !(finding.code === "empty-section" && finding.file === "wiki/index.md")
  );
  assert.deepEqual(relevantFindings, []);
});

test("browser capture ingest records missing browser data as warnings instead of invented text", async () => {
  const vault = tempDir();
  initVault(vault, "Partial Capture Wiki", { dragonscale: true });

  const result = await ingestCaptureBundle(vault, path.join(FIXTURES, "partial-capture.json"));
  assert.equal(result.rawRelative, ".raw/articles/members-only-20260515t130000z.md");

  const rawText = read(result.rawFile);
  assert.match(rawText, /^source_kind: browser_capture$/m);
  assert.match(rawText, /login_wall/);
  assert.match(rawText, /missing_browser_text/);
  assert.match(rawText, /Capture bundle did not include browser-visible text\./);
  assert.doesNotMatch(rawText, /Creatine improves/);

  const compiledText = read(result.compiledFile);
  assert.match(compiledText, /Warnings: login_wall, missing_browser_text/);
  assert.match(compiledText, /Capture bundle did not include browser-visible text\./);
});

test("wiki-ingest CLI accepts capture bundles without requiring a browser runtime", () => {
  const vault = tempDir();
  initVault(vault, "Capture CLI Wiki", { dragonscale: true });

  const result = spawnSync(
    process.execPath,
    [
      path.join(REPO_ROOT, "scripts", "wiki-ingest.js"),
      "--vault",
      vault,
      "--capture",
      path.join(FIXTURES, "nutrition-capture.json")
    ],
    { encoding: "utf8" }
  );

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /ingested wiki\/sources\/dynamic-nutrition-page\.md/);
  assert.equal(fs.existsSync(path.join(vault, ".raw", "articles", "dynamic-nutrition-page-20260515t120000z.md")), true);
});

test("wiki ingest skill documents browser capture bundles as optional Codex evidence", () => {
  const skill = read(path.join(REPO_ROOT, "skills", "wiki-ingest", "SKILL.md"));
  assert.match(skill, /--capture <capture\.json>/);
  assert.match(skill, /Codex browser session/);
  assert.match(skill, /does not make browser automation a runtime dependency/);
});

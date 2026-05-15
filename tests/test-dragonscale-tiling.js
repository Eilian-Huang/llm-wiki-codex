"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { initVault } = require("../scripts/wiki-init");

const REPO_ROOT = path.resolve(__dirname, "..");
const DRAGONSCALE_REFERENCE = path.join(REPO_ROOT, "skills", "wiki", "references", "dragonscale.md");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-tiling-"));
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

function writeJson(file, value) {
  write(file, `${JSON.stringify(value, null, 2)}\n`);
}

function runCli(vault, ...args) {
  return spawnSync(process.execPath, [path.join(REPO_ROOT, "scripts", "wiki-dragonscale.js"), "--vault", vault, ...args], {
    encoding: "utf8"
  });
}

function addCompiledPages(vault) {
  const provenance = `provenance:\n  raw:\n    - ".raw/articles/source.md"`;
  write(
    path.join(vault, ".raw", "articles", "source.md"),
    "---\ntype: raw_source\ntitle: Source\n---\n# Source\n"
  );
  write(
    path.join(vault, "wiki", "concepts", "Creatine.md"),
    `---\ntype: concept\ntitle: Creatine\ncreated: 2026-05-12\nupdated: 2026-05-12\ntags: [nutrition]\nsummary: "Creatine training summary."\n${provenance}\n---\n# Creatine\n\nCreatine monohydrate supports strength training recovery hydration saturation loading maintenance dose evidence.\n`
  );
  write(
    path.join(vault, "wiki", "reports", "Creatine-Training.md"),
    `---\ntype: report\ntitle: "Creatine Training"\ncreated: 2026-05-12\nupdated: 2026-05-12\ntags: [nutrition]\nsummary: "Creatine report."\n${provenance}\n---\n# Creatine Training\n\nCreatine monohydrate supports strength training recovery hydration saturation loading maintenance dose evidence supplement.\n`
  );
  write(
    path.join(vault, "wiki", "entities", "Unrelated.md"),
    `---\ntype: entity\ntitle: Unrelated\ncreated: 2026-05-12\nupdated: 2026-05-12\ntags: [misc]\nsummary: "Unrelated page."\n${provenance}\n---\n# Unrelated\n\nTelescope orbit nebula optics camera mount calibration exposure astronomy.\n`
  );
}

test("semantic tiling skips cleanly when no local provider is configured", () => {
  const vault = tempDir();
  initVault(vault, "Tiling Wiki", { dragonscale: true });

  const result = runCli(vault, "tile", "--peek", "--json");
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.skipped, true);
  assert.equal(payload.status, "skipped-no-provider");
  assert.deepEqual(payload.pairs, []);
  assert.equal(fs.existsSync(path.join(vault, ".vault-meta", "tiling-cache.json")), false);
});

test("semantic tiling distinguishes missing local model from missing provider", () => {
  const vault = tempDir();
  initVault(vault, "Tiling Wiki", { dragonscale: true });

  const provider = path.join(vault, ".vault-meta", "tiling-provider.json");
  writeJson(provider, { type: "local-token-overlap" });

  const result = runCli(vault, "tile", "--provider", provider, "--peek", "--json");
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.skipped, true);
  assert.equal(payload.status, "skipped-no-model");
  assert.deepEqual(payload.pairs, []);
  assert.equal(fs.existsSync(path.join(vault, ".vault-meta", "tiling-cache.json")), false);
});

test("semantic tiling uses a local provider config, caches pairs, and writes vault-confined reports", () => {
  const vault = tempDir();
  initVault(vault, "Tiling Wiki", { dragonscale: true });
  addCompiledPages(vault);

  const provider = path.join(vault, ".vault-meta", "tiling-provider.json");
  writeJson(provider, {
    type: "local-token-overlap",
    model: "token-overlap-v1",
    review_threshold: 0.2,
    error_threshold: 0.55
  });

  const escape = runCli(vault, "tile", "--provider", provider, "--report", "../escape.md", "--json");
  assert.notEqual(escape.status, 0);
  assert.match(escape.stderr, /report path/i);

  const result = runCli(vault, "tile", "--provider", provider, "--report", "wiki/meta/tiling-report.md", "--json");
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, false);
  assert.equal(payload.skipped, false);
  assert.equal(payload.status, "error");
  assert.equal(payload.provider.type, "local-token-overlap");
  assert.equal(payload.reportFile, "wiki/meta/tiling-report.md");
  assert.ok(payload.pairs.some((pair) => pair.severity === "error"));
  assert.ok(payload.pairs.some((pair) => pair.left === "wiki/concepts/Creatine.md" && pair.right === "wiki/reports/Creatine-Training.md"));

  const cache = JSON.parse(fs.readFileSync(path.join(vault, ".vault-meta", "tiling-cache.json"), "utf8"));
  assert.equal(cache.status, "error");
  assert.ok(Array.isArray(cache.pairs));
  assert.match(fs.readFileSync(path.join(vault, "wiki", "meta", "tiling-report.md"), "utf8"), /Creatine-Training/);
});

test("semantic tiling rejects non-loopback embedding endpoints", () => {
  const vault = tempDir();
  initVault(vault, "Tiling Wiki", { dragonscale: true });

  const provider = path.join(vault, ".vault-meta", "remote-provider.json");
  writeJson(provider, {
    type: "local-embedding-json",
    model: "fixture-embeddings-v1",
    endpoint: "https://embeddings.example.com/v1/embed",
    embeddings: "embeddings.json"
  });

  const result = runCli(vault, "tile", "--provider", provider, "--peek", "--json");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /loopback/i);
});

test("semantic tiling uses precomputed local embeddings when configured", () => {
  const vault = tempDir();
  initVault(vault, "Tiling Wiki", { dragonscale: true });
  addCompiledPages(vault);

  const embeddings = path.join(vault, ".vault-meta", "embeddings.json");
  writeJson(embeddings, {
    "wiki/concepts/Creatine.md": [1, 0, 0],
    "wiki/reports/Creatine-Training.md": [0.98, 0.04, 0],
    "wiki/entities/Unrelated.md": [0, 1, 0]
  });
  const provider = path.join(vault, ".vault-meta", "embedding-provider.json");
  writeJson(provider, {
    type: "local-embedding-json",
    model: "fixture-embeddings-v1",
    embeddings: "embeddings.json",
    review_threshold: 0.8,
    error_threshold: 0.95
  });

  const result = runCli(vault, "tile", "--provider", provider, "--report", "wiki/meta/embedding-tiling-report.md", "--json");
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, false);
  assert.equal(payload.status, "error");
  assert.equal(payload.provider.type, "local-embedding-json");
  assert.equal(payload.provider.model, "fixture-embeddings-v1");
  assert.ok(payload.pairs.some((pair) => pair.left === "wiki/concepts/Creatine.md" && pair.right === "wiki/reports/Creatine-Training.md" && pair.severity === "error"));
  assert.ok(payload.pairs.every((pair) => pair.reason.includes("embedding cosine")));
  assert.match(fs.readFileSync(path.join(vault, "wiki", "meta", "embedding-tiling-report.md"), "utf8"), /local-embedding-json/);
});

test("semantic tiling docs describe local embedding providers and security boundaries", () => {
  const reference = fs.readFileSync(DRAGONSCALE_REFERENCE, "utf8");

  assert.match(reference, /local-embedding-json/);
  assert.match(reference, /precomputed/);
  assert.match(reference, /loopback-only/);
  assert.match(reference, /skipped-no-provider/);
  assert.match(reference, /skipped-no-model/);
});

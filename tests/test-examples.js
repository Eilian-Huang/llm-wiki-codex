"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { lintVault } = require("../scripts/wiki-lint");

const REPO_ROOT = path.join(__dirname, "..");
const EXAMPLE_VAULT = path.join(REPO_ROOT, "examples", "nutrition-demo-vault");

function exists(relativePath) {
  return fs.existsSync(path.join(EXAMPLE_VAULT, relativePath));
}

test("curated nutrition example vault demonstrates the canonical product shape", () => {
  for (const required of [
    ".raw/articles/creatine-demo-article.md",
    ".raw/images/training-load-chart.md",
    "_attachments/training-load-chart.svg",
    "wiki/sources/creatine-demo-article.md",
    "wiki/sources/training-load-chart.md",
    "wiki/concepts/creatine-loading.md",
    "wiki/questions/what-does-the-demo-claim-about-creatine.md",
    "wiki/reports/research-creatine-demo.md",
    "wiki/theses/thesis-creatine-demo.md",
    "wiki/canvases/research.canvas",
    ".vault-meta/address-counter.txt"
  ]) {
    assert.equal(exists(required), true, `missing example file: ${required}`);
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(EXAMPLE_VAULT, ".raw", ".manifest.json"), "utf8"));
  assert.equal(manifest.sources.length, 2);
  assert.equal(manifest.address_map["wiki/reports/research-creatine-demo.md"], "c-000005");

  const lint = lintVault(EXAMPLE_VAULT);
  assert.equal(lint.ok, true, JSON.stringify(lint.findings, null, 2));
  assert.equal(lint.skipped.some((item) => item.code === "semantic-tiling-skipped"), true);
});

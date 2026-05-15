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

function read(relativePath) {
  return fs.readFileSync(path.join(EXAMPLE_VAULT, relativePath), "utf8");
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
    "wiki/meta/dashboard.base",
    ".obsidian/snippets/vault-colors.css",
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

test("curated example keeps Obsidian UX polish vault-local and portable", () => {
  const dashboardBase = read("wiki/meta/dashboard.base");
  assert.match(dashboardBase, /Research Reports/);
  assert.match(dashboardBase, /Theses/);
  assert.match(dashboardBase, /Source Provenance/);

  const dashboard = read("wiki/meta/dashboard.md");
  assert.match(dashboard, /community plugins are optional/i);
  assert.match(dashboard, /vault-local/i);

  const css = read(".obsidian/snippets/vault-colors.css");
  assert.match(css, /wiki\/reports/);
  assert.match(css, /wiki\/theses/);
  assert.match(css, /data-callout='follow-up'/);
  assert.match(css, /data-callout='source-note'/);

  const canvas = JSON.parse(read("wiki/canvases/research.canvas"));
  const fileNodes = canvas.nodes.filter((node) => node.type === "file");
  assert.ok(fileNodes.some((node) => node.file === "wiki/questions/what-does-the-demo-claim-about-creatine.md"));
  assert.ok(fileNodes.some((node) => node.file === "wiki/theses/thesis-creatine-demo.md"));
  for (const node of fileNodes) {
    assert.equal(path.isAbsolute(node.file), false, node.file);
    assert.equal(exists(node.file), true, node.file);
  }
});

test("Obsidian UX docs keep Bases, CSS, and plugins optional", () => {
  const cssReference = fs.readFileSync(path.join(REPO_ROOT, "skills", "wiki", "references", "css-snippets.md"), "utf8");
  const optionalReference = fs.readFileSync(path.join(REPO_ROOT, "skills", "wiki", "references", "obsidian-optional-integrations.md"), "utf8");
  const installGuide = fs.readFileSync(path.join(REPO_ROOT, "docs", "install-guide.md"), "utf8");
  const readme = fs.readFileSync(path.join(REPO_ROOT, "README.md"), "utf8");

  assert.match(cssReference, /reports/);
  assert.match(cssReference, /theses/);
  assert.match(cssReference, /follow-up/);
  assert.match(cssReference, /Bases/);
  assert.match(optionalReference, /community plugins/i);
  assert.match(installGuide, /Obsidian community plugins are optional/i);
  assert.match(readme, /Obsidian community plugins are optional/i);
});

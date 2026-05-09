"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initVault } = require("../scripts/wiki-init");
const { generateIndexes } = require("../scripts/wiki-index");
const { lintVault } = require("../scripts/wiki-lint");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-lint-"));
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

function validVault() {
  const vault = tempDir();
  initVault(vault, "Lint Wiki");
  write(
    path.join(vault, ".raw/articles/2026-source.md"),
    `---\ntype: raw_source\ntitle: "Examine Creatine Guide"\nsource_url: "https://example.com/creatine"\nsource_type: article\ningested_at: 2026-05-07T00:00:00+08:00\ncredibility: medium\nresearch_session: "2026-05-07-creatine"\nretrieved_by: "academic"\nclaims:\n  - "Creatine is widely studied."\n---\n# Raw Source\n`
  );
  const provenance = `provenance:\n  raw:\n    - ".raw/articles/2026-source.md"`;
  write(
    path.join(vault, "wiki/sources/Examine-Creatine-Guide.md"),
    `---\ntype: source\ntitle: "Examine Creatine Guide"\ncreated: 2026-05-07\nupdated: 2026-05-07\ntags: [nutrition]\nsummary: "Source summary."\n${provenance}\n---\n# Examine Creatine Guide\n\nMentions [[Creatine]] and [[Examine]].\n`
  );
  write(
    path.join(vault, "wiki/concepts/Creatine.md"),
    `---\ntype: concept\ntitle: "Creatine"\ncreated: 2026-05-07\nupdated: 2026-05-07\ntags: [nutrition]\nsummary: "Concept summary."\n${provenance}\n---\n# Creatine\n\nSee [[Examine-Creatine-Guide|Examine Creatine Guide]] and [[Protein-Timing]].\n`
  );
  write(
    path.join(vault, "wiki/entities/Examine.md"),
    `---\ntype: entity\ntitle: "Examine"\ncreated: 2026-05-07\nupdated: 2026-05-07\ntags: [nutrition]\nsummary: "Entity summary."\n${provenance}\n---\n# Examine\n\nConnected to [[Examine-Creatine-Guide|Examine Creatine Guide]].\n`
  );
  write(
    path.join(vault, "wiki/reports/Protein-Timing.md"),
    `---\ntype: report\ntitle: "Protein Timing"\ncreated: 2026-05-07\nupdated: 2026-05-07\ntags: [nutrition]\nsummary: "Report summary."\n${provenance}\n---\n# Protein Timing\n\nLinks: [[Creatine]], [[Examine]], [[Examine-Creatine-Guide|Examine Creatine Guide]].\n\nSource path: wiki/sources/Examine-Creatine-Guide.md ([source](../sources/Examine-Creatine-Guide.md)).\nConcept path: wiki/concepts/Creatine.md ([concept](../concepts/Creatine.md)).\nEntity path: wiki/entities/Examine.md ([entity](../entities/Examine.md)).\n`
  );
  generateIndexes(vault);
  return vault;
}

test("valid structural vault has no lint findings", () => {
  const result = lintVault(validVault());
  assert.deepEqual(result, { ok: true, findings: [] });
});

test("detects missing frontmatter and provenance", () => {
  const vault = validVault();
  write(path.join(vault, "wiki/concepts/Broken.md"), "# Broken\n\n[[Creatine]]\n");
  write(
    path.join(vault, "wiki/concepts/Missing-Dates.md"),
    `---\ntype: concept\ntitle: "Missing Dates"\ntags: [nutrition]\nsummary: "Missing date fields."\nprovenance:\n  raw:\n    - ".raw/articles/2026-source.md"\n---\n# Missing Dates\n\nSee [[Creatine]].\n`
  );
  const result = lintVault(vault);
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((finding) => finding.code === "missing-frontmatter" && finding.file === "wiki/concepts/Broken.md"));
  assert.ok(
    result.findings.some(
      (finding) =>
        finding.code === "missing-frontmatter" &&
        finding.file === "wiki/concepts/Missing-Dates.md" &&
        finding.message.includes("created, updated")
    )
  );
  assert.ok(result.findings.some((finding) => finding.code === "missing-provenance-links" && finding.file === "wiki/concepts/Broken.md"));
});

test("detects broken links, unresolved wikilinks, invalid manifest, stale index, and overlong hot cache", () => {
  const vault = validVault();
  write(path.join(vault, ".raw/.manifest.json"), "{ nope");
  write(path.join(vault, "wiki/hot.md"), `${"word ".repeat(501)}`);
  fs.appendFileSync(path.join(vault, "wiki/concepts/Creatine.md"), "\n[missing](missing.md) [[MissingPage]]\n", "utf8");
  write(
    path.join(vault, "wiki/questions/New-Question.md"),
    `---\ntype: question\ntitle: "New Question"\ncreated: 2026-05-07\nupdated: 2026-05-07\ntags: [nutrition]\nsummary: "A new question."\nprovenance:\n  raw:\n    - ".raw/articles/2026-source.md"\n---\n# New Question\n\nSee [[Creatine]].\n`
  );
  const result = lintVault(vault);
  const codes = new Set(result.findings.map((finding) => finding.code));
  assert.equal(result.ok, false);
  assert.equal(codes.has("invalid-manifest"), true);
  assert.equal(codes.has("overlong-hot-cache"), true);
  assert.equal(codes.has("broken-markdown-link"), true);
  assert.equal(codes.has("unresolved-wikilink"), true);
  assert.equal(codes.has("stale-index"), true);
});

test("detects duplicate wiki filename stems and empty sections", () => {
  const vault = validVault();
  const provenance = `provenance:\n  raw:\n    - ".raw/articles/2026-source.md"`;
  write(
    path.join(vault, "wiki/reports/Creatine.md"),
    `---\ntype: report\ntitle: "Creatine Report"\ncreated: 2026-05-07\nupdated: 2026-05-07\ntags: [nutrition]\nsummary: "Report summary."\n${provenance}\n---\n# Creatine Report\n\nSee [[Creatine]].\n`
  );
  fs.appendFileSync(path.join(vault, "wiki/concepts/Creatine.md"), "\n## Empty Section\n\n## Filled Section\nText.\n", "utf8");

  const result = lintVault(vault);
  assert.equal(result.ok, false);
  assert.ok(result.findings.some((finding) => finding.code === "duplicate-wiki-filename-stem" && finding.file === "wiki/concepts/Creatine.md"));
  assert.ok(result.findings.some((finding) => finding.code === "duplicate-wiki-filename-stem" && finding.file === "wiki/reports/Creatine.md"));
  assert.ok(result.findings.some((finding) => finding.code === "empty-section" && finding.file === "wiki/concepts/Creatine.md"));
});

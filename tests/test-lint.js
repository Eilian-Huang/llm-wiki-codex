"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initVault } = require("../scripts/wiki-init");
const { initDragonScale, reserveAddress } = require("../scripts/lib/dragonscale");
const { generateIndexes } = require("../scripts/wiki-index");
const { lintVault } = require("../scripts/wiki-lint");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-lint-"));
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, value) {
  write(file, `${JSON.stringify(value, null, 2)}\n`);
}

function validVault(options = {}) {
  const dragonscale = Boolean(options.dragonscale);
  const vault = tempDir();
  initVault(vault, "Lint Wiki");
  if (dragonscale) initDragonScale(vault);

  const addresses = dragonscale
    ? {
        source: reserveAddress(vault),
        concept: reserveAddress(vault),
        entity: reserveAddress(vault),
        report: reserveAddress(vault)
      }
    : {};

  write(
    path.join(vault, ".raw/articles/2026-source.md"),
    `---\ntype: raw_source\ntitle: "Examine Creatine Guide"\nsource_url: "https://example.com/creatine"\nsource_type: article\ningested_at: 2026-05-07T00:00:00+08:00\ncredibility: medium\nresearch_session: "2026-05-07-creatine"\nretrieved_by: "academic"\nclaims:\n  - "Creatine is widely studied."\n---\n# Raw Source\n`
  );
  const provenance = `provenance:\n  raw:\n    - ".raw/articles/2026-source.md"`;
  const addressLine = (value) => (value ? `address: ${value}\n` : "");
  write(
    path.join(vault, "wiki/sources/Examine-Creatine-Guide.md"),
    `---\ntype: source\ntitle: "Examine Creatine Guide"\ncreated: 2026-05-07\nupdated: 2026-05-07\n${addressLine(addresses.source)}tags: [nutrition]\nsummary: "Source summary."\n${provenance}\n---\n# Examine Creatine Guide\n\nMentions [[Creatine]] and [[Examine]].\n`
  );
  write(
    path.join(vault, "wiki/concepts/Creatine.md"),
    `---\ntype: concept\ntitle: "Creatine"\ncreated: 2026-05-07\nupdated: 2026-05-07\n${addressLine(addresses.concept)}tags: [nutrition]\nsummary: "Concept summary."\n${provenance}\n---\n# Creatine\n\nSee [[Examine-Creatine-Guide|Examine Creatine Guide]] and [[Protein-Timing]].\n`
  );
  write(
    path.join(vault, "wiki/entities/Examine.md"),
    `---\ntype: entity\ntitle: "Examine"\ncreated: 2026-05-07\nupdated: 2026-05-07\n${addressLine(addresses.entity)}tags: [nutrition]\nsummary: "Entity summary."\n${provenance}\n---\n# Examine\n\nConnected to [[Examine-Creatine-Guide|Examine Creatine Guide]].\n`
  );
  write(
    path.join(vault, "wiki/reports/Protein-Timing.md"),
    `---\ntype: report\ntitle: "Protein Timing"\ncreated: 2026-05-07\nupdated: 2026-05-07\n${addressLine(addresses.report)}tags: [nutrition]\nsummary: "Report summary."\n${provenance}\n---\n# Protein Timing\n\nLinks: [[Creatine]], [[Examine]], [[Examine-Creatine-Guide|Examine Creatine Guide]].\n\nSource path: wiki/sources/Examine-Creatine-Guide.md ([source](../sources/Examine-Creatine-Guide.md)).\nConcept path: wiki/concepts/Creatine.md ([concept](../concepts/Creatine.md)).\nEntity path: wiki/entities/Examine.md ([entity](../entities/Examine.md)).\n`
  );

  if (dragonscale) {
    const manifestFile = path.join(vault, ".raw/.manifest.json");
    const manifest = readJson(manifestFile);
    manifest.address_map = {
      "wiki/sources/Examine-Creatine-Guide.md": addresses.source,
      "wiki/concepts/Creatine.md": addresses.concept,
      "wiki/entities/Examine.md": addresses.entity,
      "wiki/reports/Protein-Timing.md": addresses.report
    };
    writeJson(manifestFile, manifest);
  }

  generateIndexes(vault);
  return vault;
}

test("valid structural vault has no lint findings", () => {
  const result = lintVault(validVault());
  assert.deepEqual(result, { ok: true, findings: [], skipped: [] });
});

test("DragonScale absent keeps baseline lint stable", () => {
  const result = lintVault(validVault());
  assert.deepEqual(result, { ok: true, findings: [], skipped: [] });
});

test("DragonScale valid vault reports semantic tiling as skipped without failing lint", () => {
  const result = lintVault(validVault({ dragonscale: true }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.findings, []);
  assert.ok(result.skipped.some((item) => item.code === "semantic-tiling-skipped" && item.status === "skipped"));
});

test("DragonScale lint reports semantic tiling review and error cache pairs", () => {
  const vault = validVault({ dragonscale: true });
  writeJson(path.join(vault, ".vault-meta", "tiling-cache.json"), {
    version: 1,
    status: "error",
    generated_at: "2026-05-12T00:00:00.000Z",
    pairs: [
      {
        left: "wiki/concepts/Creatine.md",
        right: "wiki/entities/Examine.md",
        score: 0.42,
        severity: "review",
        reason: "moderate semantic overlap"
      },
      {
        left: "wiki/concepts/Creatine.md",
        right: "wiki/reports/Protein-Timing.md",
        score: 0.91,
        severity: "error",
        reason: "high semantic overlap"
      }
    ]
  });

  const result = lintVault(vault);
  assert.equal(result.ok, false);
  assert.ok(
    result.findings.some(
      (finding) =>
        finding.code === "semantic-tiling-review" &&
        finding.severity === "warning" &&
        finding.file === "wiki/concepts/Creatine.md" &&
        finding.message.includes("wiki/entities/Examine.md")
    )
  );
  assert.ok(
    result.findings.some(
      (finding) =>
        finding.code === "semantic-tiling-error" &&
        finding.severity === "error" &&
        finding.file === "wiki/concepts/Creatine.md" &&
        finding.message.includes("wiki/reports/Protein-Timing.md")
    )
  );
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

test("detects DragonScale address, counter, and manifest issues when DragonScale is enabled", () => {
  const vault = validVault({ dragonscale: true });

  write(
    path.join(vault, "wiki/entities/Examine.md"),
    `---\ntype: entity\ntitle: "Examine"\ncreated: 2026-05-07\nupdated: 2026-05-07\ntags: [nutrition]\nsummary: "Entity summary."\nprovenance:\n  raw:\n    - ".raw/articles/2026-source.md"\n---\n# Examine\n\nConnected to [[Examine-Creatine-Guide|Examine Creatine Guide]].\n`
  );

  write(
    path.join(vault, "wiki/concepts/Creatine.md"),
    `---\ntype: concept\ntitle: "Creatine"\ncreated: 2026-05-07\nupdated: 2026-05-07\naddress: c-123\ntags: [nutrition]\nsummary: "Concept summary."\nprovenance:\n  raw:\n    - ".raw/articles/2026-source.md"\n---\n# Creatine\n\nSee [[Examine-Creatine-Guide|Examine Creatine Guide]] and [[Protein-Timing]].\n`
  );

  write(
    path.join(vault, "wiki/reports/Protein-Timing.md"),
    `---\ntype: report\ntitle: "Protein Timing"\ncreated: 2026-05-07\nupdated: 2026-05-07\naddress: c-000001\ntags: [nutrition]\nsummary: "Report summary."\nprovenance:\n  raw:\n    - ".raw/articles/2026-source.md"\n---\n# Protein Timing\n\nLinks: [[Creatine]], [[Examine]], [[Examine-Creatine-Guide|Examine Creatine Guide]].\n\nSource path: wiki/sources/Examine-Creatine-Guide.md ([source](../sources/Examine-Creatine-Guide.md)).\nConcept path: wiki/concepts/Creatine.md ([concept](../concepts/Creatine.md)).\nEntity path: wiki/entities/Examine.md ([entity](../entities/Examine.md)).\n`
  );

  write(path.join(vault, ".vault-meta/address-counter.txt"), "1\n");
  const manifestFile = path.join(vault, ".raw/.manifest.json");
  const manifest = readJson(manifestFile);
  delete manifest.address_map["wiki/sources/Examine-Creatine-Guide.md"];
  writeJson(manifestFile, manifest);

  const result = lintVault(vault);
  const codes = new Set(result.findings.map((finding) => finding.code));
  assert.equal(result.ok, false);
  assert.equal(codes.has("missing-dragonscale-address"), true);
  assert.equal(codes.has("invalid-dragonscale-address"), true);
  assert.equal(codes.has("duplicate-dragonscale-address"), true);
  assert.equal(codes.has("stale-dragonscale-counter"), true);
  assert.equal(codes.has("missing-address-map-entry"), true);
  assert.ok(result.skipped.some((item) => item.code === "semantic-tiling-skipped"));
});

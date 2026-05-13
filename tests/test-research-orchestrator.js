"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { initVault } = require("../scripts/wiki-init");
const { lintVault } = require("../scripts/wiki-lint");

const REPO_ROOT = path.resolve(__dirname, "..");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-research-"));
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

function writeJson(file, value) {
  write(file, `${JSON.stringify(value, null, 2)}\n`);
}

function runCli(vault, ...args) {
  return spawnSync(process.execPath, [path.join(REPO_ROOT, "scripts", "wiki-research.js"), "--vault", vault, ...args], {
    encoding: "utf8"
  });
}

test("research plan exposes deterministic lane counts and DragonScale boundary status", () => {
  const plainVault = tempDir();
  initVault(plainVault, "Plain Research Wiki");

  const defaultPlan = runCli(plainVault, "plan", "--topic", "Creatine", "--json");
  assert.equal(defaultPlan.status, 0);
  const defaultPayload = JSON.parse(defaultPlan.stdout);
  assert.equal(defaultPayload.mode, "plan");
  assert.equal(defaultPayload.topic, "Creatine");
  assert.deepEqual(defaultPayload.lanes.map((lane) => lane.name), ["academic", "technical", "applied", "trends", "contrarian"]);
  assert.equal(defaultPayload.sourceBudget.total, 5);
  assert.deepEqual(defaultPayload.dragonscale.boundary, {
    status: "skipped",
    reason: "DragonScale is not initialized for this vault.",
    suggestions: []
  });

  const dragonVault = tempDir();
  initVault(dragonVault, "Dragon Research Wiki", { dragonscale: true });
  write(
    path.join(dragonVault, "wiki", "concepts", "alpha.md"),
    "---\ntype: concept\ntitle: Alpha\ncreated: 2026-05-10\nupdated: 2026-05-10\ntags: []\nsummary: Edge page.\nprovenance:\n  raw:\n    - .raw/notes/alpha.md\naddress: c-000001\n---\n# Alpha\n\n[[beta]] [[gamma]]\n"
  );
  write(path.join(dragonVault, ".raw", "notes", "alpha.md"), "---\ntype: raw_source\n---\nAlpha\n");
  write(
    path.join(dragonVault, "wiki", "entities", "beta.md"),
    "---\ntype: entity\ntitle: Beta\ncreated: 2026-05-10\nupdated: 2026-05-09\ntags: []\nsummary: Beta page.\nprovenance:\n  raw:\n    - .raw/notes/alpha.md\naddress: c-000002\n---\n# Beta\n\n[[gamma]]\n"
  );
  write(
    path.join(dragonVault, "wiki", "reports", "gamma.md"),
    "---\ntype: report\ntitle: Gamma\ncreated: 2026-05-10\nupdated: 2026-05-08\ntags: []\nsummary: Gamma page.\nprovenance:\n  raw:\n    - .raw/notes/alpha.md\naddress: c-000003\n---\n# Gamma\n\n"
  );

  const deepPlan = runCli(dragonVault, "plan", "--topic", "Creatine", "--deep", "--sources", "9", "--json");
  assert.equal(deepPlan.status, 0);
  const deepPayload = JSON.parse(deepPlan.stdout);
  assert.deepEqual(deepPayload.lanes.map((lane) => lane.name), [
    "academic",
    "technical",
    "applied",
    "trends",
    "contrarian",
    "historical",
    "adjacent",
    "data"
  ]);
  assert.equal(deepPayload.sourceBudget.total, 9);
  assert.equal(deepPayload.dragonscale.boundary.status, "available");
  assert.equal(Array.isArray(deepPayload.dragonscale.boundary.suggestions), true);
  assert.equal(deepPayload.dragonscale.boundary.suggestions.length > 0, true);
  assert.deepEqual(Object.keys(deepPayload.dragonscale.boundary.suggestions[0]).sort(), [
    "file",
    "score",
    "suggestion",
    "title",
    "updated"
  ]);
});

test("no-topic plan surfaces DragonScale boundary candidates without writing", () => {
  const plainVault = tempDir();
  initVault(plainVault, "Plain Research Wiki");

  const plainResult = runCli(plainVault, "plan", "--json");
  assert.equal(plainResult.status, 0, plainResult.stderr);
  const plainPayload = JSON.parse(plainResult.stdout);
  assert.equal(plainPayload.mode, "topic-required");
  assert.equal(plainPayload.requiresTopic, true);
  assert.equal(plainPayload.dragonscale.boundary.status, "skipped");

  const dragonVault = tempDir();
  initVault(dragonVault, "Dragon Research Wiki", { dragonscale: true });
  write(path.join(dragonVault, ".raw", "notes", "alpha.md"), "---\ntype: raw_source\n---\nAlpha\n");
  write(
    path.join(dragonVault, "wiki", "concepts", "alpha.md"),
    "---\ntype: concept\ntitle: Alpha\ncreated: 2026-05-10\nupdated: 2026-05-10\ntags: []\nsummary: Edge page.\nprovenance:\n  raw:\n    - .raw/notes/alpha.md\naddress: c-000001\n---\n# Alpha\n\n[[beta]] [[gamma]]\n"
  );
  write(
    path.join(dragonVault, "wiki", "entities", "beta.md"),
    "---\ntype: entity\ntitle: Beta\ncreated: 2026-05-10\nupdated: 2026-05-09\ntags: []\nsummary: Beta page.\nprovenance:\n  raw:\n    - .raw/notes/alpha.md\naddress: c-000002\n---\n# Beta\n\n[[gamma]]\n"
  );
  write(
    path.join(dragonVault, "wiki", "reports", "gamma.md"),
    "---\ntype: report\ntitle: Gamma\ncreated: 2026-05-10\nupdated: 2026-05-08\ntags: []\nsummary: Gamma page.\nprovenance:\n  raw:\n    - .raw/notes/alpha.md\naddress: c-000003\n---\n# Gamma\n\n"
  );

  const dragonResult = runCli(dragonVault, "plan", "--json");
  assert.equal(dragonResult.status, 0, dragonResult.stderr);
  const dragonPayload = JSON.parse(dragonResult.stdout);
  assert.equal(dragonPayload.mode, "topic-selection");
  assert.equal(dragonPayload.requiresSelection, true);
  assert.equal(dragonPayload.dragonscale.boundary.status, "available");
  assert.equal(dragonPayload.dragonscale.boundary.suggestions.length > 0, true);
  assert.equal(fs.existsSync(path.join(dragonVault, "wiki", "reports", "research-alpha.md")), false);
});

test("run-local ingests multiple sources, writes one report, and stays lint-compatible in a DragonScale vault", () => {
  const vault = tempDir();
  initVault(vault, "Local Research Wiki", { dragonscale: true });

  const sourceOne = path.join(vault, "sources", "a-creatine.md");
  const sourceTwo = path.join(vault, "sources", "b-beta-alanine.md");
  write(sourceOne, "# Creatine\n\nCreatine supports repeat high-intensity exercise.\n");
  write(sourceTwo, "# Beta-Alanine\n\nBeta-alanine supports muscular endurance.\n");

  const result = runCli(
    vault,
    "run-local",
    "--topic",
    "Performance Supplements",
    "--source",
    sourceOne,
    "--source",
    sourceTwo,
    "--deep",
    "--json"
  );
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.mode, "run-local");
  assert.equal(payload.topic, "Performance Supplements");
  assert.equal(payload.deep, true);
  assert.equal(payload.ingested.length, 2);
  assert.equal(payload.plan.lanes.length, 8);
  assert.equal(payload.report.pageRelative, "wiki/reports/research-performance-supplements.md");
  assert.equal(payload.lint.ok, true);

  const reportText = fs.readFileSync(path.join(vault, payload.report.pageRelative), "utf8");
  assert.match(reportText, /^address: c-000003$/m);
  assert.match(reportText, /## Deterministic Scope/);
  assert.match(reportText, /local `--source` files only/);
  assert.match(reportText, /\.raw\/notes\/a-creatine\.md/);
  assert.match(reportText, /\.raw\/notes\/b-beta-alanine\.md/);

  const manifest = JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8"));
  assert.equal(manifest.sources.length, 2);
  assert.deepEqual(Object.keys(manifest.address_map).sort(), [
    "wiki/reports/research-performance-supplements.md",
    "wiki/sources/a-creatine.md",
    "wiki/sources/b-beta-alanine.md"
  ]);
  assert.equal(manifest.address_map["wiki/reports/research-performance-supplements.md"], "c-000003");

  const lint = lintVault(vault);
  const relevantFindings = lint.findings.filter(
    (finding) => !(finding.code === "empty-section" && finding.file === "wiki/index.md")
  );
  assert.deepEqual(relevantFindings, []);
});

test("merge-lanes validates packets, ingests accepted parent sources, and files lane status report", () => {
  const vault = tempDir();
  initVault(vault, "Lane Merge Wiki", { dragonscale: true });

  const source = path.join(vault, "incoming", "creatine-safety.md");
  write(source, "# Creatine Safety\n\nCreatine is generally well tolerated in healthy adults.\n");

  const packetsDir = path.join(vault, "packets");
  const academicPacket = path.join(packetsDir, "academic.json");
  const contrarianPacket = path.join(packetsDir, "contrarian.json");
  writeJson(academicPacket, {
    lane: "academic",
    query: "creatine safety reviews",
    source_candidates: [
      {
        title: "Creatine Safety Note",
        source,
        reason: "Directly addresses safety."
      }
    ],
    accepted_sources: [source],
    rejected_sources: [
      {
        source: "https://example.test/forum",
        reason: "Anecdotal and no clear provenance."
      }
    ],
    claims: [
      {
        claim: "Creatine is generally well tolerated in healthy adults.",
        source
      }
    ],
    evidence_for: ["Healthy adult safety is supported by the accepted source."],
    evidence_against: ["Long-term edge cases still need better source coverage."],
    caveats: ["This lane does not cover people with kidney disease."],
    confidence: "high",
    status: "complete"
  });
  writeJson(contrarianPacket, {
    lane: "contrarian",
    query: "creatine safety criticisms",
    source_candidates: [],
    accepted_sources: [],
    rejected_sources: [],
    claims: [],
    evidence_for: [],
    evidence_against: ["Contrarian lane did not find a credible sourced criticism."],
    caveats: ["Blocked lane should lower confidence until a credible criticism is found."],
    confidence: "low",
    status: "blocked",
    followups: ["Find credible criticism with explicit sourcing."]
  });

  const result = runCli(
    vault,
    "merge-lanes",
    "--topic",
    "Creatine Safety",
    "--packet",
    academicPacket,
    "--packet",
    contrarianPacket,
    "--thesis",
    "--json"
  );
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.mode, "merge-lanes");
  assert.equal(payload.topic, "Creatine Safety");
  assert.equal(payload.acceptedSourceCount, 1);
  assert.equal(payload.laneStatuses.academic, "complete");
  assert.equal(payload.laneStatuses.contrarian, "blocked");
  assert.equal(payload.report.pageRelative, "wiki/reports/research-creatine-safety.md");
  assert.equal(payload.thesis.pageRelative, "wiki/theses/thesis-creatine-safety.md");
  assert.equal(payload.lint.ok, true);

  const reportText = fs.readFileSync(path.join(vault, payload.report.pageRelative), "utf8");
  assert.match(reportText, /^address: c-000002$/m);
  assert.match(reportText, /## Claim Table/);
  assert.match(reportText, /\| academic \| Creatine is generally well tolerated in healthy adults\. \|/);
  assert.match(reportText, /## Evidence For/);
  assert.match(reportText, /Healthy adult safety is supported by the accepted source\./);
  assert.match(reportText, /## Evidence Against/);
  assert.match(reportText, /Long-term edge cases still need better source coverage\./);
  assert.match(reportText, /## Caveats/);
  assert.match(reportText, /This lane does not cover people with kidney disease\./);
  assert.match(reportText, /## Confidence/);
  assert.match(reportText, /## Lane Statuses/);
  assert.match(reportText, /academic: complete/);
  assert.match(reportText, /contrarian: blocked/);
  assert.match(reportText, /\[\[thesis-creatine-safety\|Research Thesis: Creatine Safety\]\]/);
  assert.match(reportText, /## Extracted Claims/);
  assert.match(reportText, /Creatine is generally well tolerated in healthy adults\./);
  assert.match(reportText, /## Rejected Sources/);
  assert.match(reportText, /Anecdotal and no clear provenance\./);
  assert.match(reportText, /## Follow-ups/);
  assert.match(reportText, /Find credible criticism with explicit sourcing\./);

  const thesisText = fs.readFileSync(path.join(vault, payload.thesis.pageRelative), "utf8");
  assert.match(thesisText, /^type: thesis$/m);
  assert.match(thesisText, /^address: c-000003$/m);
  assert.match(thesisText, /## Verdict/);
  assert.match(thesisText, /## Evidence For/);
  assert.match(thesisText, /## Evidence Against/);
  assert.match(thesisText, /## Caveats/);
  assert.match(thesisText, /\[\[research-creatine-safety\|Research Report: Creatine Safety\]\]/);

  const manifest = JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8"));
  assert.deepEqual(manifest.address_map, {
    "wiki/reports/research-creatine-safety.md": "c-000002",
    "wiki/sources/creatine-safety.md": "c-000001",
    "wiki/theses/thesis-creatine-safety.md": "c-000003"
  });

  const lint = lintVault(vault);
  const relevantFindings = lint.findings.filter(
    (finding) => !(finding.code === "empty-section" && finding.file === "wiki/index.md")
  );
  assert.deepEqual(relevantFindings, []);
});

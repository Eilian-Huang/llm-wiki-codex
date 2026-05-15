"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const FIXTURES = path.join(REPO_ROOT, "tests", "fixtures", "research-quality");
const QUALITY_REFERENCE = path.join(REPO_ROOT, "skills", "wiki-research", "references", "quality-review.md");
const RESEARCH_SKILL = path.join(REPO_ROOT, "skills", "wiki-research", "SKILL.md");

function runQuality(fixtureName) {
  return spawnSync(
    process.execPath,
    [
      path.join(REPO_ROOT, "scripts", "wiki-quality.js"),
      "evaluate-report",
      "--report",
      path.join(FIXTURES, fixtureName),
      "--json"
    ],
    { encoding: "utf8" }
  );
}

function parseResult(result) {
  assert.notEqual(result.stdout.trim(), "", result.stderr);
  return JSON.parse(result.stdout);
}

test("strong research report passes deterministic source-support evaluation", () => {
  const result = runQuality("strong-report.md");
  assert.equal(result.status, 0, result.stderr);

  const payload = parseResult(result);
  assert.equal(payload.mode, "evaluate-report");
  assert.equal(payload.band, "pass");
  assert.equal(payload.summary.claims.total, 2);
  assert.equal(payload.summary.claims.withSource, 2);
  assert.equal(payload.summary.sourceDiversity.sourcePages, 2);
  assert.equal(payload.summary.sourceDiversity.rawProvenance, 2);
  assert.equal(payload.summary.sections.rejectedSources, true);
  assert.equal(payload.summary.sections.followups, true);
  assert.match(payload.limits[0], /does not verify external truth/);
});

test("weak report with unsupported claims is flagged as a quality failure", () => {
  const result = runQuality("weak-report.md");
  assert.equal(result.status, 1);

  const payload = parseResult(result);
  assert.equal(payload.band, "fail");
  assert.equal(payload.summary.claims.total, 2);
  assert.equal(payload.summary.claims.withSource, 0);
  assert.equal(payload.findings.some((finding) => finding.code === "claims-without-source-support"), true);
  assert.equal(payload.findings.some((finding) => finding.code === "missing-raw-provenance"), true);
  assert.match(payload.limits[0], /does not verify external truth/);
});

test("structurally supported report with review findings returns review band", () => {
  const result = runQuality("review-report.md");
  assert.equal(result.status, 0, result.stderr);

  const payload = parseResult(result);
  assert.equal(payload.band, "review");
  assert.equal(payload.summary.claims.total, 1);
  assert.equal(payload.summary.claims.withSource, 1);
  assert.equal(payload.findings.some((finding) => finding.code === "missing-rejected-source-notes"), true);
});

test("malformed research report fails without pretending to fact-check", () => {
  const result = runQuality("malformed-report.md");
  assert.equal(result.status, 1);

  const payload = parseResult(result);
  assert.equal(payload.band, "fail");
  assert.equal(payload.findings.some((finding) => finding.code === "missing-report-frontmatter"), true);
  assert.equal(payload.summary.claims.total, 0);
  assert.match(payload.limits[0], /does not verify external truth/);
});

test("wiki research skill links deterministic quality findings to agentic review guidance", () => {
  const reference = require("node:fs").readFileSync(QUALITY_REFERENCE, "utf8");
  const skill = require("node:fs").readFileSync(RESEARCH_SKILL, "utf8");

  assert.match(skill, /references\/quality-review\.md/);
  assert.match(reference, /wiki-quality\.js evaluate-report/);
  assert.match(reference, /does not verify external truth/);
  assert.match(reference, /source diversity/);
  assert.match(reference, /reviewer judgment/);
});

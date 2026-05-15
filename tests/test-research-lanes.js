"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");
const RESEARCH_LANE_FIXTURES = path.join(REPO_ROOT, "tests", "fixtures", "research-lanes");
const LIVE_ORCHESTRATION_REFERENCE = path.join(
  REPO_ROOT,
  "skills",
  "wiki-research",
  "references",
  "live-orchestration.md"
);
const DEFAULT_LANES = ["academic", "technical", "applied", "trends", "contrarian"];
const DEEP_LANES = ["historical", "adjacent", "data"];

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-research-lanes-"));
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function runCli(...args) {
  return spawnSync(process.execPath, [path.join(REPO_ROOT, "scripts", "wiki-research.js"), ...args], {
    encoding: "utf8"
  });
}

function validPacket(overrides = {}) {
  return {
    lane: "academic",
    query: "peer reviewed creatine safety evidence",
    source_candidates: [
      {
        title: "Candidate Review",
        source: "https://example.test/review",
        reason: "Matches the lane question."
      }
    ],
    accepted_sources: [],
    rejected_sources: [
      {
        source: "https://example.test/forum",
        reason: "Unclear author and no primary evidence."
      }
    ],
    claims: [
      {
        claim: "Creatine safety evidence is strongest in healthy adults.",
        source: "Candidate Review"
      }
    ],
    confidence: "medium",
    status: "partial",
    followups: ["Find long-term safety data."],
    ...overrides
  };
}

test("lane packet validation normalizes accepted schema and rejects invalid status", () => {
  const dir = tempDir();
  const good = path.join(dir, "academic.packet.json");
  const bad = path.join(dir, "bad.packet.json");
  writeJson(good, validPacket({ accepted_sources: [path.join(dir, "source.md")] }));
  writeJson(bad, validPacket({ status: "done" }));

  const result = runCli("validate-lane-packet", "--packet", good, "--json");
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.mode, "validate-lane-packet");
  assert.equal(payload.valid, true);
  assert.equal(payload.packet.lane, "academic");
  assert.equal(payload.packet.status, "partial");
  assert.deepEqual(payload.packet.accepted_sources, [path.join(dir, "source.md")]);
  assert.deepEqual(payload.packet.rejected_sources[0], {
    source: "https://example.test/forum",
    reason: "Unclear author and no primary evidence."
  });

  const invalid = runCli("validate-lane-packet", "--packet", bad, "--json");
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /status/);
});

test("checked-in lane packet fixtures validate through the public helper", () => {
  const fixtureNames = ["academic.complete.json", "contrarian.blocked.json", "data.skipped.json"];
  const expectedStatuses = {
    "academic.complete.json": "complete",
    "contrarian.blocked.json": "blocked",
    "data.skipped.json": "skipped"
  };

  for (const fixtureName of fixtureNames) {
    const fixture = path.join(RESEARCH_LANE_FIXTURES, fixtureName);
    const result = runCli("validate-lane-packet", "--packet", fixture, "--json");
    assert.equal(result.status, 0, `${fixtureName}: ${result.stderr}`);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.valid, true);
    assert.equal(payload.packet.status, expectedStatuses[fixtureName]);
    assert.equal(Array.isArray(payload.packet.source_candidates), true);
    assert.equal(Array.isArray(payload.packet.accepted_sources), true);
    assert.equal(Array.isArray(payload.packet.rejected_sources), true);
    assert.equal(Array.isArray(payload.packet.followups), true);
  }
});

test("live orchestration reference gives every lane a JSON-only no-write prompt", () => {
  const reference = fs.readFileSync(LIVE_ORCHESTRATION_REFERENCE, "utf8");
  const lanes = [...DEFAULT_LANES, ...DEEP_LANES];

  assert.match(reference, /Parent Responsibilities/);
  assert.match(reference, /Parent Merge Checklist/);
  assert.match(reference, /validate-lane-packet/);
  assert.match(reference, /merge-lanes/);
  assert.doesNotMatch(reference, /\/autoresearch/);

  for (const lane of lanes) {
    const title = lane[0].toUpperCase() + lane.slice(1);
    assert.match(reference, new RegExp(`### ${title}`));
    assert.match(reference, new RegExp(`lane must be "${lane}"`));
  }

  const promptBlocks = reference.match(/```text[\s\S]*?```/g) || [];
  assert.equal(promptBlocks.length >= lanes.length, true);
  for (const lane of lanes) {
    const block = promptBlocks.find((item) => item.includes(`lane must be "${lane}"`));
    assert.ok(block, `missing prompt block for ${lane}`);
    assert.match(block, /Do not write to \.raw\/, \.vault-meta\/, wiki\/index\.md, wiki\/log\.md, wiki\/hot\.md, or any vault file\./);
    assert.match(block, /Return JSON only, matching the lane packet schema\./);
    assert.match(block, /Do not reserve DragonScale addresses\./);
  }
});

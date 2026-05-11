"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const REPO_ROOT = path.resolve(__dirname, "..");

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

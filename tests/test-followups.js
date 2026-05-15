"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { initVault } = require("../scripts/wiki-init");

const REPO_ROOT = path.resolve(__dirname, "..");
const FOLLOWUPS_SCRIPT = path.join(REPO_ROOT, "scripts", "wiki-followups.js");
const DASHBOARD_SCRIPT = path.join(REPO_ROOT, "scripts", "wiki-dashboard.js");
const RESEARCH_SKILL = path.join(REPO_ROOT, "skills", "wiki-research", "SKILL.md");
const QUALITY_REFERENCE = path.join(REPO_ROOT, "skills", "wiki-research", "references", "quality-review.md");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-followups-"));
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

function runFollowups(vault, ...args) {
  return spawnSync(process.execPath, [FOLLOWUPS_SCRIPT, "--vault", vault, ...args], { encoding: "utf8" });
}

function runDashboard(vault) {
  return spawnSync(process.execPath, [DASHBOARD_SCRIPT, "--vault", vault], { encoding: "utf8" });
}

function seedFollowupVault() {
  const vault = tempDir();
  initVault(vault, "Follow-up Wiki", { dragonscale: true });
  write(
    path.join(vault, "wiki", "reports", "research-a.md"),
    `---
type: report
title: "Research A"
---
# Research A

## Follow-ups

- [open] Find a randomized trial with dosage details.
- [blocked] Waiting for access to the cohort dataset.
- [completed] Confirm source page provenance.
`
  );
  write(
    path.join(vault, "wiki", "theses", "thesis-a.md"),
    `---
type: thesis
title: "Thesis A"
---
# Thesis A

## Durable Follow-ups

- blocked: Reconcile the thesis against a source that reports null effects.
`
  );
  write(
    path.join(vault, "wiki", "questions", "question-a.md"),
    `---
type: question
title: "Question A"
---
# Question A

## Follow-ups

- [ ] Recheck the answer when a newer meta-analysis is ingested.
- No durable follow-ups were supplied.
`
  );
  return vault;
}

test("follow-up collector scans reports, theses, and saved questions without writing", () => {
  const vault = seedFollowupVault();
  const reportFile = path.join(vault, "wiki", "reports", "research-a.md");
  const before = read(reportFile);

  const result = runFollowups(vault, "--json");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(read(reportFile), before);
  assert.equal(fs.existsSync(path.join(vault, "wiki", "meta", "followups.md")), false);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.mode, "collect-followups");
  assert.equal(payload.sourcesScanned, 3);
  assert.deepEqual(payload.counts, {
    total: 5,
    open: 2,
    blocked: 2,
    completed: 1
  });
  assert.equal(payload.items[0].sourcePath, "wiki/questions/question-a.md");
  assert.equal(payload.items[0].sourceHref, "../questions/question-a.md");
  assert.equal(payload.items.some((item) => item.sourcePath === "wiki/reports/research-a.md"), true);
  assert.equal(payload.items.some((item) => item.sourcePath === "wiki/theses/thesis-a.md"), true);
  assert.equal(payload.items.some((item) => item.status === "completed" && item.text === "Confirm source page provenance."), true);
});

test("follow-up collector writes an explicit meta summary only in write mode", () => {
  const vault = seedFollowupVault();
  const reportFile = path.join(vault, "wiki", "reports", "research-a.md");
  const before = read(reportFile);

  const result = runFollowups(vault, "--write", "--json");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(read(reportFile), before);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.summaryPath, "wiki/meta/followups.md");

  const summary = read(path.join(vault, "wiki", "meta", "followups.md"));
  assert.match(summary, /# Durable Follow-ups/);
  assert.match(summary, /\[Research A\]\(\.\.\/reports\/research-a\.md\)/);
  assert.match(summary, /Find a randomized trial with dosage details\./);
  assert.doesNotMatch(summary, /\/wiki tasks/);
  assert.doesNotMatch(summary, /\/wiki inventory/);
});

test("dashboard shows follow-up counts when the collector is available", () => {
  const vault = seedFollowupVault();
  const result = runDashboard(vault);
  assert.equal(result.status, 0, result.stderr);

  const payload = JSON.parse(result.stdout);
  assert.equal(payload.followups.status, "warning");
  assert.equal(payload.followups.count, 5);
  assert.deepEqual(payload.followups.counts, {
    total: 5,
    open: 2,
    blocked: 2,
    completed: 1
  });
});

test("wiki research guidance keeps follow-ups as goal handoff candidates, not public task commands", () => {
  const skill = read(RESEARCH_SKILL);
  const reference = read(QUALITY_REFERENCE);

  assert.match(skill, /wiki-followups\.js --vault/);
  assert.match(skill, /--write/);
  assert.match(reference, /future `\/goal` objectives/);
  assert.match(reference, /Do not convert the backlog into `\/wiki inventory` or `\/wiki tasks`/);
});

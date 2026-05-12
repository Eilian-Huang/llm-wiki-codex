"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { initVault } = require("../scripts/wiki-init");
const {
  hasDragonScale,
  initDragonScale,
  peekAddress,
  reserveAddress,
  rebuildAddressCounter,
  readDragonScaleStatus
} = require("../scripts/lib/dragonscale");

const REPO_ROOT = path.resolve(__dirname, "..");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-dragonscale-"));
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

function read(file) {
  return fs.readFileSync(file, "utf8");
}

function runCli(vault, ...args) {
  return spawnSync(process.execPath, [path.join(REPO_ROOT, "scripts", "wiki-dragonscale.js"), "--vault", vault, ...args], {
    encoding: "utf8"
  });
}

function listRelativeFiles(root) {
  const out = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else out.push(path.relative(root, full).replace(/\\/g, "/"));
    }
  }
  walk(root);
  return out.sort();
}

test("DragonScale library provisions vault-local state and manages deterministic addresses", () => {
  const vault = tempDir();
  initVault(vault, "Dragon Wiki");

  write(path.join(vault, ".vault-meta", "legacy-pages.txt"), "KEEP\n");

  assert.equal(hasDragonScale(vault), false);
  const initResult = initDragonScale(vault);
  assert.equal(initResult.created.counter, true);
  assert.equal(initResult.created.legacyPages, false);
  assert.equal(initResult.created.thresholds, true);
  assert.equal(initResult.created.manifest, false);

  assert.equal(hasDragonScale(vault), true);
  assert.equal(read(path.join(vault, ".vault-meta", "legacy-pages.txt")), "KEEP\n");
  assert.deepEqual(JSON.parse(read(path.join(vault, ".vault-meta", "tiling-thresholds.json"))), {
    fold: { default_k: 3, min_entries: 4 },
    boundary: { top_default: 10, recency_half_life_days: 30 },
    semantic_tiling: {
      enabled: false,
      status: "skipped",
      reason: "local embeddings unavailable by default"
    }
  });

  assert.equal(peekAddress(vault), "c-000001");
  assert.equal(reserveAddress(vault), "c-000001");
  assert.equal(peekAddress(vault), "c-000002");

  write(
    path.join(vault, "wiki", "concepts", "alpha.md"),
    "---\naddress: c-000007\n---\n# Alpha\n\nLinked to c-000009 in body.\n"
  );
  const rebuilt = rebuildAddressCounter(vault);
  assert.equal(rebuilt.maxAddress, "c-000009");
  assert.equal(rebuilt.nextCounter, 10);
  assert.equal(rebuilt.nextAddress, "c-000010");
  assert.equal(peekAddress(vault), "c-000010");

  const status = readDragonScaleStatus(vault);
  assert.deepEqual(
    {
      enabled: status.enabled,
      nextCounter: status.nextCounter,
      nextAddress: status.nextAddress,
      manifestPresent: status.manifestPresent
    },
    {
      enabled: true,
      nextCounter: 10,
      nextAddress: "c-000010",
      manifestPresent: true
    }
  );
});

test("DragonScale CLI init, status, and address commands match the helper contract", () => {
  const vault = tempDir();
  initVault(vault, "CLI Dragon Wiki");

  const beforeStatus = runCli(vault, "status");
  assert.equal(beforeStatus.status, 0);
  assert.deepEqual(JSON.parse(beforeStatus.stdout), {
    vault,
    enabled: false,
    manifestPresent: true,
    nextCounter: null,
    nextAddress: null,
    files: {
      counter: false,
      legacyPages: false,
      thresholds: false
    }
  });

  const initResult = runCli(vault, "init");
  assert.equal(initResult.status, 0);
  assert.match(initResult.stdout, /initialized DragonScale/i);

  assert.equal(runCli(vault, "address", "--peek").stdout.trim(), "c-000001");
  assert.equal(runCli(vault, "address").stdout.trim(), "c-000001");
  assert.equal(runCli(vault, "address", "--peek").stdout.trim(), "c-000002");

  write(path.join(vault, "wiki", "reports", "counter-source.md"), "---\n---\nBody c-000123\n");
  const rebuildResult = runCli(vault, "address", "--rebuild");
  assert.equal(rebuildResult.status, 0);
  assert.equal(rebuildResult.stdout.trim(), "c-000124");

  const afterStatus = JSON.parse(runCli(vault, "status").stdout);
  assert.equal(afterStatus.enabled, true);
  assert.equal(afterStatus.nextCounter, 124);
  assert.equal(afterStatus.nextAddress, "c-000124");
});

test("DragonScale fold supports dry-run, commit, and duplicate detection", () => {
  const vault = tempDir();
  initVault(vault, "Fold Dragon Wiki");
  initDragonScale(vault);

  const log = [
    "---",
    "type: meta",
    'title: "Log"',
    "created: 2026-05-10",
    "updated: 2026-05-10",
    "tags: []",
    "status: active",
    "---",
    "# Log",
    ""
  ];

  for (let index = 1; index <= 8; index += 1) {
    log.push(`## [2026-05-${String(index).padStart(2, "0")}] ingest | Entry ${index}`);
    log.push(`- Page: [[entry-${index}|Entry ${index}]] (wiki/sources/entry-${index}.md)`);
    log.push(`- Note: Observation ${index}`);
    log.push("");
  }
  write(path.join(vault, "wiki", "log.md"), `${log.join("\n")}\n`);

  const dryRun = runCli(vault, "fold", "--dry-run", "--k", "3");
  assert.equal(dryRun.status, 0);
  const dryRunPayload = JSON.parse(dryRun.stdout);
  assert.equal(dryRunPayload.dryRun, true);
  assert.equal(dryRunPayload.entryCount, 8);
  assert.equal(fs.existsSync(path.join(vault, "wiki", "folds", `${dryRunPayload.foldId}.md`)), false);

  const commit = runCli(vault, "fold", "--commit", "--k", "3");
  assert.equal(commit.status, 0);
  const commitPayload = JSON.parse(commit.stdout);
  assert.equal(commitPayload.foldId, dryRunPayload.foldId);
  assert.equal(commitPayload.committed, true);

  const foldFile = path.join(vault, "wiki", "folds", `${commitPayload.foldId}.md`);
  assert.equal(fs.existsSync(foldFile), true);
  assert.match(read(foldFile), /Entry 8/);
  assert.match(read(foldFile), /Entry 1/);
  assert.match(read(path.join(vault, "wiki", "folds", "_index.md")), new RegExp(commitPayload.foldId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(read(path.join(vault, "wiki", "index.md")), /## folds/);
  assert.match(read(path.join(vault, "wiki", "log.md")), new RegExp(`fold \\| ${commitPayload.foldId}`));

  const duplicate = runCli(vault, "fold", "--commit", "--k", "3");
  assert.notEqual(duplicate.status, 0);
  assert.match(duplicate.stderr, /duplicate/i);
});

test("DragonScale boundary JSON is read-only and skips cleanly when metadata is absent", () => {
  const vault = tempDir();
  initVault(vault, "Boundary Dragon Wiki");

  const skipped = runCli(vault, "boundary", "--json", "--top", "5");
  assert.equal(skipped.status, 0);
  assert.deepEqual(JSON.parse(skipped.stdout), {
    ok: true,
    skipped: true,
    reason: "DragonScale is not initialized for this vault.",
    items: []
  });

  initDragonScale(vault);
  write(
    path.join(vault, "wiki", "concepts", "alpha.md"),
    "---\ntitle: Alpha\nupdated: 2026-05-10\n---\n# Alpha\n\n[[beta]] [[gamma]] [[delta]]\n\n```text\n[[epsilon]] [[zeta]]\n```\n"
  );
  write(
    path.join(vault, "wiki", "entities", "beta.md"),
    "---\ntitle: Beta\nupdated: 2026-05-09\n---\n# Beta\n\n[[gamma]]\n"
  );
  write(
    path.join(vault, "wiki", "reports", "gamma.md"),
    "---\ntitle: Gamma\nupdated: 2026-05-08\n---\n# Gamma\n\n"
  );
  write(
    path.join(vault, "wiki", "sources", "delta.md"),
    "---\ntitle: Delta\nupdated: 2026-05-07\n---\n# Delta\n\n[[gamma]]\n"
  );
  write(
    path.join(vault, "wiki", "concepts", "epsilon.md"),
    "---\ntitle: Epsilon\nupdated: 2026-05-06\n---\n# Epsilon\n\n"
  );
  write(
    path.join(vault, "wiki", "concepts", "zeta.md"),
    "---\ntitle: Zeta\nupdated: 2026-05-05\n---\n# Zeta\n\n"
  );

  const beforeFiles = listRelativeFiles(vault);
  const beforeLog = read(path.join(vault, "wiki", "log.md"));
  const beforeIndex = read(path.join(vault, "wiki", "index.md"));

  const result = runCli(vault, "boundary", "--json", "--top", "3");
  assert.equal(result.status, 0);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ok, true);
  assert.equal(payload.skipped, false);
  assert.equal(payload.items.length, 3);
  assert.equal(payload.items[0].file, "wiki/concepts/alpha.md");
  assert.equal(payload.items[0].score, 3);
  assert.deepEqual(payload.items[0].reasons, ["outbound=3", "inbound=0", "score=3"]);
  assert.deepEqual(listRelativeFiles(vault), beforeFiles);
  assert.equal(read(path.join(vault, "wiki", "log.md")), beforeLog);
  assert.equal(read(path.join(vault, "wiki", "index.md")), beforeIndex);
});

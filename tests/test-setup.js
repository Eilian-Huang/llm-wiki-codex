"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const childProcess = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const setupScript = path.join(__dirname, "..", "scripts", "wiki-setup.js");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-setup-"));
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeRegistry(file, registry) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(registry, null, 2)}\n`, "utf8");
}

function runCli(args) {
  return childProcess.spawnSync(process.execPath, [setupScript, ...args], {
    encoding: "utf8"
  });
}

function runProgrammatic(options) {
  const inline = `
const { setupWiki } = require(${JSON.stringify(setupScript)});
const options = JSON.parse(process.argv[1]);
const result = setupWiki(options);
process.stdout.write(JSON.stringify(result));
`;
  return childProcess.spawnSync(process.execPath, ["-e", inline, JSON.stringify(options)], {
    encoding: "utf8"
  });
}

test("programmatic setup creates a new registry and initializes DragonScale by default", () => {
  const registryPath = path.join(tempDir(), "vaults.json");
  const vault = tempDir();
  const result = runProgrammatic({
    wiki: "nutrition",
    vault,
    title: "Nutrition Wiki",
    registryPath
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const output = JSON.parse(result.stdout);
  const registry = readJson(registryPath);

  assert.equal(registry.default, "nutrition");
  assert.equal(registry.vaults.nutrition, path.resolve(vault));
  assert.equal(output.defaultWiki, "nutrition");
  assert.equal(output.dragonscale.enabled, true);
  assert.equal(output.lint.ok, true);
  assert.equal(fs.statSync(path.join(vault, ".vault-meta")).isDirectory(), true);
});

test("programmatic setup merges registry entries and preserves an existing default", () => {
  const registryPath = path.join(tempDir(), "vaults.json");
  const workVault = tempDir();
  const nutritionVault = tempDir();

  writeRegistry(registryPath, {
    default: "work",
    vaults: {
      work: workVault
    }
  });

  const result = runProgrammatic({
    wiki: "nutrition",
    vault: nutritionVault,
    title: "Nutrition Wiki",
    registryPath
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const output = JSON.parse(result.stdout);
  const registry = readJson(registryPath);

  assert.equal(registry.default, "work");
  assert.deepEqual(registry.vaults, {
    work: path.resolve(workVault),
    nutrition: path.resolve(nutritionVault)
  });
  assert.equal(output.defaultWiki, "work");
});

test("cli --default switches the registry default to the configured wiki", () => {
  const registryPath = path.join(tempDir(), "vaults.json");
  const workVault = tempDir();
  const nutritionVault = tempDir();

  writeRegistry(registryPath, {
    default: "work",
    vaults: {
      work: workVault
    }
  });

  const result = runCli([
    "--wiki",
    "nutrition",
    "--vault",
    nutritionVault,
    "--title",
    "Nutrition Wiki",
    "--registry",
    registryPath,
    "--default"
  ]);

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const registry = readJson(registryPath);
  assert.equal(registry.default, "nutrition");
  assert.match(result.stdout, /default/i);
});

test("setup preserves V1-style init when --no-dragonscale is requested", () => {
  const registryPath = path.join(tempDir(), "vaults.json");
  const vault = tempDir();

  const result = runProgrammatic({
    wiki: "migration",
    vault,
    title: "Migration Wiki",
    registryPath,
    dragonscale: false
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  const output = JSON.parse(result.stdout);
  assert.equal(output.dragonscale.enabled, false);
  assert.equal(fs.existsSync(path.join(vault, ".vault-meta")), false);
});

test("setup forwards optional init presets while registering a named vault", () => {
  const registryPath = path.join(tempDir(), "vaults.json");
  const vault = tempDir();

  const result = runCli([
    "--wiki",
    "repo",
    "--vault",
    vault,
    "--title",
    "Repository Wiki",
    "--registry",
    registryPath,
    "--preset",
    "repo"
  ]);

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(fs.existsSync(path.join(vault, "wiki", "meta", "presets", "repo.md")), true);
  assert.equal(fs.existsSync(path.join(vault, "_templates", "repo-map.md")), true);
});

test("setup rejects relative vault paths", () => {
  const result = runCli([
    "--wiki",
    "nutrition",
    "--vault",
    "relative\\vault",
    "--title",
    "Nutrition Wiki",
    "--registry",
    path.join(tempDir(), "vaults.json")
  ]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /absolute/i);
});

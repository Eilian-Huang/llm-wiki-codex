"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { defaultRegistryPath, resolveVault, validateRegistry } = require("../scripts/lib/vault");
const { main } = require("../scripts/wiki-registry");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-registry-"));
}

function writeRegistry(registry) {
  const dir = tempDir();
  const file = path.join(dir, "vaults.json");
  fs.writeFileSync(file, `${JSON.stringify(registry, null, 2)}\n`, "utf8");
  return file;
}

test("default registry path uses USERPROFILE when present", () => {
  const resolved = defaultRegistryPath({ USERPROFILE: "C:\\Users\\test" });
  assert.match(resolved, /llm-wiki-codex[\\/]vaults\.json$/);
  assert.match(resolved, /Users[\\/]test/);
});

test("resolves default and explicit wiki aliases", () => {
  const nutrition = tempDir();
  const work = tempDir();
  const registry = writeRegistry({ default: "nutrition", vaults: { nutrition, work } });
  assert.equal(resolveVault({ registryPath: registry }), path.resolve(nutrition));
  assert.equal(resolveVault({ wiki: "work", registryPath: registry }), path.resolve(work));
});

test("rejects missing aliases and relative vault paths", () => {
  const registry = writeRegistry({ default: "nutrition", vaults: { nutrition: tempDir() } });
  assert.throws(() => resolveVault({ wiki: "missing", registryPath: registry }), /Unknown wiki alias/);
  assert.deepEqual(validateRegistry({ default: "bad", vaults: { bad: "relative/path" } }), ["Vault 'bad' path is not absolute: relative/path"]);
});

test("registry CLI returns nonzero for missing registry without throwing", () => {
  const missing = path.join(tempDir(), "missing.json");
  const originalError = console.error;
  console.error = () => {};
  try {
    assert.equal(main(["validate", "--registry", missing]), 1);
  } finally {
    console.error = originalError;
  }
});

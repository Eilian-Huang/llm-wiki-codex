"use strict";

const path = require("node:path");
const { readJson } = require("./fs");

function defaultRegistryPath(env = process.env) {
  const home = env.USERPROFILE || env.HOME;
  if (!home) throw new Error("Cannot resolve registry path: USERPROFILE or HOME is required.");
  return path.resolve(home, ".config", "llm-wiki-codex", "vaults.json");
}

function loadRegistry(registryPath) {
  const registry = readJson(registryPath);
  if (!registry || typeof registry !== "object" || !registry.vaults || typeof registry.vaults !== "object") {
    throw new Error("Invalid vault registry: expected { default, vaults }.");
  }
  return registry;
}

function validateRegistry(registry) {
  const findings = [];
  if (!registry.default) findings.push("Registry is missing default alias.");
  if (!registry.vaults || typeof registry.vaults !== "object") {
    findings.push("Registry is missing vaults map.");
    return findings;
  }
  if (registry.default && !registry.vaults[registry.default]) {
    findings.push(`Default alias '${registry.default}' is not present in vaults.`);
  }
  for (const [name, vaultPath] of Object.entries(registry.vaults)) {
    if (!path.isAbsolute(vaultPath)) findings.push(`Vault '${name}' path is not absolute: ${vaultPath}`);
  }
  return findings;
}

function resolveVault({ wiki, registryPath, cwd } = {}) {
  const selectedRegistryPath = registryPath || defaultRegistryPath();
  const registry = loadRegistry(selectedRegistryPath);
  const findings = validateRegistry(registry);
  if (findings.length) throw new Error(findings.join("\n"));

  const alias = wiki || registry.default;
  if (!alias) throw new Error("No wiki alias provided and registry has no default.");
  const vaultPath = registry.vaults[alias];
  if (!vaultPath) throw new Error(`Unknown wiki alias '${alias}'.`);
  if (!path.isAbsolute(vaultPath)) throw new Error(`Vault path for '${alias}' is not absolute: ${vaultPath}`);
  return path.resolve(cwd || process.cwd(), vaultPath);
}

module.exports = { defaultRegistryPath, loadRegistry, validateRegistry, resolveVault };

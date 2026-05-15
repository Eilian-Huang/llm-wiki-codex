#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { defaultRegistryPath, loadRegistry, validateRegistry } = require("./lib/vault");
const { ensureDir, writeJson } = require("./lib/fs");
const { readDragonScaleStatus } = require("./lib/dragonscale");
const { initVault } = require("./wiki-init");
const { generateIndexes } = require("./wiki-index");
const { lintVault } = require("./wiki-lint");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--default" || arg === "--no-dragonscale") {
      args[arg.slice(2)] = true;
      continue;
    }
    if (arg.startsWith("--")) {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error(`Missing value for ${arg}`);
      }
      args[arg.slice(2)] = next;
      i += 1;
    }
  }
  return args;
}

function usage() {
  return 'Usage: node scripts/wiki-setup.js --wiki <name> --vault <absolute-path> --title "Wiki Title" [--preset research|repo] [--registry <path>] [--default] [--no-dragonscale]';
}

function assertAbsoluteVault(vault) {
  if (!vault) throw new Error("--vault is required.");
  if (!path.isAbsolute(vault)) throw new Error(`--vault must be absolute: ${vault}`);
}

function readRegistryState(registryPath) {
  const file = path.resolve(registryPath);
  if (!fs.existsSync(file)) {
    return {
      exists: false,
      path: file,
      registry: { vaults: {} }
    };
  }

  const registry = loadRegistry(file);
  const findings = validateRegistry(registry).filter((finding) => !finding.startsWith("Registry is missing default alias."));
  if (findings.length) throw new Error(findings.join("\n"));

  return {
    exists: true,
    path: file,
    registry
  };
}

function buildRegistry({ registryState, wiki, vault, makeDefault }) {
  const vaultPath = path.resolve(vault);
  const current = registryState.registry;
  const vaults = { ...current.vaults, [wiki]: vaultPath };
  const preserveDefault = current.default && vaults[current.default];
  const defaultWiki = makeDefault || !preserveDefault ? wiki : current.default;
  const registry = { default: defaultWiki, vaults };
  const findings = validateRegistry(registry);
  if (findings.length) throw new Error(findings.join("\n"));
  return registry;
}

function summarizeLint(lint) {
  return {
    ok: lint.ok,
    findings: lint.findings.length,
    skipped: (lint.skipped || []).length
  };
}

function formatLintErrors(lint) {
  return lint.findings.map((finding) => `${finding.severity} ${finding.code} ${finding.file}: ${finding.message}`).join("\n");
}

function setupWiki({
  wiki,
  vault,
  title,
  registryPath = defaultRegistryPath(),
  makeDefault = false,
  dragonscale = true,
  preset = null
} = {}) {
  if (!wiki) throw new Error("--wiki is required.");
  if (!title) throw new Error("--title is required.");
  assertAbsoluteVault(vault);

  const registryState = readRegistryState(registryPath);
  const nextRegistry = buildRegistry({
    registryState,
    wiki,
    vault,
    makeDefault
  });
  const registryFile = registryState.path;
  const beforeText = fs.existsSync(registryFile) ? fs.readFileSync(registryFile, "utf8") : null;

  ensureDir(path.dirname(registryFile));
  writeJson(registryFile, nextRegistry);

  const resolvedVault = path.resolve(vault);
  initVault(resolvedVault, title, { dragonscale, preset });
  const generated = generateIndexes(resolvedVault);
  const lint = lintVault(resolvedVault);
  if (!lint.ok) {
    throw new Error(`Setup lint failed:\n${formatLintErrors(lint)}`);
  }

  return {
    wiki,
    vault: resolvedVault,
    registryPath: registryFile,
    defaultWiki: nextRegistry.default,
    registryCreated: !registryState.exists,
    registryUpdated: beforeText !== `${JSON.stringify(nextRegistry, null, 2)}\n`,
    indexesWritten: generated.size,
    dragonscale: (() => {
      const status = readDragonScaleStatus(resolvedVault);
      return {
        enabled: status.enabled,
        nextAddress: status.nextAddress
      };
    })(),
    lint: summarizeLint(lint)
  };
}

function cliSummary(result) {
  const dragonscale = result.dragonscale.enabled
    ? `enabled (${result.dragonscale.nextAddress || "pending"})`
    : "disabled";
  return [
    `Configured wiki '${result.wiki}' at ${result.vault}`,
    `Registry: ${result.registryPath}`,
    `Default wiki: ${result.defaultWiki}`,
    `DragonScale: ${dragonscale}`
  ].join("\n");
}

function main(argv = process.argv.slice(2)) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    console.error(usage());
    return 2;
  }

  if (!args.wiki || !args.vault || !args.title) {
    console.error(usage());
    return 2;
  }

  try {
    const result = setupWiki({
      wiki: args.wiki,
      vault: args.vault,
      title: args.title,
      registryPath: args.registry || defaultRegistryPath(),
      makeDefault: Boolean(args.default),
      dragonscale: !args["no-dragonscale"],
      preset: args.preset
    });
    console.log(cliSummary(result));
    return 0;
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  buildRegistry,
  cliSummary,
  main,
  parseArgs,
  setupWiki
};

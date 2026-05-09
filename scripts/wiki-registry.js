#!/usr/bin/env node
"use strict";

const { defaultRegistryPath, loadRegistry, resolveVault, validateRegistry } = require("./lib/vault");

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      args[arg.slice(2)] = argv[i + 1];
      i += 1;
    } else {
      args._.push(arg);
    }
  }
  return args;
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const command = args._[0];
  const registryPath = args.registry || defaultRegistryPath();

  try {
    if (command === "resolve") {
      console.log(resolveVault({ wiki: args.wiki, registryPath }));
      return 0;
    }

    if (command === "validate") {
      const registry = loadRegistry(registryPath);
      const findings = validateRegistry(registry);
      if (findings.length) {
        for (const finding of findings) console.error(finding);
        return 1;
      }
      console.log("ok");
      return 0;
    }
  } catch (error) {
    console.error(error.message);
    return 1;
  }

  console.error("Usage: node scripts/wiki-registry.js <resolve|validate> [--wiki name] [--registry path]");
  return 2;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { main, parseArgs };

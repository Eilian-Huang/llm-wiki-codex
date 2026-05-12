#!/usr/bin/env node
"use strict";

const path = require("node:path");
const {
  initDragonScale,
  peekAddress,
  rebuildAddressCounter,
  readBoundary,
  readDragonScaleStatus,
  reserveAddress,
  runFold,
  runSemanticTiling
} = require("./lib/dragonscale");

function parseArgs(argv) {
  const args = { _: [], flags: {} };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) {
      args._.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[index + 1];
    if (next && !next.startsWith("--")) {
      args.flags[key] = next;
      index += 1;
    } else {
      args.flags[key] = true;
    }
  }
  return args;
}

function usage() {
  return [
    "Usage:",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> init",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> status",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> address --peek",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> address",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> address --rebuild",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> fold --dry-run --k 3",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> fold --commit --k 3",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> boundary --json --top 5",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> tile --peek [--json]",
    "  node scripts/wiki-dragonscale.js --vault <absolute-path> tile --provider <local-json> --report wiki/meta/tiling-report.md [--json]"
  ].join("\n");
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const vault = args.flags.vault ? path.resolve(args.flags.vault) : null;
  const command = args._[0];

  if (!vault || !command) {
    console.error(usage());
    return 2;
  }

  try {
    if (command === "init") {
      initDragonScale(vault);
      console.log(`initialized DragonScale for ${vault}`);
      return 0;
    }

    if (command === "status") {
      console.log(JSON.stringify(readDragonScaleStatus(vault)));
      return 0;
    }

    if (command === "address") {
      if (args.flags.rebuild) {
        console.log(rebuildAddressCounter(vault).nextAddress);
        return 0;
      }
      if (args.flags.peek) {
        console.log(peekAddress(vault));
        return 0;
      }
      console.log(reserveAddress(vault));
      return 0;
    }

    if (command === "fold") {
      const k = Number.parseInt(String(args.flags.k || 3), 10);
      if (!Number.isInteger(k) || k < 0) {
        throw new Error("--k must be a non-negative integer.");
      }
      if (!args.flags["dry-run"] && !args.flags.commit) {
        throw new Error("fold requires --dry-run or --commit.");
      }
      console.log(JSON.stringify(runFold(vault, { k, commit: Boolean(args.flags.commit) })));
      return 0;
    }

    if (command === "boundary") {
      const top = Number.parseInt(String(args.flags.top || 10), 10);
      const result = readBoundary(vault, top);
      if (args.flags.json) {
        console.log(JSON.stringify(result));
      } else if (result.skipped) {
        console.log(result.reason);
      } else {
        for (const item of result.items) {
          console.log(`${item.score}\t${item.file}\t${item.title}`);
        }
      }
      return 0;
    }

    if (command === "tile") {
      const result = runSemanticTiling(vault, {
        peek: Boolean(args.flags.peek),
        provider: args.flags.provider || args.flags["provider-config"],
        report: args.flags.report,
        rebuildCache: Boolean(args.flags["rebuild-cache"])
      });
      if (args.flags.json) {
        console.log(JSON.stringify(result));
      } else if (result.skipped) {
        console.log(`${result.status}: ${result.reason}`);
      } else {
        console.log(`${result.status}\t${result.pairCount} semantic tiling pair(s)`);
        if (result.reportFile) console.log(`report\t${result.reportFile}`);
        if (result.cacheFile) console.log(`cache\t${result.cacheFile}`);
      }
      return 0;
    }

    console.error(usage());
    return 2;
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { main, parseArgs };

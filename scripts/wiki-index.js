#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { ensureDir, readText, writeText } = require("./lib/fs");
const { parseFrontmatter } = require("./lib/frontmatter");

const COMPILED_DIRS = ["sources", "entities", "concepts", "comparisons", "questions", "domains", "theses", "reports"];
const OPTIONAL_COMPILED_DIRS = ["folds"];

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith("--")) {
      args[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

function listMarkdown(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md") && name !== "_index.md")
    .sort()
    .map((name) => path.join(dir, name));
}

function firstSentence(body) {
  const line = body
    .split(/\r?\n/)
    .map((item) => item.trim())
    .find((item) => item && !item.startsWith("#") && !item.startsWith("|"));
  if (!line) return "";
  const match = line.match(/^(.+?[.!?])(?:\s|$)/);
  return (match ? match[1] : line).replace(/\|/g, "\\|");
}

function pageRow(file, wikiRoot, fromDir) {
  const parsed = parseFrontmatter(readText(file));
  const data = parsed.data;
  const linkTarget = path.relative(fromDir, file).replace(/\\/g, "/");
  const display = path.basename(file);
  const tags = Array.isArray(data.tags) ? data.tags.join(", ") : "";
  return {
    file,
    row: `| [${display}](${linkTarget}) | ${(data.summary || firstSentence(parsed.body)).replace(/\|/g, "\\|")} | ${tags} | ${data.updated || ""} |`
  };
}

function table(title, rows) {
  return [
    `# ${title}`,
    "",
    "| File | Summary | Tags | Updated |",
    "|------|---------|------|---------|",
    ...rows
  ].join("\n");
}

function indexDirs(vault) {
  const wikiRoot = path.join(vault, "wiki");
  return [
    ...COMPILED_DIRS,
    ...OPTIONAL_COMPILED_DIRS.filter((dirName) => fs.existsSync(path.join(wikiRoot, dirName)))
  ];
}

function buildSubIndex(vault, dirName) {
  const wikiRoot = path.join(vault, "wiki");
  const dir = path.join(wikiRoot, dirName);
  const rows = listMarkdown(dir).map((file) => pageRow(file, wikiRoot, dir).row);
  return table(`${dirName} Index`, rows);
}

function buildMasterIndex(vault) {
  const wikiRoot = path.join(vault, "wiki");
  const sections = [];
  for (const dirName of indexDirs(vault)) {
    const dir = path.join(wikiRoot, dirName);
    const rows = listMarkdown(dir).map((file) => pageRow(file, wikiRoot, wikiRoot).row);
    sections.push([`## ${dirName}`, "", "| File | Summary | Tags | Updated |", "|------|---------|------|---------|", ...rows].join("\n"));
  }
  return `# Wiki Index\n\n${sections.join("\n\n")}\n`;
}

function generateIndexes(vault, { write = true } = {}) {
  const wikiRoot = path.join(vault, "wiki");
  ensureDir(wikiRoot);
  const outputs = new Map();
  outputs.set(path.join(wikiRoot, "index.md"), buildMasterIndex(vault));
  for (const dirName of indexDirs(vault)) {
    const dir = path.join(wikiRoot, dirName);
    ensureDir(dir);
    outputs.set(path.join(dir, "_index.md"), `${buildSubIndex(vault, dirName)}\n`);
  }
  if (write) {
    for (const [file, content] of outputs) writeText(file, content);
  }
  return outputs;
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.vault) {
    console.error("Usage: node scripts/wiki-index.js --vault <absolute-path>");
    return 2;
  }
  try {
    generateIndexes(path.resolve(args.vault));
    console.log("index updated");
    return 0;
  } catch (error) {
    console.error(error.stack || error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { COMPILED_DIRS, OPTIONAL_COMPILED_DIRS, generateIndexes, buildMasterIndex };

"use strict";

const fs = require("node:fs");
const path = require("node:path");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readText(file) {
  return fs.readFileSync(file, "utf8");
}

function writeText(file, text) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, text, "utf8");
}

function readJson(file) {
  return JSON.parse(readText(file));
}

function writeJson(file, value) {
  writeText(file, `${JSON.stringify(value, null, 2)}\n`);
}

function pathExists(target) {
  return fs.existsSync(target);
}

function writeTextIfMissing(file, text) {
  if (pathExists(file)) return false;
  writeText(file, text);
  return true;
}

module.exports = {
  ensureDir,
  readText,
  writeText,
  readJson,
  writeJson,
  pathExists,
  writeTextIfMissing
};

#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { ensureDir, readJson, writeJson } = require("./lib/fs");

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

function canvasPath(vault, name) {
  if (!/^[A-Za-z0-9_-]+$/.test(name)) throw new Error(`Invalid canvas name: ${name}`);
  return path.join(vault, "wiki", "canvases", `${name}.canvas`);
}

function slug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "node";
}

function displayName(name) {
  return name
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

function toPosix(value) {
  return value.replace(/\\/g, "/");
}

function resolveVaultRelativeFile(vault, relativeFile) {
  const root = path.resolve(vault);
  const normalized = toPosix(String(relativeFile || "").trim());
  if (!normalized) throw new Error("Missing --file <vault-relative-path>.");
  if (path.isAbsolute(normalized) || /^[A-Za-z]:/.test(normalized)) {
    throw new Error("Canvas file node paths must be vault-relative.");
  }

  const target = path.resolve(root, normalized);
  const relative = toPosix(path.relative(root, target));
  if (relative.startsWith("../") || relative === ".." || path.isAbsolute(relative)) {
    throw new Error("Canvas file node target must stay inside the vault.");
  }
  if (!fs.existsSync(target)) throw new Error(`Canvas file node target does not exist: ${relative}`);
  return { target, relative };
}

function fileNodeDimensions(relativeFile) {
  const extension = path.extname(relativeFile).toLowerCase();
  if ([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".avif"].includes(extension)) {
    return { width: 420, height: 260 };
  }
  if (extension === ".pdf") {
    return { width: 480, height: 620 };
  }
  return { width: 360, height: 240 };
}

function starterCanvas(name) {
  return {
    nodes: [
      {
        id: "title",
        type: "text",
        text: `# ${displayName(name)}\n\nDrop images, PDFs, and notes here.`,
        x: -400,
        y: -300,
        width: 400,
        height: 120,
        color: "6"
      },
      {
        id: "zone-default",
        type: "group",
        label: "General",
        x: -400,
        y: -140,
        width: 800,
        height: 400,
        color: "4"
      }
    ],
    edges: []
  };
}

function readCanvas(file) {
  if (!fs.existsSync(file)) return { nodes: [], edges: [] };
  const value = readJson(file);
  if (!Array.isArray(value.nodes) || !Array.isArray(value.edges)) throw new Error("Invalid canvas JSON.");
  return value;
}

function createCanvas(vault, name) {
  const file = canvasPath(vault, name);
  ensureDir(path.dirname(file));
  if (!fs.existsSync(file)) writeJson(file, starterCanvas(name));
  return file;
}

function nextNodeId(canvas, prefix, seed) {
  const used = new Set(canvas.nodes.map((node) => node.id));
  const base = `${prefix}-${slug(seed)}`;
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

function findZone(canvas, label = "General") {
  return canvas.nodes.find((node) => node.type === "group" && node.label === label) || null;
}

function nextPosition(canvas, width, height, zoneLabel = "General") {
  const zone = findZone(canvas, zoneLabel);
  if (!zone) {
    const maxY = canvas.nodes.reduce((current, node) => Math.max(current, node.y + (node.height || 0)), 0);
    return { x: 0, y: maxY + 60 };
  }

  const paddingX = 40;
  const paddingY = 50;
  const gapX = 40;
  const gapY = 40;
  const columns = Math.max(1, Math.floor((zone.width - paddingX * 2 + gapX) / (width + gapX)));
  const nodesInZone = canvas.nodes.filter((node) => {
    if (node.type === "group") return false;
    const nodeWidth = node.width || 0;
    const nodeHeight = node.height || 0;
    return (
      node.x >= zone.x &&
      node.y >= zone.y &&
      node.x + nodeWidth <= zone.x + zone.width &&
      node.y + nodeHeight <= zone.y + zone.height
    );
  });
  const index = nodesInZone.length;

  return {
    x: zone.x + paddingX + (index % columns) * (width + gapX),
    y: zone.y + paddingY + Math.floor(index / columns) * (height + gapY)
  };
}

function addFileNode(vault, canvasName, relativeFile) {
  const { relative: normalized } = resolveVaultRelativeFile(vault, relativeFile);
  const file = createCanvas(vault, canvasName);
  const canvas = readCanvas(file);
  if (!canvas.nodes.some((node) => node.type === "file" && node.file === normalized)) {
    const dimensions = fileNodeDimensions(normalized);
    const position = nextPosition(canvas, dimensions.width, dimensions.height);
    canvas.nodes.push({
      id: `file-${Buffer.from(normalized).toString("hex").slice(0, 16)}`,
      type: "file",
      file: normalized,
      x: position.x,
      y: position.y,
      width: dimensions.width,
      height: dimensions.height
    });
    writeJson(file, canvas);
  }
  return file;
}

function addTextNode(vault, canvasName, text) {
  if (!text || !String(text).trim()) throw new Error("Missing --text <markdown>.");
  const file = createCanvas(vault, canvasName);
  const canvas = readCanvas(file);
  const position = nextPosition(canvas, 300, 120);
  canvas.nodes.push({
    id: nextNodeId(canvas, "text", String(text).split(/\s+/).slice(0, 4).join("-")),
    type: "text",
    text,
    x: position.x,
    y: position.y,
    width: 300,
    height: 120,
    color: "4"
  });
  writeJson(file, canvas);
  return file;
}

function addZoneNode(vault, canvasName, label, color = "3") {
  if (!label || !String(label).trim()) throw new Error("Missing --label <zone-name>.");
  const file = createCanvas(vault, canvasName);
  const canvas = readCanvas(file);
  const maxY = canvas.nodes.length === 0 ? 280 : canvas.nodes.reduce((current, node) => Math.max(current, node.y + (node.height || 0)), -120) + 60;
  canvas.nodes.push({
    id: nextNodeId(canvas, "zone", label),
    type: "group",
    label,
    x: -400,
    y: maxY,
    width: 1000,
    height: 400,
    color: String(color || "3")
  });
  writeJson(file, canvas);
  return file;
}

function canvasStatus(vault, canvasName = "main") {
  const file = canvasPath(vault, canvasName);
  const created = !fs.existsSync(file);
  const canvasFile = createCanvas(vault, canvasName);
  const canvas = readCanvas(canvasFile);
  const typeCounts = { file: 0, group: 0, link: 0, text: 0 };

  for (const node of canvas.nodes) {
    if (!(node.type in typeCounts)) typeCounts[node.type] = 0;
    typeCounts[node.type] += 1;
  }

  return {
    canvas: canvasFile,
    created,
    nodeCount: canvas.nodes.length,
    typeCounts,
    zones: canvas.nodes.filter((node) => node.type === "group" && node.label).map((node) => node.label)
  };
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const vault = args.vault && path.resolve(args.vault);
  const command = args._[0];
  try {
    if (!vault) throw new Error("Missing --vault <absolute-path>.");
    if (command === "create") {
      const file = createCanvas(vault, args.name);
      console.log(file);
      return 0;
    }
    if (command === "status") {
      console.log(JSON.stringify(canvasStatus(vault, args.canvas || "main"), null, 2));
      return 0;
    }
    if (command === "add-text") {
      const file = addTextNode(vault, args.canvas, args.text);
      console.log(file);
      return 0;
    }
    if (command === "zone") {
      const file = addZoneNode(vault, args.canvas, args.label, args.color);
      console.log(file);
      return 0;
    }
    if (command === "add-file") {
      const file = addFileNode(vault, args.canvas, args.file);
      console.log(file);
      return 0;
    }
    throw new Error("Usage: node scripts/wiki-canvas.js --vault <absolute-path> create --name research | status [--canvas main] | add-text --canvas research --text \"...\" | zone --canvas research --label Studies [--color 5] | add-file --canvas research --file wiki/reports/file.md");
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { createCanvas, addFileNode, addTextNode, addZoneNode, canvasStatus, readCanvas };

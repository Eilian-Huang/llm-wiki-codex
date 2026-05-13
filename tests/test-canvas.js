"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initVault } = require("../scripts/wiki-init");
const { addFileNode, addTextNode, addZoneNode, canvasStatus, createCanvas, readCanvas } = require("../scripts/wiki-canvas");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-canvas-"));
}

test("create seeds starter title and general zone", () => {
  const vault = tempDir();
  initVault(vault, "Canvas Wiki");

  const canvas = createCanvas(vault, "research");
  const parsed = readCanvas(canvas);
  assert.equal(parsed.nodes.length, 2);
  assert.deepEqual(parsed.edges, []);
  assert.deepEqual(
    parsed.nodes.map((node) => ({ type: node.type, label: node.label, text: node.text })),
    [
      { type: "text", label: undefined, text: "# Research\n\nDrop images, PDFs, and notes here." },
      { type: "group", label: "General", text: undefined }
    ]
  );
});

test("status, add-text, zone, and add-file keep canvas coherent", () => {
  const vault = tempDir();
  initVault(vault, "Canvas Wiki");
  const report = path.join(vault, "wiki/reports/protein-timing.md");
  fs.writeFileSync(report, "---\ntype: report\ntitle: Protein Timing\n---\n# Protein Timing\n", "utf8");

  const canvas = createCanvas(vault, "research");
  assert.deepEqual(canvasStatus(vault, "research"), {
    canvas,
    created: false,
    nodeCount: 2,
    typeCounts: { file: 0, group: 1, link: 0, text: 1 },
    zones: ["General"]
  });

  addTextNode(vault, "research", "## Next\n\nProtein timing notes.");
  addZoneNode(vault, "research", "Studies", "5");

  addFileNode(vault, "research", "wiki/reports/protein-timing.md");
  addFileNode(vault, "research", "wiki/reports/protein-timing.md");
  const parsed = readCanvas(canvas);
  assert.equal(parsed.nodes.length, 5);
  assert.equal(parsed.nodes.filter((node) => node.type === "file").length, 1);
  assert.equal(parsed.nodes.filter((node) => node.type === "text").length, 2);
  assert.equal(parsed.nodes.filter((node) => node.type === "group").length, 2);
  assert.equal(parsed.nodes.find((node) => node.type === "file").file, "wiki/reports/protein-timing.md");
  assert.deepEqual(canvasStatus(vault, "research"), {
    canvas,
    created: false,
    nodeCount: 5,
    typeCounts: { file: 1, group: 2, link: 0, text: 2 },
    zones: ["General", "Studies"]
  });
});

test("add-file requires referenced file to exist", () => {
  const vault = tempDir();
  initVault(vault, "Canvas Wiki");
  assert.throws(() => addFileNode(vault, "research", "wiki/reports/missing.md"), /does not exist/);
});

test("add-file supports image and PDF attachment nodes while preserving unknown canvas fields", () => {
  const vault = tempDir();
  initVault(vault, "Canvas Wiki");
  const canvasFile = createCanvas(vault, "research");
  const image = path.join(vault, "_attachments", "chart.png");
  const pdf = path.join(vault, "_attachments", "paper.pdf");
  fs.writeFileSync(image, "png", "utf8");
  fs.writeFileSync(pdf, "%PDF-1.7", "utf8");

  const original = readCanvas(canvasFile);
  original.metadata = { keep: "root-level unknown field" };
  original.nodes[0].custom = { keep: true };
  original.edges.push({
    id: "edge-keep",
    fromNode: "title",
    toNode: "zone-default",
    custom: { keep: "edge-level unknown field" }
  });
  fs.writeFileSync(canvasFile, `${JSON.stringify(original, null, 2)}\n`, "utf8");

  addFileNode(vault, "research", "_attachments/chart.png");
  addFileNode(vault, "research", "_attachments/paper.pdf");
  addFileNode(vault, "research", "_attachments/chart.png");

  const parsed = readCanvas(canvasFile);
  assert.deepEqual(parsed.metadata, { keep: "root-level unknown field" });
  assert.deepEqual(parsed.nodes.find((node) => node.id === "title").custom, { keep: true });
  assert.deepEqual(parsed.edges.find((edge) => edge.id === "edge-keep").custom, { keep: "edge-level unknown field" });

  const chart = parsed.nodes.find((node) => node.file === "_attachments/chart.png");
  assert.equal(chart.type, "file");
  assert.equal(chart.width, 420);
  assert.equal(chart.height, 260);

  const paper = parsed.nodes.find((node) => node.file === "_attachments/paper.pdf");
  assert.equal(paper.type, "file");
  assert.equal(paper.width, 480);
  assert.equal(paper.height, 620);
  assert.equal(parsed.nodes.filter((node) => node.file === "_attachments/chart.png").length, 1);
});

test("add-file rejects absolute paths and paths escaping the vault", () => {
  const vault = tempDir();
  initVault(vault, "Canvas Wiki");
  const outside = path.join(path.dirname(vault), "outside.pdf");
  fs.writeFileSync(outside, "%PDF-1.7", "utf8");

  assert.throws(() => addFileNode(vault, "research", outside), /vault-relative/);
  assert.throws(() => addFileNode(vault, "research", "../outside.pdf"), /inside the vault/);
});

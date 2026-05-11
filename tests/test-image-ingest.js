"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initVault } = require("../scripts/wiki-init");
const { ingestAnySource } = require("../scripts/wiki-ingest");
const { lintVault } = require("../scripts/wiki-lint");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-image-ingest-"));
}

function writePng(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52
    ])
  );
}

test("image ingest records auditable image provenance without faking vision extraction", async () => {
  const vault = tempDir();
  initVault(vault, "Image Wiki", { dragonscale: true });

  const imageFile = path.join(vault, "incoming", "whiteboard.png");
  writePng(imageFile);

  const first = await ingestAnySource(vault, imageFile, { title: "Whiteboard Sketch" });
  assert.equal(first.rawRelative, ".raw/images/whiteboard-sketch.md");
  assert.equal(first.compiledRelative, "wiki/sources/whiteboard-sketch.md");
  assert.equal(first.skipped, false);

  const firstRaw = fs.readFileSync(first.rawFile, "utf8");
  assert.match(firstRaw, /source_type: image/);
  assert.match(firstRaw, /source_kind: image/);
  assert.match(firstRaw, /vision_status: not_supplied/);
  assert.match(firstRaw, /No vision description supplied\./);
  assert.doesNotMatch(firstRaw, /OCR extracted/);

  const firstCompiled = fs.readFileSync(first.compiledFile, "utf8");
  assert.match(firstCompiled, /^address: c-000001$/m);
  assert.match(firstCompiled, /Image source record\. No vision description supplied\./);

  const second = await ingestAnySource(vault, imageFile, { title: "Whiteboard Sketch" });
  assert.equal(second.skipped, true);

  const forced = await ingestAnySource(vault, imageFile, {
    title: "Whiteboard Sketch",
    extractedText: "Whiteboard shows a three-step research workflow.",
    force: true
  });
  assert.equal(forced.skipped, false);

  const forcedRaw = fs.readFileSync(forced.rawFile, "utf8");
  assert.match(forcedRaw, /vision_status: supplied/);
  assert.match(forcedRaw, /Whiteboard shows a three-step research workflow\./);

  const forcedCompiled = fs.readFileSync(forced.compiledFile, "utf8");
  assert.match(forcedCompiled, /^address: c-000001$/m);
  assert.match(forcedCompiled, /Whiteboard shows a three-step research workflow\./);

  const manifest = JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8"));
  assert.equal(manifest.sources.length, 1);
  assert.equal(manifest.sources[0].source_kind, "image");
  assert.equal(manifest.sources[0].source_identity, imageFile);
  assert.match(manifest.sources[0].source_hash, /^[a-f0-9]{64}$/);
  assert.deepEqual(manifest.sources[0].compiled_pages, ["wiki/sources/whiteboard-sketch.md"]);
  assert.deepEqual(manifest.address_map, {
    "wiki/sources/whiteboard-sketch.md": "c-000001"
  });

  const lint = lintVault(vault);
  const relevantFindings = lint.findings.filter(
    (finding) => !(finding.code === "empty-section" && finding.file === "wiki/index.md")
  );
  assert.deepEqual(relevantFindings, []);
});

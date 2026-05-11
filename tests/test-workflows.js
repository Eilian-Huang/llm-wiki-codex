"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { initVault } = require("../scripts/wiki-init");
const { ingestSource } = require("../scripts/wiki-ingest");
const { saveQuery } = require("../scripts/wiki-query");
const { fileResearchReport } = require("../scripts/wiki-research");
const { lintVault } = require("../scripts/wiki-lint");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-workflows-"));
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

test("workflow helpers create deterministic postconditions and remain lint-compatible", () => {
  const today = new Date().toISOString().slice(0, 10);
  const vault = tempDir();
  initVault(vault, "Workflow Wiki");

  const sourceInput = path.join(vault, "source-note.md");
  write(sourceInput, "# Creatine\n\nCreatine supports repeat high-intensity exercise.\n");

  const ingestResult = ingestSource(vault, sourceInput, "Sample Source");
  const secondIngestResult = ingestSource(vault, sourceInput, "Sample Source");
  assert.equal(path.basename(ingestResult.rawFile), "sample-source.md");
  assert.equal(path.basename(ingestResult.compiledFile), "sample-source.md");
  assert.equal(secondIngestResult.rawRelative, ".raw/notes/sample-source.md");

  const rawText = fs.readFileSync(ingestResult.rawFile, "utf8");
  assert.match(rawText, /^---\ntype: raw_source/m);
  assert.match(rawText, /source_type: note/);

  const sourcePageText = fs.readFileSync(ingestResult.compiledFile, "utf8");
  assert.match(sourcePageText, /^---\ntype: source/m);
  assert.match(sourcePageText, new RegExp(`created: ${today}`));
  assert.match(sourcePageText, new RegExp(`updated: ${today}`));
  assert.match(sourcePageText, /provenance:\n  raw:\n    - \.raw\/notes\/sample-source\.md/);
  assert.doesNotMatch(sourcePageText, /^address: c-\d{6}$/m);

  const manifest = JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8"));
  assert.equal(manifest.sources.length, 1);
  assert.equal(manifest.sources[0].title, "Sample Source");
  assert.equal(manifest.sources[0].raw, ".raw/notes/sample-source.md");
  assert.equal(manifest.sources[0].compiled, "wiki/sources/sample-source.md");
  assert.equal(manifest.sources[0].source_path, sourceInput);
  assert.equal(manifest.sources[0].ingested_at, today);
  assert.equal(manifest.sources[0].source_kind, "file");
  assert.equal(manifest.sources[0].source_type, "note");
  assert.equal(manifest.sources[0].source_identity, sourceInput);
  assert.match(manifest.sources[0].source_hash, /^[a-f0-9]{64}$/);
  assert.deepEqual(manifest.sources[0].compiled_pages, ["wiki/sources/sample-source.md"]);

  const rawRef = ".raw/notes/sample-source.md";
  write(
    path.join(vault, "wiki/concepts/creatine.md"),
    `---\ntype: concept\ntitle: "Creatine"\ncreated: ${today}\nupdated: ${today}\ntags: [nutrition]\nsummary: "Creatine concept."\nprovenance:\n  raw:\n    - "${rawRef}"\n---\n# Creatine\n\nBacked by [[sample-source|Sample Source]].\n`
  );
  write(
    path.join(vault, "wiki/entities/examine.md"),
    `---\ntype: entity\ntitle: "Examine"\ncreated: ${today}\nupdated: ${today}\ntags: [publisher]\nsummary: "Examine entity."\nprovenance:\n  raw:\n    - "${rawRef}"\n---\n# Examine\n\nBacked by [[sample-source|Sample Source]].\n`
  );

  const queryResult = saveQuery(vault, {
    title: "Creatine Answer",
    question: "What is creatine?",
    answer: "Creatine is supported by the compiled source page.",
    source: "wiki/sources/sample-source.md"
  });
  assert.equal(path.basename(queryResult.pageFile), "creatine-answer.md");
  const questionText = fs.readFileSync(queryResult.pageFile, "utf8");
  assert.match(questionText, /^---\ntype: question/m);
  assert.match(questionText, new RegExp(`created: ${today}`));
  assert.match(questionText, new RegExp(`updated: ${today}`));
  assert.match(questionText, /## Sources/);
  assert.match(questionText, /\[\[sample-source\|Sample Source\]\]/);

  const reportResult = fileResearchReport(vault, {
    topic: "Creatine",
    summary: "Starter research report.",
    source: "wiki/sources/sample-source.md"
  });
  assert.equal(path.basename(reportResult.pageFile), "research-creatine.md");
  const reportText = fs.readFileSync(reportResult.pageFile, "utf8");
  assert.match(reportText, /^---\ntype: report/m);
  assert.match(reportText, new RegExp(`created: ${today}`));
  assert.match(reportText, new RegExp(`updated: ${today}`));
  assert.match(reportText, /Source path: wiki\/sources\/sample-source\.md/);
  assert.match(reportText, /Directory: wiki\/concepts\//);
  assert.match(reportText, /Directory: wiki\/entities\//);
  assert.match(reportText, /\[\[creatine\|Creatine\]\]/);
  assert.match(reportText, /\[\[examine\|Examine\]\]/);

  const indexText = fs.readFileSync(path.join(vault, "wiki/index.md"), "utf8");
  assert.match(indexText, /\[sample-source\.md\]\(sources\/sample-source\.md\)/);
  assert.match(indexText, /\[creatine-answer\.md\]\(questions\/creatine-answer\.md\)/);
  assert.match(indexText, /\[research-creatine\.md\]\(reports\/research-creatine\.md\)/);

  const logText = fs.readFileSync(path.join(vault, "wiki/log.md"), "utf8");
  assert.match(logText, /\[\[sample-source\|Sample Source\]\]/);
  assert.match(logText, /\[\[creatine-answer\|Creatine Answer\]\]/);
  assert.match(logText, /\[\[research-creatine\|Research Report: Creatine\]\]/);

  const hotText = fs.readFileSync(path.join(vault, "wiki/hot.md"), "utf8");
  assert.match(hotText, /\[\[sample-source\|Sample Source\]\]/);
  assert.match(hotText, /\[\[creatine-answer\|Creatine Answer\]\]/);
  assert.match(hotText, /\[\[research-creatine\|Research Report: Creatine\]\]/);

  const lint = lintVault(vault);
  const relevantFindings = lint.findings.filter(
    (finding) => !(finding.code === "empty-section" && finding.file === "wiki/index.md")
  );
  assert.deepEqual(relevantFindings, []);
});

test("DragonScale ingest assigns stable source-page addresses and address_map entries", () => {
  const vault = tempDir();
  initVault(vault, "Workflow Wiki", { dragonscale: true });

  const sourceInput = path.join(vault, "source-note.md");
  const secondSourceInput = path.join(vault, "second-source-note.md");
  write(sourceInput, "# Creatine\n\nCreatine supports repeat high-intensity exercise.\n");
  write(secondSourceInput, "# Beta-Alanine\n\nBeta-alanine supports muscular endurance.\n");

  const firstIngest = ingestSource(vault, sourceInput, "Sample Source");
  const firstPageText = fs.readFileSync(firstIngest.compiledFile, "utf8");
  assert.match(firstPageText, /^address: c-000001$/m);

  const firstManifest = JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8"));
  assert.deepEqual(firstManifest.address_map, {
    "wiki/sources/sample-source.md": "c-000001"
  });
  assert.equal(fs.readFileSync(path.join(vault, ".vault-meta", "address-counter.txt"), "utf8"), "2\n");

  const secondIngestSameSource = ingestSource(vault, sourceInput, "Sample Source");
  const repeatedPageText = fs.readFileSync(secondIngestSameSource.compiledFile, "utf8");
  assert.match(repeatedPageText, /^address: c-000001$/m);
  assert.equal(fs.readFileSync(path.join(vault, ".vault-meta", "address-counter.txt"), "utf8"), "2\n");

  const secondIngest = ingestSource(vault, secondSourceInput, "Second Source");
  const secondPageText = fs.readFileSync(secondIngest.compiledFile, "utf8");
  assert.match(secondPageText, /^address: c-000002$/m);
  assert.equal(fs.readFileSync(path.join(vault, ".vault-meta", "address-counter.txt"), "utf8"), "3\n");

  const finalManifest = JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8"));
  assert.deepEqual(finalManifest.address_map, {
    "wiki/sources/sample-source.md": "c-000001",
    "wiki/sources/second-source.md": "c-000002"
  });
  assert.equal(finalManifest.sources.length, 2);
});

test("DragonScale query and report writes reuse stable compiled-page addresses and stay lint-compatible", () => {
  const vault = tempDir();
  initVault(vault, "Workflow Wiki", { dragonscale: true });

  const sourceInput = path.join(vault, "source-note.md");
  write(sourceInput, "# Creatine\n\nCreatine supports repeat high-intensity exercise.\n");

  const ingestResult = ingestSource(vault, sourceInput, "Sample Source");
  const firstQuery = saveQuery(vault, {
    title: "Creatine Answer",
    question: "What is creatine?",
    answer: "Creatine is supported by the compiled source page.",
    source: "wiki/sources/sample-source.md"
  });
  const firstReport = fileResearchReport(vault, {
    topic: "Creatine",
    summary: "Starter research report.",
    source: "wiki/sources/sample-source.md"
  });

  assert.match(fs.readFileSync(firstQuery.pageFile, "utf8"), /^address: c-000002$/m);
  assert.match(fs.readFileSync(firstReport.pageFile, "utf8"), /^address: c-000003$/m);
  assert.equal(fs.readFileSync(path.join(vault, ".vault-meta", "address-counter.txt"), "utf8"), "4\n");

  const secondQuery = saveQuery(vault, {
    title: "Creatine Answer",
    question: "What is creatine?",
    answer: "Creatine still points at the same compiled source page.",
    source: "wiki/sources/sample-source.md"
  });
  const secondReport = fileResearchReport(vault, {
    topic: "Creatine",
    summary: "Starter research report, rewritten.",
    source: "wiki/sources/sample-source.md"
  });

  assert.match(fs.readFileSync(secondQuery.pageFile, "utf8"), /^address: c-000002$/m);
  assert.match(fs.readFileSync(secondReport.pageFile, "utf8"), /^address: c-000003$/m);
  assert.equal(fs.readFileSync(path.join(vault, ".vault-meta", "address-counter.txt"), "utf8"), "4\n");

  const manifest = JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8"));
  assert.deepEqual(manifest.address_map, {
    "wiki/questions/creatine-answer.md": "c-000002",
    "wiki/reports/research-creatine.md": "c-000003",
    "wiki/sources/sample-source.md": "c-000001"
  });

  const lint = lintVault(vault);
  const relevantFindings = lint.findings.filter(
    (finding) => !(finding.code === "empty-section" && finding.file === "wiki/index.md")
  );
  assert.deepEqual(relevantFindings, []);
  assert.equal(ingestResult.compiledRelative, "wiki/sources/sample-source.md");
});

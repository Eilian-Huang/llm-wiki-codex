"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { initVault } = require("../scripts/wiki-init");
const { ingestAnySource } = require("../scripts/wiki-ingest");
const { lintVault } = require("../scripts/wiki-lint");

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "llm-wiki-codex-url-ingest-"));
}

async function withServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  try {
    await fn(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}

test("URL ingest fetches readable article text, records provenance, and preserves DragonScale addresses", async () => {
  const vault = tempDir();
  initVault(vault, "URL Wiki", { dragonscale: true });

  await withServer((request, response) => {
    assert.equal(request.url, "/article?source=test");
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(`<!doctype html>
      <html>
        <head><title>Ignored browser title</title><script>window.noise = true;</script></head>
        <body>
          <nav>Subscribe now</nav>
          <article>
            <h1>Creatine Web Article</h1>
            <p>Creatine improves repeated sprint performance.</p>
            <p>It is usually discussed with hydration caveats.</p>
          </article>
        </body>
      </html>`);
  }, async (origin) => {
    const sourceUrl = `${origin}/article?source=test`;
    const first = await ingestAnySource(vault, sourceUrl, { title: "Creatine Web Article" });
    assert.equal(first.rawRelative, ".raw/articles/creatine-web-article.md");
    assert.equal(first.compiledRelative, "wiki/sources/creatine-web-article.md");
    assert.equal(first.skipped, false);

    const rawText = fs.readFileSync(first.rawFile, "utf8");
    assert.match(rawText, /^---\ntype: raw_source/m);
    assert.match(rawText, new RegExp(`source_url: "?${sourceUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"?`));
    assert.match(rawText, /source_type: article/);
    assert.match(rawText, /source_kind: url/);
    assert.match(rawText, /cleanup_status: extracted/);
    assert.match(rawText, /Creatine improves repeated sprint performance\./);
    assert.doesNotMatch(rawText, /window\.noise/);
    assert.doesNotMatch(rawText, /Subscribe now/);

    const compiledText = fs.readFileSync(first.compiledFile, "utf8");
    assert.match(compiledText, /^address: c-000001$/m);
    assert.match(compiledText, /Raw provenance: \.raw\/articles\/creatine-web-article\.md/);
    assert.match(compiledText, /Original URL:/);

    const firstManifest = JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8"));
    assert.equal(firstManifest.sources.length, 1);
    assert.equal(firstManifest.sources[0].source_kind, "url");
    assert.equal(firstManifest.sources[0].source_identity, sourceUrl);
    assert.match(firstManifest.sources[0].source_hash, /^[a-f0-9]{64}$/);
    assert.deepEqual(firstManifest.sources[0].compiled_pages, ["wiki/sources/creatine-web-article.md"]);
    assert.deepEqual(firstManifest.address_map, {
      "wiki/sources/creatine-web-article.md": "c-000001"
    });

    const second = await ingestAnySource(vault, sourceUrl, { title: "Creatine Web Article" });
    assert.equal(second.skipped, true);
    assert.equal(second.rawRelative, first.rawRelative);
    assert.equal(fs.readFileSync(path.join(vault, ".vault-meta", "address-counter.txt"), "utf8"), "2\n");

    const forced = await ingestAnySource(vault, sourceUrl, { title: "Creatine Web Article", force: true });
    assert.equal(forced.skipped, false);
    assert.equal(forced.rawRelative, first.rawRelative);
    assert.match(fs.readFileSync(forced.compiledFile, "utf8"), /^address: c-000001$/m);

    const finalManifest = JSON.parse(fs.readFileSync(path.join(vault, ".raw/.manifest.json"), "utf8"));
    assert.equal(finalManifest.sources.length, 1);
    assert.equal(finalManifest.sources[0].force_ingested, true);

    const lint = lintVault(vault);
    const relevantFindings = lint.findings.filter(
      (finding) => !(finding.code === "empty-section" && finding.file === "wiki/index.md")
    );
    assert.deepEqual(relevantFindings, []);
  });
});

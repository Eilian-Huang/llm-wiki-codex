"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseFrontmatter, stringifyFrontmatter } = require("../scripts/lib/frontmatter");

test("parses controlled frontmatter with provenance.raw", () => {
  const text = `---\ntype: concept\ntitle: "Creatine"\ntags: [nutrition, supplement]\nprovenance:\n  raw:\n    - ".raw/articles/source.md"\n---\n# Creatine\n\nBody.`;
  const parsed = parseFrontmatter(text);
  assert.equal(parsed.hasFrontmatter, true);
  assert.equal(parsed.data.type, "concept");
  assert.deepEqual(parsed.data.tags, ["nutrition", "supplement"]);
  assert.deepEqual(parsed.data.provenance.raw, [".raw/articles/source.md"]);
  assert.match(parsed.body, /# Creatine/);
});

test("invalid or missing frontmatter returns no-frontmatter shape", () => {
  assert.equal(parseFrontmatter("# No frontmatter").hasFrontmatter, false);
  assert.equal(parseFrontmatter("---\ntype: concept\n# missing close").hasFrontmatter, false);
  assert.equal(parseFrontmatter("---\n  bad: indent\n---\nBody").hasFrontmatter, false);
});

test("stringifies controlled frontmatter", () => {
  const text = stringifyFrontmatter({ type: "question", tags: ["a", "b"], provenance: { raw: [".raw/notes/a.md"] } }, "# Body\n");
  const parsed = parseFrontmatter(text);
  assert.equal(parsed.data.type, "question");
  assert.deepEqual(parsed.data.tags, ["a", "b"]);
  assert.deepEqual(parsed.data.provenance.raw, [".raw/notes/a.md"]);
});

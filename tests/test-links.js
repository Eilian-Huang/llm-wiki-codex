"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { extractMarkdownLinks, extractWikiLinks, normalizeObsidianTarget } = require("../scripts/lib/links");

test("extracts dual links and alias wikilinks", () => {
  const markdown = "[[Creatine|Creatine monohydrate]] ([Creatine](../concepts/Creatine.md))";
  assert.deepEqual(extractWikiLinks(markdown).map((link) => link.target), ["Creatine"]);
  assert.deepEqual(extractWikiLinks(markdown).map((link) => link.display), ["Creatine monohydrate"]);
  assert.deepEqual(extractMarkdownLinks(markdown).map((link) => link.href), ["../concepts/Creatine.md"]);
});

test("normalizes sections and markdown suffixes", () => {
  assert.equal(normalizeObsidianTarget("Creatine#Dose|alias"), "Creatine");
  assert.equal(normalizeObsidianTarget("Concept.md"), "Concept");
});

test("ignores external markdown links and images", () => {
  const markdown = "[External](https://example.com) ![Image](local.png) [Local](wiki/page.md) [Hash](#section)";
  assert.deepEqual(extractMarkdownLinks(markdown).map((link) => link.href), ["wiki/page.md"]);
});

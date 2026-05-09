"use strict";

function normalizeObsidianTarget(target) {
  return target
    .split("|")[0]
    .split("#")[0]
    .trim()
    .replace(/\.md$/i, "");
}

function extractWikiLinks(markdown) {
  const links = [];
  const pattern = /\[\[([^\]]+)\]\]/g;
  let match;
  while ((match = pattern.exec(markdown)) !== null) {
    const rawTarget = match[1].trim();
    const parts = rawTarget.split("|");
    links.push({
      raw: match[0],
      target: normalizeObsidianTarget(rawTarget),
      display: (parts[1] || parts[0]).trim(),
      index: match.index
    });
  }
  return links;
}

function isExternalHref(href) {
  return /^(?:[a-z][a-z0-9+.-]*:|#)/i.test(href);
}

function extractMarkdownLinks(markdown) {
  const links = [];
  const pattern = /!?\[([^\]]*)\]\(([^)]+)\)/g;
  let match;
  while ((match = pattern.exec(markdown)) !== null) {
    if (match[0].startsWith("!")) continue;
    const href = match[2].trim();
    if (isExternalHref(href)) continue;
    links.push({ raw: match[0], text: match[1], href, index: match.index });
  }
  return links;
}

module.exports = { extractWikiLinks, extractMarkdownLinks, normalizeObsidianTarget };

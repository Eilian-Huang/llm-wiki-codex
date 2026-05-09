"use strict";

function stripQuotes(value) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseInlineValue(value) {
  const trimmed = value.trim();
  if (trimmed === "") return "";
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map((item) => stripQuotes(item.trim())).filter(Boolean);
  }
  return stripQuotes(trimmed);
}

function countIndent(line) {
  const match = line.match(/^ */);
  return match ? match[0].length : 0;
}

function parseBlock(lines, index, indent) {
  const result = {};
  let i = index;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    const currentIndent = countIndent(line);
    if (currentIndent < indent) break;
    if (currentIndent !== indent) return { ok: false };

    const pair = line.slice(indent).match(/^([A-Za-z0-9_-]+):(?:\s*(.*))?$/);
    if (!pair) return { ok: false };

    const key = pair[1];
    const value = pair[2] || "";
    if (value.trim() !== "") {
      result[key] = parseInlineValue(value);
      i += 1;
      continue;
    }

    const next = lines[i + 1];
    if (!next || !next.trim() || countIndent(next) <= indent) {
      result[key] = "";
      i += 1;
      continue;
    }

    const nextIndent = countIndent(next);
    if (next.trimStart().startsWith("- ")) {
      const values = [];
      i += 1;
      while (i < lines.length && lines[i].trim()) {
        if (countIndent(lines[i]) !== nextIndent || !lines[i].trimStart().startsWith("- ")) break;
        values.push(stripQuotes(lines[i].trimStart().slice(2)));
        i += 1;
      }
      result[key] = values;
      continue;
    }

    const nested = parseBlock(lines, i + 1, nextIndent);
    if (!nested.ok) return { ok: false };
    result[key] = nested.data;
    i = nested.index;
  }

  return { ok: true, data: result, index: i };
}

function parseFrontmatter(text) {
  const normalized = text.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { data: {}, body: text, hasFrontmatter: false };
  }

  const end = normalized.indexOf("\n---\n", 4);
  if (end === -1) {
    return { data: {}, body: text, hasFrontmatter: false };
  }

  const raw = normalized.slice(4, end);
  const body = normalized.slice(end + 5);
  const parsed = parseBlock(raw.split("\n"), 0, 0);
  if (!parsed.ok) {
    return { data: {}, body: text, hasFrontmatter: false };
  }

  return { data: parsed.data, body, hasFrontmatter: true };
}

function quoteScalar(value) {
  if (value === "") return '""';
  if (/^[A-Za-z0-9_./:-]+$/.test(value)) return value;
  return JSON.stringify(value);
}

function stringifyValue(key, value, indent) {
  const pad = " ".repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) return `${pad}${key}: []`;
    return [`${pad}${key}:`, ...value.map((item) => `${pad}  - ${quoteScalar(String(item))}`)].join("\n");
  }
  if (value && typeof value === "object") {
    return [
      `${pad}${key}:`,
      ...Object.keys(value).map((child) => stringifyValue(child, value[child], indent + 2))
    ].join("\n");
  }
  return `${pad}${key}: ${quoteScalar(String(value ?? ""))}`;
}

function stringifyFrontmatter(data, body = "") {
  const lines = Object.keys(data).map((key) => stringifyValue(key, data[key], 0));
  return `---\n${lines.join("\n")}\n---\n${body}`;
}

module.exports = { parseFrontmatter, stringifyFrontmatter };

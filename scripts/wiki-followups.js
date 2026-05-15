#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { parseFrontmatter } = require("./lib/frontmatter");
const { ensureDir, writeText } = require("./lib/fs");

const SOURCE_DIRS = [
  { kind: "question", dir: path.join("wiki", "questions") },
  { kind: "report", dir: path.join("wiki", "reports") },
  { kind: "thesis", dir: path.join("wiki", "theses") }
];

const FOLLOWUP_HEADINGS = new Set([
  "follow-ups",
  "followups",
  "durable follow-ups",
  "durable followups"
]);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      args.json = true;
      continue;
    }
    if (arg === "--write") {
      args.write = true;
      continue;
    }
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`Missing value for --${key}.`);
      }
      args[key] = value;
      i += 1;
    }
  }
  return args;
}

function normalizeText(text) {
  return String(text || "").replace(/\r\n/g, "\n");
}

function toPosix(value) {
  return value.replace(/\\/g, "/");
}

function rel(root, file) {
  return toPosix(path.relative(root, file));
}

function headingKey(value) {
  return String(value || "").trim().toLowerCase();
}

function walkMarkdown(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkMarkdown(full));
      continue;
    }
    if (entry.isFile() && entry.name.endsWith(".md") && entry.name !== "_index.md") {
      files.push(full);
    }
  }
  return files.sort();
}

function matchingSections(body) {
  const lines = normalizeText(body).split("\n");
  const sections = [];
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^(#{1,6})\s+(.+?)\s*$/);
    if (!match || !FOLLOWUP_HEADINGS.has(headingKey(match[2]))) continue;
    const level = match[1].length;
    let end = lines.length;
    for (let j = i + 1; j < lines.length; j += 1) {
      const next = lines[j].match(/^(#{1,6})\s+(.+?)\s*$/);
      if (next && next[1].length <= level) {
        end = j;
        break;
      }
    }
    sections.push({
      heading: match[2].trim(),
      text: lines.slice(i + 1, end).join("\n")
    });
  }
  return sections;
}

function firstHeading(body) {
  const match = normalizeText(body).match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : "";
}

function sourceHref(sourcePath) {
  if (sourcePath.startsWith("wiki/reports/")) return `../reports/${path.posix.basename(sourcePath)}`;
  if (sourcePath.startsWith("wiki/theses/")) return `../theses/${path.posix.basename(sourcePath)}`;
  if (sourcePath.startsWith("wiki/questions/")) return `../questions/${path.posix.basename(sourcePath)}`;
  return sourcePath;
}

function stripBullet(line) {
  return line
    .trim()
    .replace(/^[-*]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .trim();
}

function isPlaceholder(line) {
  const text = stripBullet(line).toLowerCase();
  if (!text) return true;
  return (
    text.startsWith("no ") ||
    text.includes("no durable follow-ups") ||
    text.includes("no follow-ups") ||
    text.includes("none supplied")
  );
}

function normalizeStatus(text) {
  const trimmed = text.trim();
  if (/^\[[xX]\]\s+/.test(trimmed)) return { status: "completed", text: trimmed.replace(/^\[[xX]\]\s+/, "").trim() };
  if (/^\[\s\]\s+/.test(trimmed)) return { status: "open", text: trimmed.replace(/^\[\s\]\s+/, "").trim() };

  const marker = trimmed.match(/^\[(open|blocked|completed|complete|done)\]\s*:?\s*(.+)$/i);
  if (marker) return { status: statusFromMarker(marker[1]), text: marker[2].trim() };

  const prefix = trimmed.match(/^(open|blocked|completed|complete|done)\s*:\s*(.+)$/i);
  if (prefix) return { status: statusFromMarker(prefix[1]), text: prefix[2].trim() };

  return { status: "open", text: trimmed };
}

function statusFromMarker(marker) {
  const value = marker.toLowerCase();
  if (value === "blocked") return "blocked";
  if (value === "completed" || value === "complete" || value === "done") return "completed";
  return "open";
}

function followupLines(section) {
  return normalizeText(section)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^([-*]\s+|\d+[.)]\s+)/.test(line))
    .filter((line) => !isPlaceholder(line))
    .map((line) => normalizeStatus(stripBullet(line)))
    .filter((item) => item.text);
}

function collectFromFile(root, file, kind) {
  const text = fs.readFileSync(file, "utf8");
  const parsed = parseFrontmatter(text);
  const body = parsed.body || text;
  const sourcePath = rel(root, file);
  const title = parsed.data.title || firstHeading(body) || path.basename(file, ".md");
  const sections = matchingSections(body);
  const items = [];

  for (const section of sections) {
    for (const item of followupLines(section.text)) {
      items.push({
        status: item.status,
        text: item.text,
        sourceKind: kind,
        sourcePath,
        sourceHref: sourceHref(sourcePath),
        sourceTitle: title,
        section: section.heading
      });
    }
  }

  return { scanned: 1, items };
}

function countsFor(items) {
  return {
    total: items.length,
    open: items.filter((item) => item.status === "open").length,
    blocked: items.filter((item) => item.status === "blocked").length,
    completed: items.filter((item) => item.status === "completed").length
  };
}

function collectFollowups(vault) {
  const root = path.resolve(vault);
  let sourcesScanned = 0;
  const items = [];

  for (const source of SOURCE_DIRS) {
    const dir = path.join(root, source.dir);
    for (const file of walkMarkdown(dir)) {
      const result = collectFromFile(root, file, source.kind);
      sourcesScanned += result.scanned;
      items.push(...result.items);
    }
  }

  items.sort((a, b) => (
    a.sourcePath.localeCompare(b.sourcePath) ||
    a.status.localeCompare(b.status) ||
    a.text.localeCompare(b.text)
  ));

  return {
    mode: "collect-followups",
    generatedAt: new Date().toISOString(),
    vault: root,
    sourcesScanned,
    counts: countsFor(items),
    items
  };
}

function byStatus(items, status) {
  return items.filter((item) => item.status === status);
}

function markdownItem(item) {
  return `- ${item.text} ([${item.sourceTitle}](${item.sourceHref}))`;
}

function renderSummary(result) {
  const sections = [
    "---",
    "type: meta",
    'title: "Durable Follow-ups"',
    `updated: ${result.generatedAt.slice(0, 10)}`,
    'summary: "Aggregate durable follow-up backlog collected from reports, theses, and saved questions."',
    "---",
    "# Durable Follow-ups",
    "",
    "Collected from standard follow-up sections in reports, theses, and saved questions.",
    "",
    "## Counts",
    "",
    `- Total: ${result.counts.total}`,
    `- Open: ${result.counts.open}`,
    `- Blocked: ${result.counts.blocked}`,
    `- Completed: ${result.counts.completed}`,
    ""
  ];

  for (const [status, heading] of [["open", "Open"], ["blocked", "Blocked"], ["completed", "Completed"]]) {
    const items = byStatus(result.items, status);
    sections.push(`## ${heading}`, "");
    if (items.length) {
      sections.push(...items.map(markdownItem), "");
    } else {
      sections.push("- None.", "");
    }
  }

  return `${sections.join("\n").trim()}\n`;
}

function writeSummary(vault, result) {
  const target = path.join(path.resolve(vault), "wiki", "meta", "followups.md");
  ensureDir(path.dirname(target));
  writeText(target, renderSummary(result));
  return rel(path.resolve(vault), target);
}

function printHuman(result) {
  console.log(`follow-ups total=${result.counts.total} open=${result.counts.open} blocked=${result.counts.blocked} completed=${result.counts.completed}`);
  for (const item of result.items) {
    console.log(`${item.status} ${item.sourcePath}: ${item.text}`);
  }
}

function usage() {
  return "Usage: node scripts/wiki-followups.js --vault <absolute-path> [--write] [--json]";
}

function main(argv = process.argv.slice(2)) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    return 2;
  }
  if (!args.vault) {
    console.error(usage());
    return 2;
  }

  try {
    const result = collectFollowups(args.vault);
    if (args.write) {
      result.summaryPath = writeSummary(args.vault, result);
    }
    if (args.json) console.log(JSON.stringify(result, null, 2));
    else printHuman(result);
    return 0;
  } catch (error) {
    console.error(error.stack || error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  collectFollowups,
  parseArgs,
  renderSummary,
  writeSummary
};

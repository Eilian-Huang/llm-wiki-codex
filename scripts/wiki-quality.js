#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { parseFrontmatter } = require("./lib/frontmatter");

const LIMITS = [
  "This deterministic evaluation does not verify external truth; it checks report structure, source-support signals, and follow-up coverage only."
];

const CONFIDENCE_LABELS = new Set(["low", "medium", "high", "mixed", "developing"]);

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--json") {
      args.json = true;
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
      continue;
    }
    args._.push(arg);
  }
  return args;
}

function normalizeText(text) {
  return text.replace(/\r\n/g, "\n");
}

function headingKey(value) {
  return String(value || "").trim().toLowerCase();
}

function sectionText(body, title) {
  const target = headingKey(title);
  const lines = normalizeText(body).split("\n");
  let start = -1;
  let startLevel = null;

  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^(#{1,6})\s+(.+?)\s*$/);
    if (!match) continue;
    if (headingKey(match[2]) === target) {
      start = i + 1;
      startLevel = match[1].length;
      break;
    }
  }

  if (start === -1) return "";
  let end = lines.length;
  for (let i = start; i < lines.length; i += 1) {
    const match = lines[i].match(/^(#{1,6})\s+(.+?)\s*$/);
    if (match && match[1].length <= startLevel) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join("\n").trim();
}

function stripBullet(line) {
  return line.trim().replace(/^[-*]\s+/, "").trim();
}

function isPlaceholderLine(line) {
  const text = stripBullet(line).toLowerCase();
  if (!text) return true;
  return (
    text.startsWith("no ") ||
    text.includes("no linked pages yet") ||
    text.includes("no durable follow-ups") ||
    text.includes("no rejected sources") ||
    text.includes("no counter-evidence") ||
    text.includes("deterministic helper quality is limited")
  );
}

function meaningfulLines(section) {
  return normalizeText(section)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !isPlaceholderLine(line));
}

function splitMarkdownTableRow(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) return null;
  return trimmed
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(cells) {
  return cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

function isMeaningfulSource(value) {
  const source = String(value || "").trim();
  if (!source) return false;
  return !/(source needed|tbd|unknown|none|null|local sources|no linked pages)/i.test(source);
}

function parseClaimTable(section) {
  const rows = normalizeText(section)
    .split("\n")
    .map(splitMarkdownTableRow)
    .filter(Boolean)
    .filter((cells) => !isTableSeparator(cells));
  if (rows.length < 2) return [];

  const headers = rows[0].map((cell) => headingKey(cell));
  const claimIndex = headers.indexOf("claim");
  const sourceIndex = headers.indexOf("source");
  const confidenceIndex = headers.indexOf("confidence");
  if (claimIndex === -1) return [];

  return rows.slice(1).map((cells) => ({
    claim: cells[claimIndex] || "",
    source: sourceIndex === -1 ? "" : cells[sourceIndex] || "",
    confidence: confidenceIndex === -1 ? "" : cells[confidenceIndex] || ""
  })).filter((item) => item.claim.trim());
}

function parseExtractedClaims(section) {
  return meaningfulLines(section).map((line) => {
    const text = stripBullet(line);
    const source = text.match(/\(source:\s*([^)]+)\)/i);
    return {
      claim: text.replace(/\s*\(source:\s*([^)]+)\)\s*$/i, "").trim(),
      source: source ? source[1].trim() : "",
      confidence: ""
    };
  });
}

function reportClaims(body) {
  const tableClaims = parseClaimTable(sectionText(body, "Claim Table"));
  if (tableClaims.length) return tableClaims;
  return parseExtractedClaims(sectionText(body, "Extracted Claims"));
}

function sourcePagesFromText(text) {
  const pages = new Set();
  const normalized = normalizeText(text);
  for (const match of normalized.matchAll(/(?:wiki\/sources\/|(?:\.\.\/)+sources\/)([A-Za-z0-9_.-]+\.md)/g)) {
    const full = match[0].startsWith("wiki/sources/")
      ? match[0]
      : `wiki/sources/${match[1]}`;
    pages.add(full.replace(/\\/g, "/"));
  }
  return [...pages].sort();
}

function rawProvenance(parsed, text) {
  const frontmatterRaw = parsed.data.provenance && Array.isArray(parsed.data.provenance.raw)
    ? parsed.data.provenance.raw
    : [];
  const bodyRaw = [...normalizeText(text).matchAll(/\.raw\/[A-Za-z0-9_./-]+/g)].map((match) => match[0]);
  return [...new Set([...frontmatterRaw, ...bodyRaw].filter(Boolean))].sort();
}

function confidenceLabels(claims, body) {
  const labels = new Set();
  for (const claim of claims) {
    const label = String(claim.confidence || "").trim().toLowerCase();
    if (CONFIDENCE_LABELS.has(label)) labels.add(label);
  }
  for (const line of meaningfulLines(sectionText(body, "Confidence"))) {
    for (const token of line.toLowerCase().matchAll(/\b(low|medium|high|mixed|developing)\b/g)) {
      labels.add(token[1]);
    }
  }
  return [...labels].sort();
}

function addFinding(findings, code, severity, message) {
  findings.push({ code, severity, message });
}

function evaluateReport(reportFile) {
  const file = path.resolve(reportFile);
  const text = fs.readFileSync(file, "utf8");
  const parsed = parseFrontmatter(text);
  const body = parsed.body || text;
  const claims = reportClaims(body);
  const claimsWithSource = claims.filter((claim) => isMeaningfulSource(claim.source));
  const sourcePages = sourcePagesFromText(text);
  const rawLinks = rawProvenance(parsed, text);
  const labels = confidenceLabels(claims, body);
  const sections = {
    evidenceFor: meaningfulLines(sectionText(body, "Evidence For")).length > 0,
    evidenceAgainst: meaningfulLines(sectionText(body, "Evidence Against")).length > 0,
    caveats: meaningfulLines(sectionText(body, "Caveats")).length > 0,
    confidence: labels.length > 0,
    rejectedSources: meaningfulLines(sectionText(body, "Rejected Sources")).length > 0,
    followups: meaningfulLines(sectionText(body, "Follow-ups")).length > 0
  };
  const findings = [];

  if (!parsed.hasFrontmatter) {
    addFinding(findings, "missing-report-frontmatter", "error", "Research report is missing parseable frontmatter.");
  } else if (parsed.data.type !== "report") {
    addFinding(findings, "non-report-frontmatter", "error", "Quality evaluation expects frontmatter type: report.");
  }

  if (claims.length === 0) {
    addFinding(findings, "missing-claims", "error", "Research report has no claim table or extracted claims.");
  } else if (claimsWithSource.length === 0) {
    addFinding(findings, "claims-without-source-support", "error", "Research report has claims but none have meaningful source support.");
  } else if (claimsWithSource.length < claims.length) {
    addFinding(findings, "claims-without-source-support", "warning", "Some research claims are missing meaningful source support.");
  }

  if (!sections.evidenceFor) addFinding(findings, "missing-evidence-for", "warning", "Research report has no substantive Evidence For section.");
  if (!sections.evidenceAgainst) addFinding(findings, "missing-evidence-against", "warning", "Research report has no substantive Evidence Against section.");
  if (!sections.caveats) addFinding(findings, "missing-caveats", "warning", "Research report has no substantive Caveats section.");
  if (!sections.confidence) addFinding(findings, "missing-confidence-labels", "warning", "Research report has no recognizable confidence labels.");
  if (!sections.rejectedSources) addFinding(findings, "missing-rejected-source-notes", "warning", "Research report has no rejected-source notes.");
  if (!sections.followups) addFinding(findings, "missing-followups", "warning", "Research report has no durable follow-ups.");
  if (sourcePages.length === 0) addFinding(findings, "missing-source-pages", "warning", "Research report does not reference compiled wiki source pages.");
  if (rawLinks.length === 0) addFinding(findings, "missing-raw-provenance", "error", "Research report has no raw provenance links.");

  const errorCount = findings.filter((finding) => finding.severity === "error").length;
  const warningCount = findings.filter((finding) => finding.severity === "warning").length;
  const score = Math.max(0, 100 - errorCount * 25 - warningCount * 10);
  const band = errorCount > 0 ? "fail" : warningCount > 0 || score < 90 ? "review" : "pass";

  return {
    mode: "evaluate-report",
    report: file,
    band,
    score,
    summary: {
      claims: {
        total: claims.length,
        withSource: claimsWithSource.length,
        withoutSource: claims.length - claimsWithSource.length
      },
      sections,
      confidenceLabels: labels,
      sourceDiversity: {
        sourcePages: sourcePages.length,
        rawProvenance: rawLinks.length,
        sourcePageRefs: sourcePages,
        rawRefs: rawLinks
      }
    },
    findings,
    limits: LIMITS
  };
}

function printResult(result, json) {
  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  console.log(`${result.band} score=${result.score} claims=${result.summary.claims.total} source-supported=${result.summary.claims.withSource}`);
  for (const finding of result.findings) {
    console.log(`${finding.severity} ${finding.code}: ${finding.message}`);
  }
  for (const limit of result.limits) {
    console.log(`limit: ${limit}`);
  }
}

function usage() {
  return "Usage: node scripts/wiki-quality.js evaluate-report --report <report.md> [--json]";
}

function main(argv = process.argv.slice(2)) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error(error.message);
    return 2;
  }

  if (args._[0] !== "evaluate-report" || !args.report) {
    console.error(usage());
    return 2;
  }

  try {
    const result = evaluateReport(args.report);
    printResult(result, Boolean(args.json));
    return result.band === "fail" ? 1 : 0;
  } catch (error) {
    console.error(error.stack || error.message);
    return 1;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  evaluateReport,
  parseArgs
};

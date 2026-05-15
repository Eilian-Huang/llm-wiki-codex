#!/usr/bin/env node
"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const https = require("node:https");
const path = require("node:path");
const { URL } = require("node:url");
const { hasDragonScale, reserveAddress } = require("./lib/dragonscale");
const { parseFrontmatter, stringifyFrontmatter } = require("./lib/frontmatter");
const { pathExists, readJson, readText, writeJson, writeText } = require("./lib/fs");
const { slugify } = require("./lib/slug");
const { generateIndexes } = require("./wiki-index");

const IMAGE_EXTENSIONS = new Set([".bmp", ".gif", ".jpeg", ".jpg", ".png", ".svg", ".tif", ".tiff", ".webp"]);
const MAX_REDIRECTS = 5;
const MAX_FETCH_BYTES = 10 * 1024 * 1024;

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;

    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      i += 1;
    } else {
      args[key] = true;
    }
  }
  return args;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function nowIso() {
  return new Date().toISOString();
}

function toPosix(value) {
  return value.replace(/\\/g, "/");
}

function ensureTrailingNewline(text) {
  return text.endsWith("\n") ? text : `${text}\n`;
}

function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isImagePath(value) {
  return IMAGE_EXTENSIONS.has(path.extname(value).toLowerCase());
}

function firstString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function uniqueWarnings(values) {
  const warnings = [];
  for (const value of values || []) {
    const warning = String(value || "").trim();
    if (warning && !warnings.includes(warning)) warnings.push(warning);
  }
  return warnings;
}

function addWarning(warnings, value) {
  if (value && !warnings.includes(value)) warnings.push(value);
}

function compactTimestamp(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    return slugify(text).slice(0, 32);
  }
  return parsed.toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z")
    .replace("T", "t")
    .replace("Z", "z");
}

function vaultRelative(root, file) {
  const relative = path.relative(root, file);
  if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) return null;
  return toPosix(relative);
}

function imageContentType(file) {
  switch (path.extname(file).toLowerCase()) {
    case ".bmp":
      return "image/bmp";
    case ".gif":
      return "image/gif";
    case ".jpeg":
    case ".jpg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".svg":
      return "image/svg+xml";
    case ".tif":
    case ".tiff":
      return "image/tiff";
    case ".webp":
      return "image/webp";
    default:
      return "application/octet-stream";
  }
}

function normalizeCaptureBundle(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid capture bundle: expected a JSON object.");
  }

  const sourceUrl = firstString(raw.sourceUrl, raw.source_url);
  const finalUrl = firstString(raw.finalUrl, raw.final_url, sourceUrl);
  if (!sourceUrl && !finalUrl) {
    throw new Error("Invalid capture bundle: expected sourceUrl or finalUrl.");
  }

  const articleText = firstString(
    raw.articleText,
    raw.article_text,
    raw.selectedArticleText,
    raw.selected_article_text,
    raw.selectedText,
    raw.selected_text,
    raw.visibleText,
    raw.visible_text
  );
  const warnings = uniqueWarnings(Array.isArray(raw.warnings) ? raw.warnings : []);
  if (!articleText) addWarning(warnings, "missing_browser_text");

  return {
    sourceUrl: sourceUrl || finalUrl,
    finalUrl,
    retrievedAt: firstString(raw.retrievedAt, raw.retrieved_at, raw.retrievedTimestamp, raw.retrieved_timestamp),
    renderedTitle: firstString(raw.renderedTitle, raw.rendered_title, raw.title),
    canonicalUrl: firstString(raw.canonicalUrl, raw.canonical_url),
    articleText,
    screenshotPath: firstString(raw.screenshotPath, raw.screenshot_path),
    captureMethod: firstString(raw.captureMethod, raw.capture_method) || "codex-browser",
    warnings
  };
}

function copyCaptureScreenshot(vault, captureFile, screenshotPath, rawSlug, warnings) {
  const value = String(screenshotPath || "").trim();
  if (!value) return null;

  const root = path.resolve(vault);
  let sourceFile = null;
  if (path.isAbsolute(value)) {
    sourceFile = path.resolve(value);
  } else {
    const besideCapture = path.resolve(path.dirname(captureFile), value);
    if (fs.existsSync(besideCapture) && fs.statSync(besideCapture).isFile()) {
      sourceFile = besideCapture;
    } else {
      const vaultCandidate = path.resolve(root, value);
      const relative = vaultRelative(root, vaultCandidate);
      if (relative && fs.existsSync(vaultCandidate) && fs.statSync(vaultCandidate).isFile()) {
        return relative;
      }
      addWarning(warnings, "screenshot_missing");
      return null;
    }
  }

  if (!fs.existsSync(sourceFile) || !fs.statSync(sourceFile).isFile()) {
    addWarning(warnings, "screenshot_missing");
    return null;
  }

  const existingRelative = vaultRelative(root, sourceFile);
  if (existingRelative && existingRelative.startsWith("_attachments/")) {
    return existingRelative;
  }

  const extension = path.extname(sourceFile) || ".png";
  const targetRelative = `_attachments/browser-captures/${rawSlug}${extension.toLowerCase()}`;
  const targetFile = path.join(root, targetRelative);
  fs.mkdirSync(path.dirname(targetFile), { recursive: true });
  fs.copyFileSync(sourceFile, targetFile);
  return toPosix(targetRelative);
}

function captureBody(capture, originalBundle) {
  const bodyText = capture.articleText || "Capture bundle did not include browser-visible text.";
  const lines = [
    bodyText,
    "",
    "## Capture Details",
    `- Source URL: ${capture.sourceUrl}`,
    `- Final URL: ${capture.finalUrl || capture.sourceUrl}`,
    `- Retrieved at: ${capture.retrievedAt || "not_supplied"}`,
    `- Rendered title: ${capture.renderedTitle || "not_supplied"}`,
    `- Canonical URL: ${capture.canonicalUrl || "not_supplied"}`,
    `- Capture method: ${capture.captureMethod}`
  ];
  if (capture.screenshotRelative) {
    lines.push(`- Screenshot: ${capture.screenshotRelative}`);
  }
  if (capture.warnings.length) {
    lines.push("", "## Capture Warnings", ...capture.warnings.map((warning) => `- ${warning}`));
  }
  lines.push("", "## Capture Bundle JSON", "```json", JSON.stringify(originalBundle, null, 2), "```");
  return ensureTrailingNewline(lines.join("\n"));
}

function deriveTitle(source, explicitTitle) {
  if (explicitTitle) return explicitTitle;
  if (isHttpUrl(source)) {
    const parsed = new URL(source);
    const basename = path.posix.basename(parsed.pathname || "");
    const candidate = basename ? basename.replace(/\.[^.]+$/, "") : parsed.hostname;
    return decodeURIComponent(candidate || parsed.hostname);
  }
  return path.basename(source, path.extname(source));
}

function summarize(text, fallback) {
  const parsed = parseFrontmatter(text);
  const line = parsed.body
    .split(/\r?\n/)
    .map((item) => item.trim())
    .find((item) => item && !item.startsWith("#") && !item.startsWith(">") && !item.startsWith("|"));
  if (!line) return fallback;
  const sentence = line.match(/^(.+?[.!?])(?:\s|$)/);
  return (sentence ? sentence[1] : line).slice(0, 220);
}

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function appendLogEntry(vault, kind, pageSlug, title, pageRelative) {
  const file = path.join(vault, "wiki", "log.md");
  const line = `## [${today()}] ${kind} | ${title}\n- Page: [[${pageSlug}|${title}]] (${toPosix(pageRelative)})\n`;
  const next = pathExists(file) ? `${readText(file).replace(/\s*$/, "\n\n")}${line}` : stringifyFrontmatter(
    { type: "meta", title: "Log", created: today(), updated: today(), tags: [], status: "active" },
    `# Log\n\n${line}`
  );
  writeText(file, ensureTrailingNewline(next));
}

function appendHotEntry(vault, summaryLine) {
  const file = path.join(vault, "wiki", "hot.md");
  const prefix = pathExists(file)
    ? readText(file).replace(/\s*$/, "\n")
    : stringifyFrontmatter(
        { type: "meta", title: "Hot Cache", created: today(), updated: today(), tags: [], status: "active" },
        "# Recent Context\n\n## Last Updated\n\n## Key Recent Facts\n\n## Recent Changes\n\n## Active Threads\n\n"
      ).replace(/\s*$/, "\n");
  writeText(file, `${prefix}- ${today()} ${summaryLine}\n`);
}

function loadManifest(vault) {
  const file = path.join(vault, ".raw", ".manifest.json");
  const parsed = readJson(file);
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.sources)) {
    throw new Error("Invalid .raw/.manifest.json: expected an object with a sources array.");
  }
  return { file, parsed };
}

function decodeHtmlEntities(text) {
  const named = {
    amp: "&",
    apos: "'",
    gt: ">",
    lt: "<",
    nbsp: " ",
    quot: "\""
  };
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, value) => {
    const lower = value.toLowerCase();
    if (lower.startsWith("#x")) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (lower.startsWith("#")) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return Object.prototype.hasOwnProperty.call(named, lower) ? named[lower] : match;
  });
}

function firstHtmlTagMatch(html, tag) {
  const pattern = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = html.match(pattern);
  return match ? match[1] : null;
}

function cleanupHtmlToText(html) {
  const withoutNoise = String(html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(nav|header|footer|aside)\b[\s\S]*?<\/\1>/gi, " ");

  const readable = firstHtmlTagMatch(withoutNoise, "article") || firstHtmlTagMatch(withoutNoise, "main") || withoutNoise;

  const text = decodeHtmlEntities(
    readable
      .replace(/<(br|hr)\b[^>]*>/gi, "\n")
      .replace(/<li\b[^>]*>/gi, "\n- ")
      .replace(/<\/(p|div|section|article|main|h[1-6]|blockquote|li|tr)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return {
    text: ensureTrailingNewline(text),
    cleanupStatus: text ? "extracted" : "skipped"
  };
}

function fetchUrl(sourceUrl, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(sourceUrl);
    const client = parsed.protocol === "https:" ? https : http;
    const request = client.get(
      parsed,
      {
        headers: {
          "Accept-Encoding": "identity",
          "User-Agent": "llm-wiki-codex/1.0"
        }
      },
      (response) => {
        const status = response.statusCode || 0;
        const location = response.headers.location;

        if (status >= 300 && status < 400 && location) {
          response.resume();
          if (redirectCount >= MAX_REDIRECTS) {
            reject(new Error(`Too many redirects while fetching ${sourceUrl}.`));
            return;
          }
          const nextUrl = new URL(location, parsed).toString();
          fetchUrl(nextUrl, redirectCount + 1).then(resolve, reject);
          return;
        }

        if (status < 200 || status >= 300) {
          response.resume();
          reject(new Error(`URL fetch failed for ${sourceUrl}: HTTP ${status}.`));
          return;
        }

        const chunks = [];
        let totalBytes = 0;
        response.on("data", (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_FETCH_BYTES) {
            request.destroy(new Error(`URL fetch exceeded ${MAX_FETCH_BYTES} bytes for ${sourceUrl}.`));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          const contentType = String(response.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
          resolve({ buffer: Buffer.concat(chunks), contentType, finalUrl: sourceUrl });
        });
      }
    );

    request.on("error", reject);
    request.setTimeout(15000, () => request.destroy(new Error(`URL fetch timed out for ${sourceUrl}.`)));
  });
}

function normalizeOptions(titleOrOptions, extraOptions) {
  if (titleOrOptions && typeof titleOrOptions === "object") return { ...titleOrOptions };
  return { ...(extraOptions || {}), title: titleOrOptions };
}

function buildPreparedLocalSource(sourceFile, options = {}) {
  const absoluteSource = path.resolve(sourceFile);
  if (!fs.existsSync(absoluteSource) || !fs.statSync(absoluteSource).isFile()) {
    throw new Error(`Source file does not exist: ${absoluteSource}`);
  }

  const buffer = fs.readFileSync(absoluteSource);
  const title = deriveTitle(absoluteSource, options.title);
  const sourceHash = sha256(buffer);

  if (isImagePath(absoluteSource)) {
    const extractedText = String(options.extractedText || "").trim();
    const hasVisionText = extractedText.length > 0;
    return {
      title,
      sourceKind: "image",
      sourceType: "image",
      sourceIdentity: absoluteSource,
      sourcePath: absoluteSource,
      sourceHash,
      rawFolder: ".raw/images",
      contentType: imageContentType(absoluteSource),
      body: ensureTrailingNewline(hasVisionText ? extractedText : "Image source record. No vision description supplied."),
      cleanupStatus: null,
      visionStatus: hasVisionText ? "supplied" : "not_supplied",
      summaryFallback: "Image source record. No vision description supplied.",
      force: Boolean(options.force)
    };
  }

  const sourceBody = buffer.toString("utf8").replace(/\r\n/g, "\n");
  return {
    title,
    sourceKind: "file",
    sourceType: "note",
    sourceIdentity: absoluteSource,
    sourcePath: absoluteSource,
    sourceHash,
    rawFolder: ".raw/notes",
    contentType: "text/markdown",
    body: ensureTrailingNewline(sourceBody),
    cleanupStatus: "not_applicable",
    visionStatus: null,
    summaryFallback: `${title} source record.`,
    force: Boolean(options.force)
  };
}

async function buildPreparedUrlSource(sourceUrl, options = {}) {
  const fetched = await fetchUrl(sourceUrl);
  const title = deriveTitle(sourceUrl, options.title);
  const sourceHash = sha256(fetched.buffer);
  const decoded = fetched.buffer.toString("utf8").replace(/\r\n/g, "\n");
  const looksHtml = fetched.contentType === "text/html" || /<html\b|<article\b|<main\b/i.test(decoded);
  const cleaned = looksHtml
    ? cleanupHtmlToText(decoded)
    : { text: ensureTrailingNewline(decoded.trim()), cleanupStatus: "not_applicable" };

  return {
    title,
    sourceKind: "url",
    sourceType: "article",
    sourceIdentity: sourceUrl,
    sourceUrl,
    retrievedUrl: fetched.finalUrl,
    sourceHash,
    rawFolder: ".raw/articles",
    contentType: fetched.contentType || "application/octet-stream",
    body: cleaned.text,
    cleanupStatus: cleaned.cleanupStatus,
    visionStatus: null,
    summaryFallback: `${title} web source record.`,
    force: Boolean(options.force)
  };
}

function buildPreparedCaptureSource(vault, captureFile, options = {}) {
  const absoluteCapture = path.resolve(captureFile);
  if (!fs.existsSync(absoluteCapture) || !fs.statSync(absoluteCapture).isFile()) {
    throw new Error(`Capture bundle does not exist: ${absoluteCapture}`);
  }

  const buffer = fs.readFileSync(absoluteCapture);
  const originalBundle = JSON.parse(buffer.toString("utf8"));
  const capture = normalizeCaptureBundle(originalBundle);
  const title = deriveTitle(capture.sourceUrl || capture.finalUrl, options.title || capture.renderedTitle);
  const compiledSlug = slugify(title);
  const sourceHash = sha256(buffer);
  const captureId = compactTimestamp(capture.retrievedAt) || sourceHash.slice(0, 12);
  const rawSlug = `${compiledSlug}-${captureId}`;
  const screenshotRelative = copyCaptureScreenshot(vault, absoluteCapture, capture.screenshotPath, rawSlug, capture.warnings);
  const enrichedCapture = { ...capture, screenshotRelative };

  return {
    title,
    sourceKind: "browser_capture",
    sourceType: "article",
    sourceIdentity: `${capture.sourceUrl || capture.finalUrl}#capture-${captureId}`,
    sourceUrl: capture.sourceUrl,
    retrievedUrl: capture.finalUrl,
    sourcePath: absoluteCapture,
    sourceHash,
    rawFolder: ".raw/articles",
    rawSlug,
    compiledSlug,
    contentType: "application/vnd.llm-wiki.browser-capture+json",
    body: captureBody(enrichedCapture, originalBundle),
    cleanupStatus: capture.articleText ? "browser_capture" : "missing_browser_text",
    visionStatus: null,
    summaryFallback: capture.articleText
      ? `${title} browser capture.`
      : "Capture bundle did not include browser-visible text.",
    force: Boolean(options.force),
    canonicalUrl: capture.canonicalUrl,
    renderedTitle: capture.renderedTitle || title,
    retrievedAt: capture.retrievedAt,
    captureMethod: capture.captureMethod,
    screenshotRelative,
    captureWarnings: enrichedCapture.warnings
  };
}

function rawFrontmatter(prepared, ingestedAt) {
  const frontmatter = {
    type: "raw_source",
    title: prepared.title
  };

  if (prepared.sourceUrl) frontmatter.source_url = prepared.sourceUrl;
  if (prepared.sourcePath) frontmatter.source_path = prepared.sourcePath;
  if (prepared.retrievedUrl && prepared.retrievedUrl !== prepared.sourceUrl) {
    frontmatter.retrieved_url = prepared.retrievedUrl;
  }
  if (prepared.canonicalUrl) frontmatter.canonical_url = prepared.canonicalUrl;
  if (prepared.retrievedAt) frontmatter.retrieved_at = prepared.retrievedAt;
  if (prepared.renderedTitle) frontmatter.rendered_title = prepared.renderedTitle;
  if (prepared.captureMethod) frontmatter.capture_method = prepared.captureMethod;
  if (prepared.screenshotRelative) frontmatter.screenshot_path = prepared.screenshotRelative;
  if (prepared.captureWarnings && prepared.captureWarnings.length) {
    frontmatter.capture_warnings = prepared.captureWarnings;
  }

  Object.assign(frontmatter, {
    source_type: prepared.sourceType,
    source_kind: prepared.sourceKind,
    source_identity: prepared.sourceIdentity,
    source_hash: prepared.sourceHash,
    content_type: prepared.contentType || "",
    ingested_at: ingestedAt,
    credibility: "unreviewed",
    research_session: `${today()}-manual-ingest`,
    retrieved_by: "wiki-ingest",
    claims: []
  });

  if (prepared.cleanupStatus) frontmatter.cleanup_status = prepared.cleanupStatus;
  if (prepared.visionStatus) frontmatter.vision_status = prepared.visionStatus;

  return frontmatter;
}

function buildRawContent(prepared, ingestedAt) {
  return stringifyFrontmatter(rawFrontmatter(prepared, ingestedAt), ensureTrailingNewline(prepared.body));
}

function sourceRecordLines(prepared, rawRelative) {
  const lines = ["## Source Record"];

  if (prepared.sourceKind === "browser_capture") {
    lines.push(`Original URL: ${prepared.sourceUrl}`);
    if (prepared.retrievedUrl && prepared.retrievedUrl !== prepared.sourceUrl) {
      lines.push(`Final URL: ${prepared.retrievedUrl}`);
    }
    if (prepared.canonicalUrl) lines.push(`Canonical URL: ${prepared.canonicalUrl}`);
    if (prepared.retrievedAt) lines.push(`Retrieved at: ${prepared.retrievedAt}`);
    lines.push(`Capture method: ${prepared.captureMethod || "not_supplied"}`);
    lines.push(`Readable cleanup: ${prepared.cleanupStatus || "not_applicable"}`);
    if (prepared.screenshotRelative) lines.push(`Screenshot: \`${prepared.screenshotRelative}\``);
    if (prepared.captureWarnings && prepared.captureWarnings.length) {
      lines.push(`Warnings: ${prepared.captureWarnings.join(", ")}`);
    }
  } else if (prepared.sourceKind === "url") {
    lines.push(`Original URL: ${prepared.sourceUrl}`);
    if (prepared.retrievedUrl && prepared.retrievedUrl !== prepared.sourceUrl) {
      lines.push(`Retrieved URL: ${prepared.retrievedUrl}`);
    }
    lines.push(`Readable cleanup: ${prepared.cleanupStatus || "not_applicable"}`);
  } else if (prepared.sourceKind === "image") {
    lines.push(`Original image: \`${prepared.sourcePath}\``);
    lines.push(`Vision status: ${prepared.visionStatus}`);
  } else {
    lines.push(`Original file: \`${prepared.sourcePath}\``);
  }

  if (prepared.contentType) lines.push(`Content type: ${prepared.contentType}`);
  lines.push(`Source hash: ${prepared.sourceHash}`);
  lines.push(`Raw provenance: ${rawRelative}`);
  return lines;
}

function buildCompiledSourceContent(prepared, summary, rawRelative, address) {
  const body = [
    `# ${prepared.title}`,
    "",
    summary,
    "",
    "## Summary",
    summary,
    "",
    ...sourceRecordLines(prepared, rawRelative),
    "",
    "## Provenance",
    `- ${rawRelative}`,
    ""
  ].join("\n");
  const frontmatter = {
    type: "source",
    title: prepared.title,
    created: today(),
    updated: today(),
    tags: [],
    summary,
    source_kind: prepared.sourceKind,
    source_type: prepared.sourceType,
    provenance: { raw: [rawRelative] }
  };
  if (address) {
    frontmatter.address = address;
  }
  return stringifyFrontmatter(frontmatter, body);
}

function readExistingAddress(compiledFile) {
  if (!pathExists(compiledFile)) return null;
  const existing = parseFrontmatter(readText(compiledFile)).data.address;
  if (typeof existing === "string" && /^c-\d{6}$/.test(existing)) {
    return existing;
  }
  return null;
}

function manifestAddress(manifest, compiledRelative) {
  const map = manifest.address_map && typeof manifest.address_map === "object" && !Array.isArray(manifest.address_map)
    ? manifest.address_map
    : {};
  const address = map[compiledRelative];
  return typeof address === "string" && /^c-\d{6}$/.test(address) ? address : null;
}

function isSameManifestTarget(entry, prepared, rawRelative, compiledRelative) {
  return (
    entry.raw === rawRelative ||
    entry.compiled === compiledRelative ||
    entry.source_identity === prepared.sourceIdentity ||
    (!entry.source_identity && entry.source_path === prepared.sourceIdentity) ||
    (!entry.source_identity && entry.source_url === prepared.sourceIdentity)
  );
}

function findManifestEntry(manifest, prepared, rawRelative, compiledRelative) {
  return manifest.sources.find((entry) => isSameManifestTarget(entry, prepared, rawRelative, compiledRelative)) || null;
}

function manifestEntry(prepared, rawRelative, compiledRelative, ingestedAt) {
  const entry = {
    title: prepared.title,
    raw: rawRelative,
    compiled: compiledRelative
  };

  if (prepared.sourceUrl) entry.source_url = prepared.sourceUrl;
  if (prepared.sourcePath) entry.source_path = prepared.sourcePath;
  if (prepared.retrievedUrl && prepared.retrievedUrl !== prepared.sourceUrl) entry.retrieved_url = prepared.retrievedUrl;
  if (prepared.canonicalUrl) entry.canonical_url = prepared.canonicalUrl;
  if (prepared.retrievedAt) entry.retrieved_at = prepared.retrievedAt;
  if (prepared.captureMethod) entry.capture_method = prepared.captureMethod;
  if (prepared.screenshotRelative) entry.screenshot_path = prepared.screenshotRelative;
  if (prepared.captureWarnings && prepared.captureWarnings.length) entry.capture_warnings = prepared.captureWarnings;

  Object.assign(entry, {
    ingested_at: today(),
    ingested_timestamp: ingestedAt,
    source_kind: prepared.sourceKind,
    source_type: prepared.sourceType,
    source_identity: prepared.sourceIdentity,
    source_hash: prepared.sourceHash,
    raw_record: rawRelative,
    compiled_pages: [compiledRelative]
  });

  if (prepared.force) entry.force_ingested = true;
  return entry;
}

function updateManifest(manifestFile, manifest, prepared, rawRelative, compiledRelative, ingestedAt, address) {
  const nextEntry = manifestEntry(prepared, rawRelative, compiledRelative, ingestedAt);
  const nextSources = manifest.sources.filter((entry) => !isSameManifestTarget(entry, prepared, rawRelative, compiledRelative));
  nextSources.push(nextEntry);
  nextSources.sort((left, right) => left.raw.localeCompare(right.raw));

  const nextManifest = { ...manifest, sources: nextSources };
  if (address) {
    const priorAddressMap =
      manifest.address_map && typeof manifest.address_map === "object" && !Array.isArray(manifest.address_map)
        ? manifest.address_map
        : {};
    nextManifest.address_map = {
      ...priorAddressMap,
      [compiledRelative]: address
    };
  }
  writeJson(manifestFile, nextManifest);
}

function ingestPreparedSource(vault, prepared) {
  const root = path.resolve(vault);
  const slug = prepared.compiledSlug || slugify(prepared.title);
  const rawSlug = prepared.rawSlug || slug;
  const rawRelative = `${prepared.rawFolder}/${rawSlug}.md`;
  const compiledRelative = `wiki/sources/${slug}.md`;
  const rawFile = path.join(root, rawRelative);
  const compiledFile = path.join(root, compiledRelative);
  const { file: manifestFile, parsed: manifest } = loadManifest(root);
  const existingEntry = findManifestEntry(manifest, prepared, rawRelative, compiledRelative);
  const canSkip =
    !prepared.force &&
    existingEntry &&
    existingEntry.source_hash === prepared.sourceHash &&
    pathExists(rawFile) &&
    pathExists(compiledFile);

  if (canSkip) {
    return { rawFile, compiledFile, rawRelative, compiledRelative, slug, title: prepared.title, skipped: true };
  }

  if (!prepared.force && existingEntry && existingEntry.source_hash && existingEntry.source_hash !== prepared.sourceHash && pathExists(rawFile)) {
    throw new Error(`Source changed since last ingest for ${prepared.sourceIdentity}; rerun with --force or a new title.`);
  }

  const ingestedAt = nowIso();
  const address = hasDragonScale(root)
    ? readExistingAddress(compiledFile) || manifestAddress(manifest, compiledRelative) || reserveAddress(root)
    : null;
  const summary =
    prepared.sourceKind === "image" && prepared.visionStatus === "not_supplied"
      ? prepared.summaryFallback
      : summarize(prepared.body, prepared.summaryFallback);

  if (prepared.force || !pathExists(rawFile)) {
    writeText(rawFile, buildRawContent(prepared, ingestedAt));
  }

  writeText(compiledFile, buildCompiledSourceContent(prepared, summary, rawRelative, address));
  updateManifest(manifestFile, manifest, prepared, rawRelative, compiledRelative, ingestedAt, address);

  appendLogEntry(root, "ingest", slug, prepared.title, compiledRelative);
  appendHotEntry(root, `ingested [[${slug}|${prepared.title}]] from \`${toPosix(prepared.sourceIdentity)}\`.`);
  generateIndexes(root);

  return { rawFile, compiledFile, rawRelative, compiledRelative, slug, title: prepared.title, skipped: false };
}

function ingestSource(vault, sourceFile, title, extraOptions = {}) {
  if (isHttpUrl(sourceFile)) {
    throw new Error("ingestSource only accepts local files. Use ingestAnySource for URL input.");
  }
  const options = normalizeOptions(title, extraOptions);
  return ingestPreparedSource(vault, buildPreparedLocalSource(sourceFile, options));
}

async function ingestAnySource(vault, source, options = {}) {
  const prepared = isHttpUrl(source)
    ? await buildPreparedUrlSource(source, options)
    : buildPreparedLocalSource(source, options);
  return ingestPreparedSource(vault, prepared);
}

function ingestCaptureBundle(vault, captureFile, options = {}) {
  return ingestPreparedSource(vault, buildPreparedCaptureSource(vault, captureFile, options));
}

async function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  if (!args.vault || (!args.source && !args.capture)) {
    console.error("Usage: node scripts/wiki-ingest.js --vault <absolute-path> --source <file-or-url> [--title <title>] [--force] [--extracted-text <text>] or --capture <capture.json>");
    return 2;
  }
  try {
    const options = {
      title: args.title,
      force: Boolean(args.force),
      extractedText: args["extracted-text"]
    };
    const result = args.capture
      ? ingestCaptureBundle(path.resolve(args.vault), args.capture, options)
      : await ingestAnySource(path.resolve(args.vault), args.source, options);
    console.log(result.skipped ? `unchanged ${result.compiledRelative}` : `ingested ${result.compiledRelative}`);
    return 0;
  } catch (error) {
    console.error(error.stack || error.message);
    return 1;
  }
}

if (require.main === module) {
  main().then((code) => {
    process.exitCode = code;
  });
}

module.exports = { ingestSource, ingestAnySource, ingestCaptureBundle, parseArgs, cleanupHtmlToText };

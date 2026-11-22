// Dependency-free check of local Markdown links and heading anchors.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const excluded = new Set([".git", ".data", ".handoff-state", ".npm-cache", "node_modules", "dist", "dist-server"]);
const files = [];
function visit(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!excluded.has(entry.name)) visit(path.join(directory, entry.name));
    } else if (entry.isFile() && entry.name.endsWith(".md")) files.push(path.join(directory, entry.name));
  }
}
visit(root);
files.sort();

function visibleLines(markdown) {
  let fence = null;
  return markdown.split(/\r?\n/).map(line => {
    const match = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (match) {
      if (fence === null) fence = match[1][0];
      else if (fence === match[1][0]) fence = null;
      return "";
    }
    return fence === null ? line : "";
  });
}
function slug(text) {
  return text.replace(/<[^>]+>/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_~]/g, "")
    .toLowerCase().trim().replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-");
}
const anchors = new Map();
for (const file of files) {
  const names = new Set();
  const counts = new Map();
  for (const line of visibleLines(readFileSync(file, "utf8"))) {
    const heading = /^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (!heading) continue;
    const base = slug(heading[1]);
    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    names.add(count ? `${base}-${count}` : base);
  }
  anchors.set(file, names);
}

const errors = [];
for (const file of files) {
  const lines = visibleLines(readFileSync(file, "utf8"));
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    for (const match of lines[lineIndex].matchAll(/!?\[[^\]]*\]\((<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\)/g)) {
      const target = match[1].replace(/^<|>$/g, "");
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target) || target.startsWith("/")) continue;
      const [rawPath, rawAnchor] = target.split("#", 2);
      let relative, anchor;
      try {
        relative = decodeURIComponent(rawPath);
        anchor = rawAnchor ? decodeURIComponent(rawAnchor).toLowerCase() : null;
      } catch {
        errors.push(`${path.relative(root, file)}:${lineIndex + 1}: malformed link ${target}`);
        continue;
      }
      const resolved = relative ? path.resolve(path.dirname(file), relative) : file;
      if (!resolved.startsWith(root + path.sep) && resolved !== root) {
        errors.push(`${path.relative(root, file)}:${lineIndex + 1}: link leaves checkout: ${target}`);
      } else if (!existsSync(resolved)) {
        errors.push(`${path.relative(root, file)}:${lineIndex + 1}: missing target: ${target}`);
      } else if (anchor && statSync(resolved).isFile() && resolved.endsWith(".md") && !anchors.get(resolved)?.has(anchor)) {
        errors.push(`${path.relative(root, file)}:${lineIndex + 1}: missing anchor: ${target}`);
      }
    }
  }
}
if (errors.length) {
  process.stderr.write(errors.join("\n") + "\n");
  process.exitCode = 1;
} else process.stdout.write(`Checked ${files.length} Markdown files: local links and anchors valid.\n`);

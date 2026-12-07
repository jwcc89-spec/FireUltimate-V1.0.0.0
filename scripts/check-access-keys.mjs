#!/usr/bin/env node
/**
 * Fails when the client names a permission key that server/auth/accessCatalog.mjs does not have,
 * so a typo can never hide a button or page for everyone. Run by `npm test`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { ACCESS_CATALOG_BY_KEY } from "../server/auth/accessCatalog.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const PATTERNS = [
  /<AccessGate[^>]*\spermission="([^"]+)"/g,
  /<AccessPageBar[^>]*\s(?:view|edit)="([^"]+)"/g,
  /\b(?:accessKey|editKey):\s*"([^"]+)"/g,
  /\bgrants\??\.?\[\s*"([^"]+)"\s*\]/g,
  /\bopenAccessDrawer\(\s*"([^"]+)"\s*\)/g,
  /\bpath:[^\n]*?,\s*permission:\s*"([^"]+)"/g,
  // Keep last: only checked in accessDescriptions.ts.
  /^\s*"([a-z]+(?:\.[A-Za-z]+)+)":/gm,
];

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const problems = [];
let checked = 0;
for (const file of sourceFiles(join(root, "src"))) {
  const text = readFileSync(file, "utf8");
  const isDescriptions = file.endsWith("accessDescriptions.ts");
  PATTERNS.forEach((pattern, index) => {
    const isDescriptionPattern = index === PATTERNS.length - 1;
    if (isDescriptionPattern !== isDescriptions) return;
    for (const match of text.matchAll(pattern)) {
      checked += 1;
      if (!ACCESS_CATALOG_BY_KEY.has(match[1])) {
        const line = text.slice(0, match.index).split("\n").length;
        problems.push(`${relative(root, file)}:${line} unknown permission "${match[1]}"`);
      }
    }
  });
}

if (problems.length > 0) {
  console.error(`check-access-keys: ${problems.length} unknown key(s)\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`check-access-keys: ${checked} key references match the access catalog.`);

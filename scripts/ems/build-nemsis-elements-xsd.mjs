/**
 * Builds src/ems/nemsisElementsXsd.generated.ts from the official NEMSIS 3.5.1 XSDs kept in docs/ems/nemsis-3.5.1/xsd.
 *
 * Usage (from the repo root): node scripts/ems/build-nemsis-elements-xsd.mjs
 *
 * Stage 5: the web data dictionary script (build-nemsis-elements.mjs) only covers the Illinois list plus a short extra list.
 * This script reads the XSDs on disk (no network) and writes every EMS element (eXxx.NN) that the web dictionary file does not
 * have yet: name, definition, usage, code list with labels, patterns and limits. src/ems/emsForm.ts looks in both files.
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const XSD_DIR = path.join(ROOT, "docs/ems/nemsis-3.5.1/xsd");
const VERSION = "3.5.1";

function decode(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** A small XML reader: tags, attributes and text. Comments and the XML header are dropped. */
function parseXml(xml) {
  const clean = xml.replace(/<\?[\s\S]*?\?>/g, "").replace(/<!--[\s\S]*?-->/g, "");
  const token = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  const root = { name: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  for (const match of clean.matchAll(token)) {
    if (match[5] !== undefined) {
      stack.at(-1).text += match[5];
      continue;
    }
    if (match[1]) {
      stack.pop();
      continue;
    }
    const attrs = {};
    for (const a of match[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decode(a[2] ?? a[3]);
    const node = { name: match[2].replace(/^xs:/, ""), attrs, children: [], text: "" };
    stack.at(-1).children.push(node);
    if (!match[4]) stack.push(node);
  }
  return root.children[0];
}

function* walk(node) {
  yield node;
  for (const child of node.children) yield* walk(child);
}

const child = (node, name) => node.children.find((entry) => entry.name === name);
const childrenOf = (node, name) => node.children.filter((entry) => entry.name === name);
const docText = (node) => decode(child(node, "annotation") ? (child(child(node, "annotation"), "documentation")?.text ?? "").trim() : "");

async function main() {
  const files = (await readdir(XSD_DIR)).filter((name) => name.endsWith("_v3.xsd"));
  const simpleTypes = new Map();
  const elementNodes = [];
  for (const file of files) {
    const tree = parseXml(await readFile(path.join(XSD_DIR, file), "utf8"));
    for (const node of walk(tree)) {
      if (node.name === "simpleType" && node.attrs.name) simpleTypes.set(node.attrs.name, node);
      if (node.name === "element" && /^e[A-Z][A-Za-z]*\.\d{2}$/.test(node.attrs.name ?? "")) elementNodes.push(node);
    }
  }

  /** Code list, pattern and limits of a simple type, following restrictions and unions. */
  function facets(typeName, seen = new Set()) {
    const result = { options: [], pattern: undefined, minInclusive: undefined, maxInclusive: undefined, minLength: undefined, maxLength: undefined };
    const node = simpleTypes.get(typeName);
    if (!node || seen.has(typeName)) return result;
    seen.add(typeName);
    const union = child(node, "union");
    if (union) {
      for (const member of (union.attrs.memberTypes ?? "").split(/\s+/).filter(Boolean)) result.options.push(...facets(member, seen).options);
      return result;
    }
    const restriction = child(node, "restriction");
    if (!restriction) return result;
    if (restriction.attrs.base && simpleTypes.has(restriction.attrs.base)) {
      const inherited = facets(restriction.attrs.base, seen);
      Object.assign(result, inherited, { options: [...inherited.options] });
    }
    for (const facet of restriction.children) {
      if (facet.name === "enumeration") result.options.push({ value: facet.attrs.value, label: docText(facet) || facet.attrs.value });
      else if (["pattern", "minInclusive", "maxInclusive", "minLength", "maxLength"].includes(facet.name)) result[facet.name] = facet.attrs.value;
    }
    return result;
  }

  function attributeOptions(extension, attributeName) {
    const attribute = extension && childrenOf(extension, "attribute").find((entry) => entry.attrs.name === attributeName);
    if (!attribute) return [];
    const union = attribute.attrs.type ? null : child(child(attribute, "simpleType") ?? attribute, "union");
    if (attribute.attrs.type) return facets(attribute.attrs.type).options;
    if (!union) return [];
    return (union.attrs.memberTypes ?? "").split(/\s+/).filter(Boolean).flatMap((member) => facets(member).options);
  }

  const existing = new Set([...(await readFile(path.join(ROOT, "src/ems/nemsisElements.generated.ts"), "utf8")).matchAll(/^  "([^"]+)": \{/gm)].map((m) => m[1]));
  const illinois = JSON.parse(await readFile(path.join(ROOT, "docs/ems/illinois-351-elements.json"), "utf8"));
  const illinoisUsage = new Map(illinois.elements.map((row) => [row.id, row.usage]));

  const elements = {};
  for (const node of elementNodes) {
    const id = node.attrs.name;
    if (existing.has(id) || elements[id]) continue;
    const doc = child(child(child(node, "annotation") ?? { children: [] }, "documentation") ?? { children: [] }, "nemsisTacDoc");
    if (!doc) continue;
    const field = (name) => decode(child(doc, name)?.text ?? "").trim();
    let typeName = node.attrs.type ?? "";
    let extension;
    const complex = child(node, "complexType");
    if (!typeName && complex) {
      extension = child(child(complex, "simpleContent") ?? { children: [] }, "extension");
      typeName = extension?.attrs.base ?? "";
    } else if (complex) {
      extension = child(child(complex, "simpleContent") ?? { children: [] }, "extension");
    }
    const inline = child(node, "simpleType");
    const parts = typeName ? facets(typeName) : inline ? facets("") : facets("");
    if (inline) {
      const restriction = child(inline, "restriction");
      for (const facet of restriction?.children ?? []) {
        if (facet.name === "enumeration") parts.options.push({ value: facet.attrs.value, label: docText(facet) || facet.attrs.value });
        else if (["pattern", "minInclusive", "maxInclusive", "minLength", "maxLength"].includes(facet.name)) parts[facet.name] = facet.attrs.value;
      }
    }
    const element = {
      id,
      name: field("name"),
      definition: field("definition"),
      usage: field("usage") || "Optional",
      national: field("national") === "Yes",
      repeats: node.attrs.maxOccurs === "unbounded",
      nillable: node.attrs.nillable === "true",
      dataType: typeName || "string",
    };
    if (parts.options.length) element.options = parts.options;
    const notValues = attributeOptions(extension, "NV");
    if (notValues.length) element.notValues = notValues;
    const pertinentNegatives = attributeOptions(extension, "PN");
    if (pertinentNegatives.length) element.pertinentNegatives = pertinentNegatives;
    for (const name of ["pattern", "minInclusive", "maxInclusive", "minLength", "maxLength"]) if (parts[name] !== undefined) element[name] = parts[name];
    element.illinois = illinoisUsage.has(id);
    if (illinoisUsage.get(id)) element.illinoisUsage = illinoisUsage.get(id);
    elements[id] = element;
  }

  const sorted = Object.fromEntries(Object.entries(elements).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })));
  const output = `// Generated by scripts/ems/build-nemsis-elements-xsd.mjs from the NEMSIS ${VERSION} XSDs in docs/ems/nemsis-3.5.1/xsd. Do not edit by hand.
// Holds every EMS element that nemsisElements.generated.ts (the web data dictionary) does not have.

import type { NemsisElement } from "./nemsisElements.generated";

export const XSD_ELEMENTS: Record<string, NemsisElement> = ${JSON.stringify(sorted, null, 2)};
`;
  await writeFile(path.join(ROOT, "src/ems/nemsisElementsXsd.generated.ts"), output);
  console.log(`Wrote ${Object.keys(sorted).length} elements (${existing.size} are already in the web dictionary file).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

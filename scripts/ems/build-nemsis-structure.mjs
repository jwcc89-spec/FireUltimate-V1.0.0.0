#!/usr/bin/env node
/**
 * Builds server/nemsis/emsStructure.generated.json from the official NEMSIS 3.5.1 XSDs
 * (docs/ems/nemsis-3.5.1/xsd/). The export writer walks this map so element order, nesting and
 * Not Value rules always follow the XSD.
 *
 * Usage: node scripts/ems/build-nemsis-structure.mjs
 *
 * Node shape (short keys keep the file small):
 *   n   element name              min / max   occurrence (max: number or "unbounded")
 *   nil nillable (can carry NV / PN)          u   NEMSIS usage: Mandatory | Required | Recommended | Optional
 *   t   data type name (leaf only)            nv / pn  attribute NV / PN allowed
 *   k   children (group only)
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const xsdDir = path.join(root, "docs/ems/nemsis-3.5.1/xsd");
const outFile = path.join(root, "server/nemsis/emsStructure.generated.json");

/** Tiny XML reader: enough for the NEMSIS XSDs (no mixed content, no entities beyond the basics). */
export function parseXml(text) {
  const clean = text.replace(/<\?[\s\S]*?\?>/g, "").replace(/<!--[\s\S]*?-->/g, "");
  const tag = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  const stack = [{ name: "#root", attrs: {}, children: [] }];
  let match;
  while ((match = tag.exec(clean))) {
    const [, closing, name, attrText, selfClose] = match;
    if (closing) {
      stack.pop();
      continue;
    }
    const attrs = {};
    for (const a of attrText.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = a[2] ?? a[3];
    const node = { name, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClose) stack.push(node);
  }
  return stack[0].children[0];
}

const kids = (node, name) => node.children.filter((child) => child.name === name);
const first = (node, name) => kids(node, name)[0];

function loadSchema(file) {
  return parseXml(readFileSync(path.join(xsdDir, file), "utf8"));
}

/** usage text from the element's NEMSIS documentation block */
function usageOf(element, rawByName) {
  const raw = rawByName.get(element.attrs.name) ?? "";
  return /<usage>([A-Za-z]+)<\/usage>/.exec(raw)?.[1] ?? "";
}

/** Raw text blocks per element name so the usage tag can be read (the mini parser drops text). */
function usageIndex(file) {
  const text = readFileSync(path.join(xsdDir, file), "utf8");
  const map = new Map();
  for (const m of text.matchAll(/<xs:element name="([A-Za-z.0-9]+)"[^>]*>\s*<xs:annotation>[\s\S]*?<\/xs:annotation>/g)) {
    map.set(m[1], m[0]);
  }
  return map;
}

const files = (await import("node:fs")).readdirSync(xsdDir).filter((f) => /^(e|d|Common|EMS|DEM)/.test(f) && f.endsWith(".xsd"));
const usageByFile = new Map(files.map((f) => [f, usageIndex(f)]));
const usageGlobal = new Map();
for (const map of usageByFile.values()) for (const [k, v] of map) if (!usageGlobal.has(k)) usageGlobal.set(k, v);

const namedTypes = new Map();
for (const file of files) {
  const schema = loadSchema(file);
  for (const type of kids(schema, "xs:complexType")) if (type.attrs.name) namedTypes.set(type.attrs.name, type);
}

function leafInfo(element) {
  const complex = first(element, "xs:complexType");
  const info = { t: element.attrs.type ?? "" };
  const attrs = [];
  if (complex) {
    const simple = first(complex, "xs:simpleContent");
    const ext = simple ? first(simple, "xs:extension") : null;
    if (ext) {
      info.t = ext.attrs.base ?? info.t;
      attrs.push(...kids(ext, "xs:attribute").map((a) => a.attrs.name));
    }
  }
  if (!info.t) info.t = "string";
  if (attrs.includes("NV")) info.nv = true;
  if (attrs.includes("PN")) info.pn = true;
  return info;
}

function occurs(element) {
  const min = element.attrs.minOccurs === undefined ? 1 : Number(element.attrs.minOccurs);
  const maxRaw = element.attrs.maxOccurs;
  const max = maxRaw === undefined ? 1 : maxRaw === "unbounded" ? "unbounded" : Number(maxRaw);
  return { min, max };
}

function sequenceOf(complex) {
  const sequence = first(complex, "xs:sequence");
  return sequence ? kids(sequence, "xs:element") : [];
}

function build(element) {
  const { min, max } = occurs(element);
  const node = { n: element.attrs.name, min, max };
  const usage = usageOf(element, usageGlobal);
  if (usage) node.u = usage;
  if (element.attrs.nillable === "true") node.nil = true;
  const complex = first(element, "xs:complexType");
  const typeName = element.attrs.type;
  const named = typeName ? namedTypes.get(typeName) : null;
  const holder = named ?? complex;
  const children = holder ? sequenceOf(holder) : [];
  if (children.length > 0) {
    node.k = children.map(build);
  } else {
    Object.assign(node, leafInfo(element));
  }
  return node;
}

const ems = loadSchema("EMSDataSet_v3.xsd");
const root1 = first(ems, "xs:element");
const header = sequenceOf(first(root1, "xs:complexType"))[0];
const out = { version: "3.5.1.251001CP2", header: build(header) };
mkdirSync(path.dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(out) + "\n");

let leaves = 0;
let groups = 0;
(function count(node) {
  if (node.k) {
    groups += 1;
    node.k.forEach(count);
  } else leaves += 1;
})(out.header);
console.log(`Wrote ${path.relative(root, outFile)}: ${groups} groups, ${leaves} elements.`);

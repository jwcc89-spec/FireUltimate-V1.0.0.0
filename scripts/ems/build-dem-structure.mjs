#!/usr/bin/env node
/**
 * Builds src/ems/demStructure.generated.json from the official NEMSIS 3.5.1 XSDs (docs/ems/nemsis-3.5.1/xsd/).
 * It describes every DEMDataSet section (dAgency ... dFacility): groups, elements, usage, pick lists, limits.
 * The EMS Settings > Agency Demographics screens (client) and the DEM XML writer (server, Step 4.2) both read it.
 *
 * Usage: node scripts/ems/build-dem-structure.mjs
 *
 * Node shape (short keys keep the file small):
 *   n element name   min / max occurrence ("unbounded" or number)   u usage   nil nillable   nv allowed Not Value codes
 *   name / def   readable name and definition   t   XSD type name
 *   o  pick list [[code, label], ...]   p pattern   l1/l2 min/max length   v1/v2 min/max value
 *   a  extra attributes [{ n, o? }]   g  true when the group carries a UUID attribute   k  children (groups)
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const xsdDir = path.join(root, "docs/ems/nemsis-3.5.1/xsd");
const outFile = path.join(root, "src/ems/demStructure.generated.json");

function decode(value) {
  return value.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

/** Small XML reader that keeps text: enough for the NEMSIS XSDs. */
function parseXml(source) {
  const clean = source.replace(/<\?[\s\S]*?\?>/g, "").replace(/<!--[\s\S]*?-->/g, "");
  const tag = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  const stack = [{ name: "#root", attrs: {}, children: [], text: "" }];
  let last = 0;
  let match;
  while ((match = tag.exec(clean))) {
    stack[stack.length - 1].text += clean.slice(last, match.index);
    last = tag.lastIndex;
    const [, closing, name, attrText, selfClose] = match;
    if (closing) {
      stack.pop();
      continue;
    }
    const attrs = {};
    for (const a of attrText.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decode(a[2] ?? a[3]);
    const node = { name, attrs, children: [], text: "" };
    stack[stack.length - 1].children.push(node);
    if (!selfClose) stack.push(node);
  }
  return stack[0].children[0];
}

const kids = (node, name) => node.children.filter((child) => child.name === name);
const first = (node, name) => kids(node, name)[0];
const clean = (text) => decode(text).replace(/\s+/g, " ").trim();

const files = (await import("node:fs")).readdirSync(xsdDir).filter((f) => f.endsWith(".xsd"));
const simpleTypes = new Map();
const complexTypes = new Map();
for (const file of files) {
  const schema = parseXml(readFileSync(path.join(xsdDir, file), "utf8"));
  for (const t of kids(schema, "xs:simpleType")) if (t.attrs.name) simpleTypes.set(t.attrs.name, t);
  for (const t of kids(schema, "xs:complexType")) if (t.attrs.name) complexTypes.set(t.attrs.name, t);
}

function docOf(node) {
  const doc = first(first(node, "xs:annotation") ?? { children: [] }, "xs:documentation");
  return doc ?? null;
}

/** Enumerations, pattern and length limits for a named or inline simple type (follows `base` chains). */
function restrictionOf(typeNameOrNode, depth = 0) {
  if (depth > 6) return {};
  const node = typeof typeNameOrNode === "string" ? simpleTypes.get(typeNameOrNode) : typeNameOrNode;
  if (!node) return {};
  const restriction = first(node, "xs:restriction");
  if (!restriction) return {};
  const info = restriction.attrs.base && simpleTypes.has(restriction.attrs.base) ? restrictionOf(restriction.attrs.base, depth + 1) : {};
  const options = kids(restriction, "xs:enumeration").map((e) => [e.attrs.value, clean(docOf(e)?.text ?? e.attrs.value)]);
  if (options.length) info.o = options;
  const facet = (name) => first(restriction, `xs:${name}`)?.attrs.value;
  if (facet("pattern") !== undefined) info.p = facet("pattern");
  if (facet("minLength") !== undefined) info.l1 = Number(facet("minLength"));
  if (facet("maxLength") !== undefined) info.l2 = Number(facet("maxLength"));
  if (facet("minInclusive") !== undefined) info.v1 = facet("minInclusive");
  if (facet("maxInclusive") !== undefined) info.v2 = facet("maxInclusive");
  return info;
}

const NOT_VALUES = { "NV.NotApplicable": "7701001", "NV.NotRecorded": "7701003", "NV.NotReporting": "7701005" };

function occurs(element) {
  const min = element.attrs.minOccurs === undefined ? 1 : Number(element.attrs.minOccurs);
  const maxRaw = element.attrs.maxOccurs;
  return { min, max: maxRaw === undefined ? 1 : maxRaw === "unbounded" ? "unbounded" : Number(maxRaw) };
}

function sequenceOf(complex) {
  const sequence = first(complex, "xs:sequence");
  return sequence ? kids(sequence, "xs:element") : [];
}

function tacDoc(element) {
  const doc = docOf(element);
  const tac = doc ? first(doc, "nemsisTacDoc") : null;
  const read = (name) => (tac ? clean(first(tac, name)?.text ?? "") : "");
  return { name: read("name"), def: read("definition"), usage: read("usage"), plain: doc && !tac ? clean(doc.text) : "" };
}

function build(element) {
  const { min, max } = occurs(element);
  const doc = tacDoc(element);
  const node = { n: element.attrs.name, min, max };
  if (doc.name) node.name = doc.name;
  if (doc.def || doc.plain) node.def = doc.def || doc.plain;
  if (doc.usage) node.u = doc.usage;
  if (element.attrs.nillable === "true") node.nil = true;
  const inline = first(element, "xs:complexType");
  const named = element.attrs.type ? complexTypes.get(element.attrs.type) : null;
  const holder = named ?? inline;
  const children = holder ? sequenceOf(holder) : [];
  if (children.length) {
    node.k = children.map(build);
    if (kids(holder, "xs:attribute").some((a) => a.attrs.name === "UUID")) node.g = true;
    return node;
  }
  let typeName = element.attrs.type ?? "";
  const extras = [];
  const simple = inline ? first(inline, "xs:simpleContent") : null;
  const ext = simple ? first(simple, "xs:extension") : null;
  if (ext) {
    typeName = ext.attrs.base ?? typeName;
    for (const a of kids(ext, "xs:attribute")) {
      if (a.attrs.name === "NV") {
        node.nv = (first(a, "xs:simpleType") ? first(first(a, "xs:simpleType"), "xs:union")?.attrs.memberTypes ?? "" : "")
          .split(/\s+/)
          .map((member) => NOT_VALUES[member])
          .filter(Boolean);
      } else if (a.attrs.name === "PN") node.pn = true;
      else if (a.attrs.name !== "CorrelationID") {
        const extra = { n: a.attrs.name };
        const o = a.attrs.type ? restrictionOf(a.attrs.type).o : undefined;
        if (o) extra.o = o;
        extras.push(extra);
      }
    }
  }
  const inlineSimple = first(element, "xs:simpleType");
  node.t = typeName || "string";
  Object.assign(node, inlineSimple ? restrictionOf(inlineSimple) : typeName ? restrictionOf(typeName) : {});
  if (extras.length) node.a = extras;
  return node;
}

const SECTIONS = ["dRecord", "dAgency", "dContact", "dConfiguration", "dLocation", "dVehicle", "dPersonnel", "dDevice", "dFacility"];
const dem = parseXml(readFileSync(path.join(xsdDir, "DEMDataSet_v3.xsd"), "utf8"));
const rootElement = first(dem, "xs:element");
const report = sequenceOf(first(rootElement, "xs:complexType")).find((e) => e.attrs.name === "DemographicReport");
const sectionElements = sequenceOf(first(report, "xs:complexType"));
const sections = [];
for (const el of sectionElements) {
  if (!SECTIONS.includes(el.attrs.name)) continue;
  const type = complexTypes.get(el.attrs.type);
  sections.push({
    id: el.attrs.name,
    required: occurs(el).min > 0,
    def: clean(docOf(el)?.text ?? ""),
    k: sequenceOf(type).map(build),
  });
}

const json = JSON.stringify({ version: "3.5.1.251001CP2", sections }) + "\n";
writeFileSync(outFile, json);
writeFileSync(path.join(root, "server/nemsis/demStructure.generated.json"), json);
let leaves = 0;
(function count(nodes) {
  for (const node of nodes) node.k ? count(node.k) : (leaves += 1);
})(sections.flatMap((s) => s.k));
console.log(`Wrote ${path.relative(root, outFile)}: ${sections.length} sections, ${leaves} elements.`);

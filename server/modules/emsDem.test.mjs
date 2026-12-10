import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cleanDem, DEM_SECTION_IDS } from "./emsDem.mjs";

const STRUCTURE = JSON.parse(readFileSync(new URL("../nemsis/demStructure.generated.json", import.meta.url), "utf8"));
const DEM_1 = readFileSync(new URL("../../docs/ems/nemsis-pretesting/xml/full/2026-DEM-1_v351.xml", import.meta.url), "utf8");

/** Tiny reader for the DEM-1 test file: elements with attributes and text. */
function parse(xml) {
  const body = xml.replace(/<\?[\s\S]*?\?>/g, "").replace(/<!--[\s\S]*?-->/g, "");
  const tag = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
  const root = { name: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  let last = 0;
  let match;
  while ((match = tag.exec(body))) {
    stack.at(-1).text += body.slice(last, match.index);
    last = tag.lastIndex;
    if (match[1]) {
      stack.pop();
      continue;
    }
    const attrs = {};
    for (const a of match[3].matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) attrs[a[1]] = a[2].replace(/&amp;/g, "&");
    const node = { name: match[2], attrs, children: [], text: "" };
    stack.at(-1).children.push(node);
    if (!match[4]) stack.push(node);
  }
  return root.children[0];
}

/** DEM XML elements -> the stored shape, using the structure map. Not Values (xsi:nil + NV) are stored as the NV code. */
function toInstance(nodes, xmlParent) {
  const instance = { v: {}, g: {} };
  for (const node of nodes) {
    const found = xmlParent.children.filter((child) => child.name === node.n);
    if (node.k) {
      if (found.length) instance.g[node.n] = found.map((child) => ({ ...toInstance(node.k, child), ...(child.attrs.UUID ? { id: child.attrs.UUID } : {}) }));
      continue;
    }
    if (!found.length) continue;
    const many = node.max === "unbounded" || node.max > 1;
    const valueOf = (child) => (child.attrs.NV ? child.attrs.NV : child.text.trim());
    instance.v[node.n] = many ? found.map(valueOf) : valueOf(found[0]);
    for (const attribute of node.a ?? []) {
      const list = found.map((child) => child.attrs[attribute.n] ?? "");
      if (list.some(Boolean)) instance.v[`${node.n}@${attribute.n}`] = many ? list : list[0];
    }
  }
  return instance;
}

function countValues(instance) {
  let total = 0;
  for (const value of Object.values(instance.v)) total += Array.isArray(value) ? value.filter(Boolean).length : 1;
  for (const entries of Object.values(instance.g)) for (const entry of entries) total += countValues(entry);
  return total;
}

test("every element of the official DEM-1 test case can be stored (nothing is dropped by the cleaner)", () => {
  const report = parse(DEM_1).children.find((child) => child.name === "DemographicReport");
  const dem = {};
  for (const section of STRUCTURE.sections) {
    if (section.id === "dRecord") continue;
    const xml = report.children.find((child) => child.name === section.id);
    if (xml) dem[section.id] = toInstance(section.k, xml);
  }
  const before = Object.values(dem).reduce((sum, instance) => sum + countValues(instance), 0);
  assert.ok(before > 300, `expected many DEM-1 values, found ${before}`);
  const cleaned = cleanDem(dem);
  const after = Object.values(cleaned).reduce((sum, instance) => sum + countValues(instance), 0);
  assert.equal(after, before);
  assert.deepEqual(Object.keys(cleaned).sort(), DEM_SECTION_IDS.filter((id) => dem[id]).sort());
  // Every group entry keeps the UUID from the file.
  assert.equal(cleaned.dContact.g["dContact.ContactInfoGroup"][0].id, "da588d6c-03ed-4819-a390-526432741964");
});

test("cleanDem ignores junk and oversized input", () => {
  assert.deepEqual(cleanDem(null), {});
  assert.deepEqual(cleanDem({ dAgency: "nope", dFake: { v: { a: "b" } } }), {});
  const long = "x".repeat(5000);
  const cleaned = cleanDem({ dAgency: { v: { "dAgency.03": long } } });
  assert.equal(cleaned.dAgency.v["dAgency.03"].length, 2000);
});

import { readFileSync } from "node:fs";

const STRUCTURE = JSON.parse(readFileSync(new URL("../nemsis/demStructure.generated.json", import.meta.url), "utf8"));

/** Test helper: reads an official DEM test file into the stored demographics shape (settings.dem). */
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


export function demFromXml(xml) {
  const report = parse(xml).children.find((child) => child.name === "DemographicReport");
  const dem = {};
  for (const section of STRUCTURE.sections) {
    if (section.id === "dRecord") continue;
    const found = report.children.find((child) => child.name === section.id);
    if (found) dem[section.id] = toInstance(section.k, found);
  }
  return dem;
}

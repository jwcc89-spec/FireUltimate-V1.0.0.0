/**
 * Compares an exported NEMSIS 3.5.1 XML file (DEMDataSet or EMSDataSet) against an official
 * NEMSIS TAC pre-test expected XML file, ignoring auto-generated IDs, timestamps, software
 * identity elements, and "[Your ...]" placeholders.
 */

const IGNORED_ELEMENTS = new Set([
  "dRecord.01",
  "dRecord.02",
  "dRecord.03",
  "eRecord.01",
  "eRecord.02",
  "eRecord.03",
  "eRecord.04",
]);

const IGNORED_ATTRS = new Set([
  "UUID",
  "CorrelationID",
  "timeStamp",
  "xmlns",
  "xmlns:xsi",
  "xsi:schemaLocation",
]);

function decodeXmlEntities(text) {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function parseAttributes(attrText) {
  const attrs = {};
  const re = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  for (const m of attrText.matchAll(re)) {
    const name = m[1];
    const value = decodeXmlEntities(m[2] ?? m[3] ?? "");
    attrs[name] = value;
  }
  return attrs;
}

/**
 * Lightweight, zero-dependency XML tree parser sufficient for NEMSIS DEMDataSet/EMSDataSet XML.
 * @param {string} xml
 * @returns {{ name: string, attrs: Record<string,string>, text: string, children: any[] }}
 */
export function parseXmlTree(xml) {
  const stripped = xml
    .replace(/^\uFEFF/, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  const root = { name: "#document", attrs: {}, text: "", children: [] };
  const stack = [root];
  const tokenRe = /<!\[CDATA\[([\s\S]*?)\]\]>|<\/([A-Za-z_][\w:.-]*)\s*>|<([A-Za-z_][\w:.-]*)((?:\s+[^<>]*?)?)(\/?)>|([^<]+)/g;

  for (const m of stripped.matchAll(tokenRe)) {
    const parent = stack[stack.length - 1];
    if (m[1] !== undefined) {
      parent.text += m[1];
    } else if (m[2] !== undefined) {
      const closeName = m[2];
      if (stack.length > 1 && stack[stack.length - 1].name === closeName) {
        stack.pop();
      }
    } else if (m[3] !== undefined) {
      const name = m[3];
      const attrs = parseAttributes(m[4] ?? "");
      const selfClosing = m[5] === "/";
      const node = { name, attrs, text: "", children: [] };
      parent.children.push(node);
      if (!selfClosing) {
        stack.push(node);
      }
    } else if (m[6] !== undefined) {
      const decoded = decodeXmlEntities(m[6]);
      if (decoded.trim()) {
        parent.text += decoded;
      }
    }
  }

  if (root.children.length === 0) {
    throw new Error("XML document has no root element.");
  }
  return root.children[0];
}

const OFFSET_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/** Two values match when they are equal, or when both are offset timestamps for the same moment (for example -04:00 and -05:00). */
function sameValue(expected, actual) {
  if (expected === actual) return true;
  if (OFFSET_STAMP.test(expected) && OFFSET_STAMP.test(actual)) {
    return new Date(expected).getTime() === new Date(actual).getTime();
  }
  return false;
}

function isPlaceholder(value) {
  return /^\s*\[Your\b[\s\S]*\]\s*$/i.test(value);
}

function filteredAttrs(attrs) {
  const out = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (IGNORED_ATTRS.has(k)) continue;
    out[k] = v;
  }
  return out;
}

function groupChildrenByName(children) {
  const groups = new Map();
  for (const child of children) {
    let list = groups.get(child.name);
    if (!list) {
      list = [];
      groups.set(child.name, list);
    }
    list.push(child);
  }
  return groups;
}

function compareNodes(expected, actual, path, diffs) {
  if (IGNORED_ELEMENTS.has(expected.name)) {
    return;
  }

  // Compare attributes (excluding ignored ones)
  const expAttrs = filteredAttrs(expected.attrs);
  const actAttrs = filteredAttrs(actual.attrs);
  const allAttrKeys = new Set([...Object.keys(expAttrs), ...Object.keys(actAttrs)]);
  for (const key of allAttrKeys) {
    const expVal = expAttrs[key];
    const actVal = actAttrs[key];
    if (expVal !== undefined && isPlaceholder(expVal)) continue;
    if (expVal === undefined && actVal !== undefined) {
      diffs.extra.push({ path: `${path}/@${key}`, actual: actVal });
    } else if (expVal !== undefined && actVal === undefined) {
      diffs.missing.push({ path: `${path}/@${key}`, expected: expVal });
    } else if (!sameValue(expVal, actVal)) {
      diffs.mismatch.push({ path: `${path}/@${key}`, expected: expVal, actual: actVal });
    }
  }

  // Compare leaf text if no element children in expected
  const expText = expected.text.trim();
  const actText = actual.text.trim();
  if (expected.children.length === 0 && actual.children.length === 0) {
    if (!isPlaceholder(expText) && !sameValue(expText, actText)) {
      diffs.mismatch.push({ path, expected: expText, actual: actText });
    }
    return;
  }

  const expGroups = groupChildrenByName(expected.children);
  const actGroups = groupChildrenByName(actual.children);
  const allNames = new Set([...expGroups.keys(), ...actGroups.keys()]);

  for (const name of allNames) {
    if (IGNORED_ELEMENTS.has(name)) continue;
    const expList = expGroups.get(name) ?? [];
    const actList = actGroups.get(name) ?? [];
    const maxLen = Math.max(expList.length, actList.length);
    for (let i = 0; i < maxLen; i++) {
      const suffix = maxLen > 1 ? `[${i + 1}]` : "";
      const childPath = `${path} > ${name}${suffix}`;
      const expChild = expList[i];
      const actChild = actList[i];
      if (!expChild && actChild) {
        diffs.extra.push({ path: childPath, actual: actChild.text.trim() || `<${name}>` });
      } else if (expChild && !actChild) {
        diffs.missing.push({ path: childPath, expected: expChild.text.trim() || `<${name}>` });
      } else if (expChild && actChild) {
        compareNodes(expChild, actChild, childPath, diffs);
      }
    }
  }
}

/**
 * Compares two NEMSIS XML strings.
 * @param {string} expectedXml
 * @param {string} actualXml
 * @returns {{ match: boolean, missing: any[], extra: any[], mismatch: any[] }}
 */
export function compareNemsisXml(expectedXml, actualXml) {
  const expRoot = parseXmlTree(expectedXml);
  const actRoot = parseXmlTree(actualXml);
  const diffs = { missing: [], extra: [], mismatch: [] };

  if (expRoot.name !== actRoot.name) {
    diffs.mismatch.push({ path: "/", expected: expRoot.name, actual: actRoot.name });
    return { match: false, ...diffs };
  }

  compareNodes(expRoot, actRoot, expRoot.name, diffs);
  const match = diffs.missing.length === 0 && diffs.mismatch.length === 0 && diffs.extra.length === 0;
  return { match, ...diffs };
}

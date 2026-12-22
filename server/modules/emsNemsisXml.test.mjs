import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { illinoisProblems } from "./emsIllinois.mjs";
import { buildNemsisXml, cityProblems, gnisForCity, reportUuid, withOffset } from "./emsNemsisXml.mjs";
import { validateNemsisXml } from "./emsNemsisValidate.mjs";

const STRUCTURE = JSON.parse(readFileSync(new URL("../nemsis/emsStructure.generated.json", import.meta.url), "utf8"));
const CASES = [
  "2026-EMS-1-RespiratoryTransfer_v351.xml",
  "2026-EMS-2-Drowning_v351.xml",
  "2026-EMS-3-Fire_v351.xml",
  "2026-EMS-4-CanceledStandby_v351.xml",
  "2026-EMS-5-Evacuation_v351.xml",
];

/** Reads XML into a tree that keeps text and attributes. */
function parseWithText(xml) {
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
    for (const a of match[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = a[2] ?? a[3];
    const node = { name: match[2], attrs, children: [], text: "" };
    stack.at(-1).children.push(node);
    if (!match[4]) stack.push(node);
  }
  return root.children[0];
}

const unescape = (text) => text.trim().replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Turns one XML group into the flat-by-element-ID payload the app stores (rows for repeating groups). */
function addToScope(scope, node, def) {
  if (def.k) {
    const inner = {};
    for (const child of node.children) {
      const childDef = def.k.find((candidate) => candidate.n === child.name);
      if (childDef) addToScope(inner, child, childDef);
    }
    if (def.max === "unbounded" || def.max > 1) {
      (scope[def.n] ??= []).push({ id: `row${(scope[def.n]?.length ?? 0) + 1}`, ...inner });
    } else {
      Object.assign(scope, inner);
    }
    return;
  }
  // The app stores one value per field: the text, or the NV / PN code when the element is empty (nil).
  const value = unescape(node.text) || node.attrs.PN || node.attrs.NV || "";
  if (def.max === "unbounded" || def.max > 1) (scope[def.n] ??= []).push(value);
  else scope[def.n] = value;
}

function payloadFrom(xml) {
  const root = parseWithText(xml);
  const header = root.children[0];
  const pcr = header.children.find((child) => child.name === "PatientCareReport");
  const pcrDef = STRUCTURE.header.k.find((child) => child.n === "PatientCareReport");
  const payload = {};
  for (const section of pcr.children) {
    const def = pcrDef.k.find((candidate) => candidate.n === section.name);
    if (def) addToScope(payload, section, def);
  }
  const demographic = Object.fromEntries(
    header.children.find((child) => child.name === "DemographicGroup").children.map((child) => [child.name, unescape(child.text)]),
  );
  return { payload, demographic };
}

for (const name of CASES) {
  test(`${name}: re-exporting its data gives XML with no XSD or national errors`, async () => {
    const source = readFileSync(new URL(`../../docs/ems/nemsis-pretesting/xml/full/${name}`, import.meta.url), "utf8");
    const { payload, demographic } = payloadFrom(source);
    const xml = buildNemsisXml(
      { id: "case", tenantId: "t", reportNumber: payload["eRecord.01"] },
      payload,
      { agencyStateId: demographic["dAgency.01"], agencyNumber: demographic["dAgency.02"], agencyState: demographic["dAgency.04"], agencyName: payload["eResponse.02"] },
    );
    const result = await validateNemsisXml(xml, { illinois: false, pretest: true });
    assert.deepEqual(result.issues.filter((issue) => issue.level === "error"), []);
  });
}

test("a nearly empty chart exports XSD-valid XML (required elements become Not Recorded)", async () => {
  // Mandatory elements cannot be Not Recorded, so a chart must hold real values for them. Take a set from a test case.
  const source = readFileSync(new URL(`../../docs/ems/nemsis-pretesting/xml/full/${CASES[0]}`, import.meta.url), "utf8");
  const full = payloadFrom(source).payload;
  const mandatory = ["eResponse.05", "eResponse.07", "eResponse.13", "eResponse.14", "eResponse.23", "eDispatch.01", "eTimes.03", "eTimes.13", "eDisposition.27"];
  const payload = { "ePatient.02": "Doe" };
  for (const key of mandatory) {
    const value = full[key] ?? Object.values(full).flatMap((v) => (Array.isArray(v) ? v : [])).filter((row) => row && typeof row === "object").map((row) => row[key]).find(Boolean);
    if (value) payload[key] = value;
  }
  const xml = buildNemsisXml({ id: "r1", tenantId: "t1", reportNumber: "26-0001" }, payload, { agencyStateId: "1234", agencyNumber: "1234", agencyState: "IL", agencyName: "Test EMS" });
  assert.match(xml, /<ePatient\.02>Doe<\/ePatient\.02>/);
  assert.match(xml, /<eVitals\.06 xsi:nil="true" NV="7701003"\/>/);
  const result = await validateNemsisXml(xml, { illinois: false });
  const xsd = result.issues.filter((issue) => issue.source === "xsd");
  assert.deepEqual(xsd, [], JSON.stringify(xsd.slice(0, 5)));
});

test("stored Not Value and pertinent negative codes become NV and PN attributes", () => {
  const xml = buildNemsisXml(
    { id: "r1", tenantId: "t1", reportNumber: "26-0001" },
    { "ePatient.13": "7701001", "eVitals.VitalGroup": [{ id: "v1", "eVitals.06": "8801023", "eVitals.10": "72" }] },
    {},
  );
  assert.match(xml, /<ePatient\.13 xsi:nil="true" NV="7701001"\/>/);
  assert.match(xml, /<eVitals\.06 xsi:nil="true" PN="8801023"\/>/);
  assert.match(xml, /<eVitals\.10>72<\/eVitals\.10>/);
});

test("groups nest the way the XSD says and elements follow XSD order", () => {
  const xml = buildNemsisXml(
    { id: "r1", tenantId: "t1", reportNumber: "26-0001" },
    { "eVitals.VitalGroup": [{ id: "v1", "eVitals.06": "120", "eVitals.07": "80", "custom.tempF": "98.6" }] },
    {},
  );
  assert.match(xml, /<eVitals\.BloodPressureGroup>\s*<eVitals\.06>120<\/eVitals\.06>\s*<eVitals\.07>80<\/eVitals\.07>/);
  assert.ok(!xml.includes("custom."));
  assert.ok(xml.indexOf("<eRecord>") < xml.indexOf("<eTimes>") && xml.indexOf("<eTimes>") < xml.indexOf("<ePatient>"));
});

test("report UUIDs are stable, valid, and differ by tenant", () => {
  const a = reportUuid({ id: "abc", tenantId: "t1" });
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(a, reportUuid({ id: "abc", tenantId: "t1" }));
  assert.notEqual(a, reportUuid({ id: "abc", tenantId: "t2" }));
});

test("local times get the department's UTC offset for the season", () => {
  assert.equal(withOffset("2026-01-15T08:00:00"), "2026-01-15T08:00:00-06:00");
  assert.equal(withOffset("2026-07-15T08:00"), "2026-07-15T08:00:00-05:00");
});

test("city names become GNIS codes; unknown cities are left out and reported", () => {
  assert.equal(gnisForCity("Kankakee", "17"), "2395489");
  assert.equal(gnisForCity("city of kankakee", "17"), "2395489");
  assert.equal(gnisForCity("Bourbonnais", "17"), "2398154");
  assert.equal(gnisForCity("St. Anne", "17") === gnisForCity("Saint Anne", "17"), true);
  assert.equal(gnisForCity("2395489", "17"), "2395489");
  assert.equal(gnisForCity("Nowhereville", "17"), "");
  const settings = { agencyState: "IL" };
  const xml = buildNemsisXml({ id: "r", tenantId: "t", reportNumber: "26-1" }, { "eScene.17": "Kankakee", "ePatient.06": "Nowhereville" }, settings);
  assert.match(xml, /<eScene\.17>2395489<\/eScene\.17>/);
  assert.ok(!xml.includes("Nowhereville") && !xml.includes("<ePatient.06"), "an unmatched optional city is left out, never sent as text");
  const problems = cityProblems({ "ePatient.06": "Nowhereville", "eScene.17": "Kankakee" }, settings);
  assert.equal(problems.length, 1);
  assert.equal(problems[0].element, "ePatient.06");
});

const CRESCENT = {
  agencyStateId: "6773",
  agencyNumber: "6773",
  agencyState: "IL",
  agencyName: "Crescent-Iroquois EMS",
  emsSystemCode: "0746",
  units: [{ unitId: "Medic 1", callSign: "M1", capability: "", stateVehicleNumber: "677301" }],
};

test("a made-up Crescent-Iroquois chart has no Fatal or Error results from the Illinois rules", async () => {
  const source = readFileSync(new URL(`../../docs/ems/nemsis-pretesting/xml/full/${CASES[0]}`, import.meta.url), "utf8");
  const { payload } = payloadFrom(source);
  delete payload["eCustomResults.ResultsGroup"];
  Object.assign(payload, { "eResponse.01": "9999", "eResponse.13": "Medic 1", "eDispatch.02": "2302001", "ePatient.13": "9906001" });
  for (const row of payload["eProcedures.ProcedureGroup"] ?? []) if (!/^([1-9]|10)$/.test(row["eProcedures.05"] ?? "")) row["eProcedures.05"] = "1";
  const xml = buildNemsisXml({ id: "ci1", tenantId: "t", reportNumber: "26-0001" }, payload, CRESCENT);
  const result = await validateNemsisXml(xml, { illinois: true });
  assert.deepEqual(result.skipped, []);
  const errors = result.issues.filter((issue) => issue.level === "error");
  assert.deepEqual(errors, [], JSON.stringify(errors.slice(0, 5)));
  assert.deepEqual(illinoisProblems(payload, CRESCENT), []);
});

test("Illinois export: IDPH vehicle number, EMS System custom element, agency from settings, blank Sex as Not Recorded", () => {
  const xml = buildNemsisXml({ id: "r", tenantId: "t", reportNumber: "26-1" }, { "eResponse.01": "9999", "eResponse.13": "Medic 1" }, CRESCENT);
  assert.match(xml, /<eResponse\.01>6773<\/eResponse\.01>/);
  assert.match(xml, /<eResponse\.13>677301<\/eResponse\.13>/);
  assert.match(xml, /<\/DemographicGroup>\s*<eCustomConfiguration>\s*<eCustomConfiguration\.CustomGroup CustomElementID="IllinoisEMSSystemNumber">\s*<eCustomConfiguration\.01>Illinois EMS System Number<\/eCustomConfiguration\.01>/);
  assert.match(xml, /<eCustomResults\.ResultsGroup>\s*<eCustomResults\.01>0746<\/eCustomResults\.01>\s*<eCustomResults\.02>IllinoisEMSSystemNumber<\/eCustomResults\.02>/);
  assert.match(xml, /<ePatient\.25 xsi:nil="true" NV="7701003"\/>/);
  const elsewhere = buildNemsisXml({ id: "r", tenantId: "t", reportNumber: "26-1" }, { "eResponse.13": "Medic 1" }, { ...CRESCENT, agencyState: "IN" });
  assert.ok(!elsewhere.includes("eCustom"), "only Illinois departments get the Illinois custom element");
});

test("Illinois settings problems are reported before export", () => {
  const messages = (settings, payload = { "eResponse.13": "Medic 1" }) => illinoisProblems(payload, settings).map((issue) => issue.element);
  assert.deepEqual(messages({ ...CRESCENT, agencyStateId: "1234", agencyNumber: "1234" }), ["dAgency.01"]);
  assert.deepEqual(messages({ ...CRESCENT, agencyNumber: "6774" }), ["dAgency.02"]);
  assert.deepEqual(messages({ ...CRESCENT, emsSystemCode: "" }), ["eCustomResults.01"]);
  assert.deepEqual(messages({ ...CRESCENT, emsSystemCode: "6773" }), ["eCustomResults.01"]);
  assert.deepEqual(messages({ ...CRESCENT, units: [] }), ["eResponse.13"]);
  assert.deepEqual(messages(CRESCENT, { "eResponse.13": "NT" }), []);
  assert.deepEqual(messages({ ...CRESCENT, agencyState: "IN", units: [] }), []);
});

test("Stage 5 groups export in XSD order: devices, labs (nested), other agencies, protocols, outcome, crew safety, attachments", async () => {
  const picture = "data:image/png;base64,iVBORw0KGgo=";
  // Mandatory elements cannot be Not Recorded, so take real values for them from a test case.
  const full = payloadFrom(readFileSync(new URL(`../../docs/ems/nemsis-pretesting/xml/full/${CASES[0]}`, import.meta.url), "utf8")).payload;
  const mandatory = {};
  for (const key of ["eResponse.05", "eResponse.07", "eResponse.13", "eResponse.14", "eResponse.23", "eDispatch.01", "eTimes.03", "eTimes.13", "eDisposition.27"]) {
    mandatory[key] = full[key];
  }
  const payload = {
    ...mandatory,
    "eScene.ResponderGroup": [
      { id: "a1", "eScene.02": "Kankakee Sheriff", "eScene.03": "IL-LE-1", "eScene.04": "2704009", "eScene.24": "9923001", "eScene.25": "2725005" },
      { id: "a2", "eScene.02": "Hazmat Team", "eScene.04": "2704007", "eScene.25": "2725005" },
    ],
    "eDevice.DeviceGroup": [{ id: "d1", "eDevice.01": "SN-1234", "eDevice.03": ["4103001", "4103005"], "eDevice.04": "png", "eDevice.05": picture, "eDevice.06": "4106007" }],
    "eLabs.LabGroup": [
      {
        id: "l1",
        "eLabs.01": "2026-12-10T09:00:00",
        "eLabs.02": "9923001",
        "eLabs.LabResultGroup": [{ id: "r1", "eLabs.03": "3403001", "eLabs.04": "5.1" }],
        "eLabs.LabImageGroup": [{ id: "i1", "eLabs.05": "3405011", "eLabs.WaveformGraphicGroup": [{ id: "w1", "eLabs.07": "png", "eLabs.08": picture }] }],
      },
    ],
    "eProtocols.ProtocolGroup": [
      { id: "p1", "eProtocols.01": "9914001", "eProtocols.02": "3602003" },
      { id: "p2", "eProtocols.01": "9914003", "eProtocols.02": "3602003" },
    ],
    "eOther.EMSCrewMemberGroup": [{ id: "c1", "eOther.04": "1001", "eOther.03": ["4503001", "4503003"], "eOther.05": "9923001" }],
    "eOther.FileGroup": [{ id: "f1", "eOther.09": "4509013", "eOther.10": "png", "eOther.11": picture, "eOther.22": "face-sheet.png" }],
    "eOutcome.EmergencyDepartmentProceduresGroup": [{ id: "e1", "eOutcome.09": "0BH17EZ", "eOutcome.19": "2026-12-10T10:00:00" }],
    "eOutcome.10": ["J18.9", "J96.00"],
    "ePatient.19": ["a@example.com", "b@example.com"],
    "eExam.AssessmentGroup": [
      {
        id: "x1",
        "eExam.03": "2026-12-10T09:05:00",
        "eExam.04": ["3504021"],
        "eExam.LungGroup": [{ id: "l1", "eExam.22": "3522005", "eExam.23": ["3523005"] }],
        "eExam.ExtremityGroup": [
          { id: "e1", "eExam.15": "3515097", "eExam.16": ["3516049"] },
          { id: "e2", "eExam.15": "3515105", "eExam.16": ["3516049"] },
        ],
      },
      { id: "x2", "eExam.03": "2026-12-10T09:40:00", "eExam.19": ["3519007"] },
    ],
  };
  const xml = buildNemsisXml({ id: "r1", tenantId: "t1", reportNumber: "26-0001" }, payload, { agencyStateId: "1234", agencyNumber: "1234", agencyState: "IL" });
  assert.equal((xml.match(/<eScene\.ResponderGroup>/g) ?? []).length, 2);
  assert.equal((xml.match(/<eProtocols\.ProtocolGroup>/g) ?? []).length, 2);
  assert.match(xml, /<eDevice\.DeviceGroup>\s*<eDevice\.01>SN-1234<\/eDevice\.01>/);
  assert.match(xml, /<eDevice\.05>iVBORw0KGgo=<\/eDevice\.05>/, "a file is written as base64 only, without the data: prefix");
  assert.match(xml, /<eLabs\.LabGroup>[\s\S]*<eLabs\.LabResultGroup>[\s\S]*<eLabs\.LabImageGroup>[\s\S]*<eLabs\.WaveformGraphicGroup>[\s\S]*<eLabs\.08>iVBORw0KGgo=<\/eLabs\.08>/);
  assert.equal((xml.match(/<eExam\.AssessmentGroup>/g) ?? []).length, 2, "two assessments export as two eExam groups");
  assert.equal((xml.match(/<eExam\.ExtremityGroup>/g) ?? []).length, 2);
  assert.match(xml, /<eExam\.LungGroup>\s*<eExam\.22>3522005<\/eExam\.22>\s*<eExam\.23>3523005<\/eExam\.23>/);
  assert.match(xml, /<eOutcome\.10>J18\.9<\/eOutcome\.10>\s*<eOutcome\.10>J96\.00<\/eOutcome\.10>/);
  assert.match(xml, /<ePatient\.19>a@example\.com<\/ePatient\.19>\s*<ePatient\.19>b@example\.com<\/ePatient\.19>/);
  assert.match(xml, /<eOutcome\.01 xsi:nil="true" NV="7701003"\/>/, "hospital results left blank are sent as Not Recorded");
  const result = await validateNemsisXml(xml, { illinois: false });
  const xsd = result.issues.filter((issue) => issue.source === "xsd");
  assert.deepEqual(xsd, [], JSON.stringify(xsd.slice(0, 5)));
});

test("home medications None Reported exports as eHistory.12 PN", () => {
  const xml = buildNemsisXml(
    { id: "r-home", tenantId: "t1", reportNumber: "26-0002" },
    { "eHistory.CurrentMedsGroup": [{ id: "m1", "eHistory.12": "8801015", "custom.medicationName": "None Reported" }] },
    { agencyStateId: "6773", agencyNumber: "6773", agencyState: "IL" },
  );
  assert.match(xml, /<eHistory\.12 xsi:nil="true" PN="8801015"\/>/);
  assert.doesNotMatch(xml, /custom\.medicationName/);
});

test("applyDestinationCodes fills a blank eDisposition.02 from the Settings hospital list", async () => {
  const { applyDestinationCodes } = await import("./emsNemsisXml.mjs");
  const filled = applyDestinationCodes(
    { "eDisposition.01": "Riverside Medical Center", "eDisposition.21": "4221003" },
    [{ label: "Riverside Medical Center", code: "0480" }],
  );
  assert.equal(filled["eDisposition.02"], "0480");
  const xml = buildNemsisXml(
    { id: "r-dest", tenantId: "t1", reportNumber: "26-0003" },
    { "eDisposition.01": "Riverside Medical Center", "eDisposition.21": "4221003" },
    { agencyStateId: "6773", agencyNumber: "6773", agencyState: "IL", destinations: [{ label: "Riverside Medical Center", code: "0480" }] },
  );
  assert.match(xml, /<eDisposition\.02>0480<\/eDisposition\.02>/);
});

function crescentChart() {
  const source = readFileSync(new URL(`../../docs/ems/nemsis-pretesting/xml/full/${CASES[0]}`, import.meta.url), "utf8");
  const { payload } = payloadFrom(source);
  delete payload["eCustomResults.ResultsGroup"];
  Object.assign(payload, { "eResponse.01": "9999", "eResponse.13": "Medic 1", "eDispatch.02": "2302001", "ePatient.13": "9906001" });
  for (const row of payload["eProcedures.ProcedureGroup"] ?? []) if (!/^([1-9]|10)$/.test(row["eProcedures.05"] ?? "")) row["eProcedures.05"] = "1";
  return payload;
}

test("Symptom Not Present on eSituation.10 is not written as a nil pertinent negative", async () => {
  const payload = crescentChart();
  payload["eSituation.10"] = ["8801031"];
  const xml = buildNemsisXml({ id: "s10", tenantId: "t", reportNumber: "26-0004" }, payload, CRESCENT);
  assert.match(xml, /<eSituation\.10 xsi:nil="true" NV="7701001"\/>/);
  assert.doesNotMatch(xml, /eSituation\.10[^>]*PN=/);
  const result = await validateNemsisXml(xml, { illinois: true });
  const hit = result.issues.filter((issue) => issue.level === "error" && /Other Associated Symptoms has a Pertinent Negative/.test(issue.message));
  assert.deepEqual(hit, []);
});

test("assessed-absent symptoms export as eSituation.10 with PN and the ICD-10 code", async () => {
  const payload = crescentChart();
  payload["eSituation.10"] = ["R50.9"];
  payload["custom.symptomsNotPresent"] = ["R07.9"];
  const xml = buildNemsisXml({ id: "s10b", tenantId: "t", reportNumber: "26-0005" }, payload, CRESCENT);
  assert.match(xml, /<eSituation\.10>R50\.9<\/eSituation\.10>/);
  assert.match(xml, /<eSituation\.10 PN="8801031">R07\.9<\/eSituation\.10>/);
  assert.doesNotMatch(xml, /custom\.symptomsNotPresent/);
  const result = await validateNemsisXml(xml, { illinois: true });
  const errors = result.issues.filter((issue) => issue.level === "error");
  assert.deepEqual(errors, [], JSON.stringify(errors.slice(0, 5)));
});

test("home medications Unable to Obtain exports eHistory.12 Unable to Complete", async () => {
  const payload = crescentChart();
  delete payload["eHistory.CurrentMedsGroup"];
  payload["custom.unableToObtain"] = ["homeMeds"];
  const xml = buildNemsisXml({ id: "meds-uto", tenantId: "t", reportNumber: "26-0006" }, payload, CRESCENT);
  assert.match(xml, /<eHistory\.12 xsi:nil="true" PN="8801023"\/>/);
  const result = await validateNemsisXml(xml, { illinois: true });
  const hit = result.issues.filter((issue) => issue.level === "error" && /Current Medications/.test(issue.message));
  assert.deepEqual(hit, []);
});

test("the EMS file writes Fire Ultimate HQ, Fire Ultimate, and the package version", () => {
  const xml = buildNemsisXml({ id: "r1", tenantId: "t1", reportNumber: "26-0001" }, {}, {});
  assert.match(xml, /<eRecord\.02>Fire Ultimate HQ<\/eRecord\.02>/);
  assert.match(xml, /<eRecord\.03>Fire Ultimate<\/eRecord\.03>/);
  assert.match(xml, /<eRecord\.04>2\.1\.2<\/eRecord\.04>/);
});

test("a lone medication pertinent negative is not written as nil on eMedications.03", () => {
  const xml = buildNemsisXml(
    { id: "med-pn", tenantId: "t1", reportNumber: "26-0007" },
    { "eMedications.MedicationGroup": [{ id: "g1", "eMedications.03": "8801019" }] },
    {},
  );
  assert.doesNotMatch(xml, /eMedications\.03[^>]*PN=/);
  assert.match(xml, /<eMedications\.03 xsi:nil="true" NV="7701003"\/>/);
});

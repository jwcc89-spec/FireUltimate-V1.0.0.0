import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  extractPlainTextFromDecodedMime,
  getDispatchPlainTextFromRawBody,
  tryDecodeRawBody,
} from "./extractDispatchPlainText.ts";
import { parseKancommDispatch } from "./kancommParse.ts";
import { getDispatchPlainTextFromRawBody as serverPlainText } from "../../server/cadDispatchRuleEngine.mjs";

const GMAIL_STYLE_MIME = `MIME-Version: 1.0
From: Test <test@gmail.com>
To: cifpdil@cad.fireultimate.app
Content-Type: multipart/alternative; boundary="000000000000ab"

--000000000000ab
Content-Type: text/plain; charset="UTF-8"
Content-Transfer-Encoding: quoted-printable

ICOMM CAD =E2=80=94 NEW INCIDENT
CFS: 25-004567
CALL: 2025-00098765

--000000000000ab
Content-Type: text/html; charset="UTF-8"
Content-Transfer-Encoding: quoted-printable

<div>CFS: 25-004567</div>

--000000000000ab--
`;

describe("extractPlainTextFromDecodedMime", () => {
  test("extracts first text/plain with quoted-printable (Gmail-style multipart)", () => {
    const plain = extractPlainTextFromDecodedMime(GMAIL_STYLE_MIME);
    assert.ok(plain);
    assert.match(plain, /ICOMM CAD/);
    assert.match(plain, /— NEW INCIDENT/);
    assert.match(plain, /CFS: 25-004567/);
    assert.doesNotMatch(plain, /ARC-Seal/);
  });
});

const KANKAKEE_HTML_MIME = `Received: from CO1PR09CU001.outbound.protection.outlook.com
ARC-Seal: i=2; a=rsa-sha256; s=cf2024-1; d=cloudflare-email.net; cv=pass;
	b=VTCRspkJb0vw7P4PK4YMGWnqmyHFqwmaLeXxsulEXisaKwENUznb
From: sheriffmsg@kankakeecountyil.gov
To: kankakee@cad.fireultimate.app
Date: 7 Dec 2026 04:13:00 -0600
Subject: Automatic R&R Notification: ALARM:FIRE
Content-Type: text/html; charset=us-ascii
Content-Transfer-Encoding: quoted-printable
MIME-Version: 1.0

<meta http-equiv=3D"Content-Type" content=3D"text/html; charset=3Dus-ascii"=
><style type=3D"text/css"> div { white-space: pre; font-family: 'Arial'; fo=
nt-size: 8px } table { white-space: pre; font-family: 'Arial'; font-size: 8=
px }</style><html><body><div><div>ALARM:FIRE 1991 E MAPLE ST, KankakeeEDISO=
N SCHOOL</div><div>12/7/2026 04:12:32[2026-00007418 KB211],</div></div></bo=
dy></html>
`;

describe("Kankakee single-part text/html email", () => {
  test("keeps only the dispatch lines", () => {
    const plain = extractPlainTextFromDecodedMime(KANKAKEE_HTML_MIME);
    assert.equal(
      plain,
      "ALARM:FIRE 1991 E MAPLE ST, KankakeeEDISON SCHOOL\n12/7/2026 04:12:32[2026-00007418 KB211],",
    );
  });

  test("server extractor gives the same text", () => {
    const b64 = Buffer.from(KANKAKEE_HTML_MIME, "utf8").toString("base64");
    assert.equal(serverPlainText(b64), getDispatchPlainTextFromRawBody(b64));
  });

  test("extracted text parses as KANCOMM", () => {
    const b64 = Buffer.from(KANKAKEE_HTML_MIME, "utf8").toString("base64");
    const parsed = parseKancommDispatch(getDispatchPlainTextFromRawBody(b64) ?? "");
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.incidentNumber, "26-00007418");
    assert.equal(parsed.address, "1991 E MAPLE ST, Kankakee");
    assert.equal(parsed.occupancy, "EDISON SCHOOL");
  });

  test("text/plain still wins over text/html in multipart mail", () => {
    const plain = extractPlainTextFromDecodedMime(GMAIL_STYLE_MIME);
    assert.match(plain ?? "", /CALL: 2025-00098765/);
  });
});

describe("getDispatchPlainTextFromRawBody", () => {
  test("decodes base64-wrapped Gmail MIME end-to-end", () => {
    const b64 = Buffer.from(GMAIL_STYLE_MIME, "utf8").toString("base64");
    assert.ok(tryDecodeRawBody(b64));
    const plain = getDispatchPlainTextFromRawBody(b64);
    assert.ok(plain);
    assert.match(plain, /CFS: 25-004567/);
    assert.doesNotMatch(plain, /Content-Transfer-Encoding/);
  });
});

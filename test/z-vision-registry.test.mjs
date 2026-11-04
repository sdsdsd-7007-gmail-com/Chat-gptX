import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../docs/", import.meta.url);

function parseCsv(input) {
  const source = input.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];

    if (inQuotes) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (afterQuote) {
      if (character === ",") {
        row.push(field);
        field = "";
        afterQuote = false;
      } else if (character === "\r" || character === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        afterQuote = false;
        if (character === "\r" && source[index + 1] === "\n") index += 1;
      } else {
        throw new Error(`invalid character after closing CSV quote at offset ${index}`);
      }
      continue;
    }

    if (character === '"') {
      if (field.length !== 0) {
        throw new Error(`unexpected CSV quote inside an unquoted field at offset ${index}`);
      }
      inQuotes = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\r" || character === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (character === "\r" && source[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (inQuotes) throw new Error("unterminated quoted CSV field");
  if (afterQuote || field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function validateCsvRows(rows, name) {
  assert.ok(rows.length > 1, name + " must contain data rows");
  const header = rows[0];
  assert.equal(new Set(header).size, header.length, name + " headers must be unique");
  for (let index = 1; index < rows.length; index += 1) {
    assert.equal(rows[index].length, header.length, name + " row " + (index + 1) + " has inconsistent width");
    assert.ok(
      rows[index].every((cell) => cell.trim().length > 0),
      name + " row " + (index + 1) + " has an empty field",
    );
  }
  return { header, rows: rows.slice(1) };
}

async function loadCsv(name) {
  const raw = await readFile(new URL(name, root), "utf8");
  return validateCsvRows(parseCsv(raw), name);
}

function columnIndex(header, key) {
  const index = header.indexOf(key);
  assert.notEqual(index, -1, "missing required column: " + key);
  return index;
}

test("CSV parser handles quoted commas, escaped quotes and embedded newlines", () => {
  assert.deepEqual(
    parseCsv('name,note\r\nRisk,"risk, resilience"\r\nQuote,"said ""yes"""\r\nMulti,"line one\nline two"'),
    [
      ["name", "note"],
      ["Risk", "risk, resilience"],
      ["Quote", 'said "yes"'],
      ["Multi", "line one\nline two"],
    ],
  );
});

test("quoted empty CSV fields remain empty and fail required-field validation", () => {
  const rows = parseCsv('id,value\n1,""');
  assert.equal(rows[1][1], "");
  assert.throws(() => validateCsvRows(rows, "fixture.csv"), /has an empty field/);
});

test("CSV parser rejects malformed quoting", () => {
  assert.throws(() => parseCsv('id,value\n1,"unterminated'), /unterminated quoted CSV field/);
  assert.throws(() => parseCsv("id,value\n1,un"escaped"), /unexpected CSV quote/);
});

test("Z subproject registry has stable unique IDs and controlled states", async () => {
  const { header, rows } = await loadCsv("Z-VISION-SUBPROJECT-REGISTRY-v1.csv");
  const id = columnIndex(header, "project_id");
  const status = columnIndex(header, "status");
  const ids = rows.map((row) => row[id]);
  assert.equal(new Set(ids).size, ids.length, "project IDs must be unique");
  assert.deepEqual(ids, Array.from({ length: ids.length }, (_, i) => "ZP-" + String(i + 1).padStart(2, "0")));
  assert.ok(rows.every((row) => ["PROPOSED", "DOCUMENTED", "IMPLEMENTED", "TEST-PASS", "STAGING-VERIFIED", "ONLINE-VERIFIED", "HOLD"].includes(row[status])));
  assert.equal(rows.length, 20);
});

test("Z engine registry has unique IDs and bounded permission tiers", async () => {
  const { header, rows } = await loadCsv("Z-VISION-ENGINE-REGISTRY-v1.csv");
  const id = columnIndex(header, "engine_id");
  const permission = columnIndex(header, "permission_tier");
  const ids = rows.map((row) => row[id]);
  assert.equal(new Set(ids).size, ids.length, "engine IDs must be unique");
  assert.ok(rows.every((row) => ["A0", "A1-A2", "A2", "A2-A3", "A0-A3"].includes(row[permission])));
});

test("Z KPI dictionary has stable unique IDs and no blank definitions", async () => {
  const { header, rows } = await loadCsv("Z-VISION-KPI-DICTIONARY-v1.csv");
  const id = columnIndex(header, "kpi_id");
  const formula = columnIndex(header, "formula");
  const ids = rows.map((row) => row[id]);
  assert.equal(new Set(ids).size, ids.length, "KPI IDs must be unique");
  assert.ok(rows.every((row) => row[formula].trim().length > 10));
  assert.equal(rows.length, 16);
});

test("integration architecture preserves the six Z pillars and release boundary", async () => {
  const doc = await readFile(new URL("Z-VISION-QQQ-INTEGRATION-v1.md", root), "utf8");
  for (const pillar of ["Global Scanning", "Market X", "SDX", "Risk & Resilience", "Tech & Innovation", "The Impact"]) {
    assert.ok(doc.includes(pillar), "missing pillar: " + pillar);
  }
  assert.ok(doc.includes("**Production decision:** HOLD"));
  assert.match(doc, /Model output is a proposal/);
  assert.match(doc, /Missing evidence is UNKNOWN/);
});

test("Z architecture SVG exposes the Q-to-Z flow and six pillars", async () => {
  const svg = await readFile(new URL("Z-VISION-QQQ-ARCHITECTURE-v1.svg", root), "utf8");
  assert.match(svg, /<svg[^>]+viewBox="0 0 1600 1080"/);
  for (const label of ["PROJECT Q", "QZ / Q&amp;Z", "PROJECT Z", "GLOBAL SCANNING", "MARKET X", "SDX", "RISK &amp; RESILIENCE", "TECH &amp; INNOVATION", "THE IMPACT", "BOUNDED AUTOPILOT"]) {
    assert.ok(svg.includes(label), "architecture map is missing: " + label);
  }
});

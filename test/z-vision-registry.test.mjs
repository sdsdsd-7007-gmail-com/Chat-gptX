import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../docs/", import.meta.url);

async function loadCsv(name) {
  const raw = await readFile(new URL(name, root), "utf8");
  const rows = raw.trimEnd().split(/\r?\n/).map((line) => line.split(","));
  assert.ok(rows.length > 1, name + " must contain data rows");
  const header = rows[0];
  assert.equal(new Set(header).size, header.length, name + " headers must be unique");
  for (let i = 1; i < rows.length; i += 1) {
    assert.equal(rows[i].length, header.length, name + " row " + (i + 1) + " has inconsistent width");
    assert.ok(rows[i].every((cell) => cell.trim().length > 0), name + " row " + (i + 1) + " has an empty field");
  }
  return { header, rows: rows.slice(1) };
}

function columnIndex(header, key) {
  const index = header.indexOf(key);
  assert.notEqual(index, -1, "missing required column: " + key);
  return index;
}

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

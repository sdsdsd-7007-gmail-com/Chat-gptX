import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const registryPath = new URL('../docs/SIN-Q-QQQ-Z-QZ-INTEGRATION-REGISTRY-v1.csv', import.meta.url);
const lines = readFileSync(registryPath, 'utf8').trim().split(/\r?\n/);
const header = lines[0].split(',');
const rows = lines.slice(1).map((line) => line.split(','));

test('SIN registry has exactly 24 unique engine records', () => {
  assert.equal(rows.length, 24);
  const ids = rows.map((row) => row[0]);
  assert.equal(new Set(ids).size, 24);
  assert.deepEqual(ids, Array.from({ length: 24 }, (_, i) => 'SIN-E' + String(i + 1).padStart(2, '0')));
});

test('SIN registry has a stable complete column contract', () => {
  assert.equal(header.length, 14);
  for (const row of rows) assert.equal(row.length, header.length);
});

test('every engine maps to an existing QQQ strategic pathway and engine domain', () => {
  const pathways = new Set(['P1', 'P2', 'P3', 'P4', 'P5']);
  const domains = new Set(Array.from({ length: 12 }, (_, i) => 'E' + String(i + 1).padStart(2, '0')));
  for (const row of rows) {
    assert.ok(pathways.has(row[3].trim()), row[0] + ' has an unknown QQQ pathway');
    assert.ok(domains.has(row[4]), row[0] + ' has an unknown QQQ engine domain');
  }
});

test('new SIN engines remain proposal-only and do not claim runtime or authority', () => {
  for (const row of rows) {
    assert.equal(row[10], 'L0-L1');
    assert.equal(row[11], 'DESIGNED_PROPOSED');
  }
});

test('registry includes all five system boundaries', () => {
  const systems = new Set(rows.map((row) => row[2]));
  assert.deepEqual([...systems], ['SIN']);
  const text = readFileSync(new URL('../docs/SIN-Q-QQQ-Z-QZ-UNIFIED-INTEGRATION-ARCHITECTURE-v1.md', import.meta.url), 'utf8');
  for (const system of ['Project Q', 'Project Z', 'QZ / Q&Z', 'QQQ', 'SIN']) {
    assert.ok(text.includes(system), 'missing system boundary: ' + system);
  }
});

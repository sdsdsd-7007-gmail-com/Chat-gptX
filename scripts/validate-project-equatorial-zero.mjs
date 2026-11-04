import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = 'docs/project-equatorial-zero/';
const unitsText = readFileSync(root + 'UNIT-REGISTRY.csv', 'utf8').trim();
const unitRows = unitsText.split(/\r?\n/);
const unitHeader = unitRows.shift().split(',');
const idIndex = unitHeader.indexOf('unit_id');
const nameIndex = unitHeader.indexOf('unit_name');
assert.ok(idIndex >= 0 && nameIndex >= 0, 'Unit registry required columns are missing');
const unitIds = unitRows.map(row => row.split(',')[idIndex]);
assert.equal(unitRows.length, 15, 'Exactly 15 baseline strategic units must be preserved');
assert.equal(new Set(unitIds).size, 15, 'Unit IDs must be unique');
assert.ok(unitRows.every(row => row.split(',')[nameIndex]), 'Every unit must have a name');

const ledgerText = readFileSync(root + 'EVIDENCE-LEDGER.csv', 'utf8').trim();
const ledgerHeader = ledgerText.split(/\r?\n/)[0].split(',');
for (const required of ['evidence_id','project_id','version','claim_or_change','source_id','verification_status','confidence','approval_status','integrity_hash']) {
  assert.ok(ledgerHeader.includes(required), `Evidence ledger missing column: ${required}`);
}

const manifest = readFileSync(root + 'VERSION-MANIFEST.yaml', 'utf8');
for (const required of ['id: PEZ-001','parent: QQQ','version: 1.0.0','release_status: HOLD','production_authorized: false']) {
  assert.ok(manifest.includes(required), `Version manifest missing required control: ${required}`);
}

const coordinateContract = readFileSync(root + 'COORDINATE-TIME-DATA-CONTRACT.md', 'utf8');
for (const required of ['latitude','longitude','crs_id','time_scale','zone_id','IANA Time Zone Database','International Date Line']) {
  assert.ok(coordinateContract.includes(required), `Coordinate/time contract missing: ${required}`);
}

console.log('PROJECT EQUATORIAL ZERO foundation validation: PASS');
console.log('15 baseline units: PASS');
console.log('Evidence ledger contract: PASS');
console.log('Version and release HOLD controls: PASS');
console.log('Coordinate/time contract: PASS');

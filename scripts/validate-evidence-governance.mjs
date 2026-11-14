import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const schema = JSON.parse(readFileSync('schemas/evidence-record.v1.schema.json', 'utf8'));
assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
assert.equal(schema.type, 'object');
assert.equal(schema.additionalProperties, false);
for (const field of ['evidence_id','record_version','workstream','component','claim','status','evidence_type','source','created_at_utc','owner','reviewer','deviations','residual_risks','limitations','next_action']) {
  assert.ok(schema.required.includes(field), 'missing required field: ' + field);
  assert.ok(schema.properties[field], 'missing property definition: ' + field);
}
assert.deepEqual(schema.properties.record_version, { const: '1.0' });
assert.ok(['identity','independent'].every(field => schema.properties.reviewer.required.includes(field)), 'reviewer identity and independence must be required');

const testedRule = schema.allOf.find(rule => rule.if?.properties?.status?.const === 'TESTED');
assert.ok(testedRule?.then?.required?.includes('commit_sha') && testedRule.then.required.includes('test'), 'TESTED records must require exact commit and test metadata');
const testedFields = ['test_id','environment','command','expected','actual','outcome','started_at_utc','completed_at_utc'];
assert.ok(testedFields.every(field => testedRule.then.properties?.test?.required?.includes(field)), 'TESTED records must require every execution detail');

const approvedRule = schema.allOf.find(rule => rule.if?.properties?.status?.const === 'APPROVED');
assert.ok(approvedRule?.then?.required?.includes('approval'), 'APPROVED records must require approval metadata');
const approvalFields = ['approver_identity','authority_basis','decision','approved_commit_sha','approved_scope','approved_at_utc','reference'];
assert.ok(approvalFields.every(field => approvedRule.then.properties?.approval?.required?.includes(field)), 'APPROVED records must require every approval detail');
assert.equal(approvedRule.then.properties?.approval?.properties?.decision?.const, 'APPROVED', 'APPROVED records must carry an APPROVED decision');

assert.ok(schema.properties.status.enum.includes('NOT_RUN'));
assert.ok(schema.properties.status.enum.includes('OPERATIONALLY_ACCEPTED'));
assert.ok(schema.properties.commit_sha.pattern.includes('{40}'));
assert.ok(schema.properties.source.properties.sha256.pattern.includes('{64}'));

const csv = readFileSync('docs/templates/evidence-register.csv', 'utf8').trimEnd().split(/\r?\n/);
assert.equal(csv.length, 1, 'starter register must contain only its header');
const header = csv[0].split(',');
assert.equal(new Set(header).size, header.length, 'duplicate CSV header');
for (const field of ['evidence_id','record_version','claim','status','commit_sha','source_reference','test_outcome','owner','created_at_utc','reviewer_identity','reviewer_independent','approval_decision','limitations','next_action']) {
  assert.ok(header.includes(field), 'missing CSV column: ' + field);
}
console.log('PASS: evidence schema contract and CSV template structure');

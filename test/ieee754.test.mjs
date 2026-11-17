import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyNumber, divideIEEE754, inspectBinary64 } from '../src/numerics/ieee754.mjs';

test('classifies positive and negative zero distinctly', () => {
  assert.deepEqual(classifyNumber(0), { kind: 'zero', sign: 'positive' });
  assert.deepEqual(classifyNumber(-0), { kind: 'zero', sign: 'negative' });
});

test('classifies normal, subnormal, infinity and NaN', () => {
  assert.equal(classifyNumber(1).kind, 'normal');
  assert.equal(classifyNumber(Number.MIN_VALUE).kind, 'subnormal');
  assert.equal(classifyNumber(Infinity).kind, 'infinity');
  assert.deepEqual(classifyNumber(NaN), { kind: 'nan', sign: null });
});

test('inspects the binary64 encoding of 1.0', () => {
  assert.deepEqual(inspectBinary64(1), {
    format: 'binary64',
    signBit: 0,
    exponentBits: 1023,
    exponentHex: '0x3ff',
    fractionHex: '0x0000000000000',
    kind: 'normal',
    hex: '0x3ff0000000000000'
  });
});

test('inspects nonzero high and low fraction fields and the minimum subnormal', () => {
  assert.deepEqual(inspectBinary64(1.5), {
    format: 'binary64', signBit: 0, exponentBits: 1023,
    exponentHex: '0x3ff', fractionHex: '0x8000000000000',
    kind: 'normal', hex: '0x3ff8000000000000'
  });
  assert.deepEqual(inspectBinary64(1 + 2 ** -52), {
    format: 'binary64', signBit: 0, exponentBits: 1023,
    exponentHex: '0x3ff', fractionHex: '0x0000000000001',
    kind: 'normal', hex: '0x3ff0000000000001'
  });
  assert.deepEqual(inspectBinary64(Number.MIN_VALUE), {
    format: 'binary64', signBit: 0, exponentBits: 0,
    exponentHex: '0x000', fractionHex: '0x0000000000001',
    kind: 'subnormal', hex: '0x0000000000000001'
  });
});

test('inspects negative zero without losing its sign bit', () => {
  const encoded = inspectBinary64(-0);
  assert.equal(encoded.signBit, 1);
  assert.equal(encoded.kind, 'zero');
  assert.equal(encoded.hex, '0x8000000000000000');
});

test('finite nonzero divided by positive zero is mathematically undefined and IEEE infinity', () => {
  const result = divideIEEE754(6, 0);
  assert.equal(result.value, Infinity);
  assert.equal(result.mathematicalStatus, 'undefined');
  assert.equal(result.ieee754.divideByZero, true);
});

test('finite nonzero divided by negative zero produces negative infinity', () => {
  const result = divideIEEE754(6, -0);
  assert.equal(result.value, -Infinity);
  assert.equal(result.ieee754.divideByZero, true);
});

test('zero divided by zero is NaN and invalid', () => {
  const result = divideIEEE754(0, 0);
  assert.ok(Number.isNaN(result.value));
  assert.equal(result.ieee754.invalid, true);
  assert.equal(result.ieee754.divideByZero, false);
  assert.equal(result.mathematicalStatus, 'undefined');
});

test('negative zero divided by positive finite preserves negative zero', () => {
  const result = divideIEEE754(-0, 6);
  assert.ok(Object.is(result.value, -0));
  assert.equal(result.valueKind, 'zero');
});

test('finite division remains defined', () => {
  const result = divideIEEE754(6, 2);
  assert.equal(result.value, 3);
  assert.equal(result.mathematicalStatus, 'defined');
  assert.equal(result.ieee754.invalid, false);
  assert.equal(result.ieee754.divideByZero, false);
});

test('infinity divided by infinity is invalid', () => {
  const result = divideIEEE754(Infinity, Infinity);
  assert.ok(Number.isNaN(result.value));
  assert.equal(result.ieee754.invalid, true);
  assert.equal(result.mathematicalStatus, 'not-applicable-non-finite-input');
});

test('finite overflow is detected', () => {
  const result = divideIEEE754(Number.MAX_VALUE, Number.MIN_VALUE);
  assert.equal(result.value, Infinity);
  assert.equal(result.ieee754.overflow, true);
});

test('rejects non-number inputs instead of coercing them', () => {
  assert.throws(() => classifyNumber('6'), TypeError);
  assert.throws(() => inspectBinary64(null), TypeError);
  assert.throws(() => divideIEEE754('6', 0), TypeError);
});

test('quiet NaN propagation is not mislabeled as a new invalid operation', () => {
  const result = divideIEEE754(NaN, Infinity);
  assert.ok(Number.isNaN(result.value));
  assert.equal(result.ieee754.invalid, false);
  assert.equal(result.mathematicalStatus, 'not-applicable-non-finite-input');
});

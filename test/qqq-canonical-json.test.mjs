import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalizeJson, assertJsonCompatible } from '../src/qqq-canonical-json.mjs';

test('JCS number serialization follows ECMAScript shortest round-trip form', () => {
  assert.equal(
    canonicalizeJson([333333333.33333329, 1e30, 4.50, 2e-3, 1e-27]),
    '[333333333.3333333,1e+30,4.5,0.002,1e-27]'
  );
});

test('JCS object properties sort by UTF-16 code units', () => {
  const value = { '😀': 'emoji', '\\uE000': 'private-use', '€': 'euro', '1': 'one', 'ö': 'o-diaeresis' };
  assert.equal(canonicalizeJson(value), '{"1":"one","ö":"o-diaeresis","€":"euro","😀":"emoji","\\uE000":"private-use"}');
});

test('JCS strings use JSON escaping without escaping slash or non-ASCII text', () => {
  assert.equal(canonicalizeJson('line\nquote"'), '"line\\nquote\\""');
});

test('JCS input validation rejects undefined, non-finite numbers and lone surrogates', () => {
  assert.throws(() => canonicalizeJson({ value: undefined }), /JSON-compatible/);
  assert.throws(() => canonicalizeJson([Number.NaN]), /non-finite/);
  assert.throws(() => canonicalizeJson('\uD800'), /lone surrogate/);
});

test('JCS input validation rejects accessors, sparse arrays and cycles', () => {
  const accessor = {};
  Object.defineProperty(accessor, 'value', { enumerable: true, get() { throw new Error('must not execute'); } });
  assert.throws(() => assertJsonCompatible(accessor), /accessors/);
  const sparse = new Array(1);
  assert.throws(() => canonicalizeJson(sparse), /sparse arrays/);
  const cyclic = {}; cyclic.self = cyclic;
  assert.throws(() => canonicalizeJson(cyclic), /cyclic/);
});

test('JCS rejects lone-surrogate object property names', () => {
  const value = { [String.fromCharCode(0xD800)]: 1 };
  assert.throws(() => canonicalizeJson(value), /lone surrogate/);
});

test('JCS rejects non-index array properties that JSON serialization would omit', () => {
  const value = [];
  Object.defineProperty(value, '4294967295', { value: 'hidden', enumerable: true, configurable: true });
  assert.throws(() => canonicalizeJson(value), /array has non-JSON properties/);
});

test('JCS rejects oversized arrays before iterating their contents', () => {
  const value = [];
  value.length = 1_000_001;
  assert.throws(() => canonicalizeJson(value), /array exceeds canonicalization limit/);
});

test('JCS serializes validated data-descriptor snapshots without invoking proxy get traps', () => {
  const target = { value: 1 };
  const proxy = new Proxy(target, {
    get(object, key, receiver) {
      if (key === 'value') return 999;
      return Reflect.get(object, key, receiver);
    }
  });
  assert.equal(canonicalizeJson(proxy), '{"value":1}');
});

test('JCS rejects Array subclasses as non-JSON array objects', () => {
  class ReorderedArray extends Array {
    map(callback, thisArg) { return super.map(callback, thisArg).reverse(); }
  }
  const value = new ReorderedArray(1, 2);
  assert.throws(() => canonicalizeJson(value), /standard JSON arrays/);
});

test('JCS rejects Array subclasses as non-JSON array objects', () => {
  class ReorderedArray extends Array {
    map(callback, thisArg) { return super.map(callback, thisArg).reverse(); }
  }
  const value = new ReorderedArray(1, 2);
  assert.throws(() => canonicalizeJson(value), /standard JSON arrays/);
});

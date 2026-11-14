// RFC 8785 JSON Canonicalization Scheme for JSON-compatible JavaScript values.
// Inputs outside the JSON data model are rejected before serialization.
export function assertJsonCompatible(value, seen = new Set()) {
  if (typeof value === 'string') {
    for (let i = 0; i < value.length; i += 1) {
      const code = value.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF) {
        const next = value.charCodeAt(i + 1);
        if (!(next >= 0xDC00 && next <= 0xDFFF)) throw new TypeError('lone surrogate is not valid JCS input');
        i += 1;
      } else if (code >= 0xDC00 && code <= 0xDFFF) {
        throw new TypeError('lone surrogate is not valid JCS input');
      }
    }
    return;
  }
  if (value === null || typeof value === 'boolean') return;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('non-finite number is not valid JCS input');
    return;
  }
  if (typeof value !== 'object' || value === undefined) throw new TypeError('value is not JSON-compatible');
  if (seen.has(value)) throw new TypeError('cyclic value is not valid JCS input');
  seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > 1_000_000) throw new TypeError('array exceeds canonicalization limit');
    const keys = Reflect.ownKeys(value);
    const isArrayIndex = (key) => {
      if (key === 'length') return true;
      if (typeof key !== 'string' || !/^(0|[1-9][0-9]*)$/.test(key)) return false;
      const index = Number(key);
      return Number.isSafeInteger(index) && index >= 0 && index < 0xFFFFFFFF && String(index) === key;
    };
    if (keys.some((key) => !isArrayIndex(key))) {
      throw new TypeError('array has non-JSON properties');
    }
    for (let i = 0; i < value.length; i += 1) {
      if (!Object.prototype.hasOwnProperty.call(value, i)) throw new TypeError('sparse arrays are not valid JCS input');
      const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || !('value' in descriptor)) throw new TypeError('accessors are not valid JCS input');
      assertJsonCompatible(descriptor.value, seen);
    }
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError('only plain JSON objects are supported');
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== 'string') || keys.length !== Object.keys(value).length) {
      throw new TypeError('symbol or non-enumerable properties are not valid JCS input');
    }
    for (const key of keys) {
      assertJsonCompatible(key, seen);
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !('value' in descriptor)) throw new TypeError('accessors are not valid JCS input');
      assertJsonCompatible(descriptor.value, seen);
    }
  }
  seen.delete(value);
}

function serializeCanonical(value, active = new Set()) {
  if (typeof value === 'string') {
    assertJsonCompatible(value);
    return JSON.stringify(value);
  }
  if (value === null || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('non-finite number is not valid JCS input');
    return JSON.stringify(value);
  }
  if (typeof value !== 'object' || value === undefined) throw new TypeError('value is not JSON-compatible');
  if (active.has(value)) throw new TypeError('cyclic value is not valid JCS input');
  active.add(value);
  try {
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype) {
        throw new TypeError('only standard JSON arrays are supported');
      }
      const keys = Reflect.ownKeys(value);
      const lengthDescriptor = Object.getOwnPropertyDescriptor(value, 'length');
      if (!lengthDescriptor || !('value' in lengthDescriptor) ||
          !Number.isSafeInteger(lengthDescriptor.value) || lengthDescriptor.value < 0) {
        throw new TypeError('array length is invalid');
      }
      const length = lengthDescriptor.value;
      if (length > 1_000_000) throw new TypeError('array exceeds canonicalization limit');
      const isArrayIndex = (key) => {
        if (key === 'length') return true;
        if (typeof key !== 'string' || !/^(0|[1-9][0-9]*)$/.test(key)) return false;
        const index = Number(key);
        return Number.isSafeInteger(index) && index >= 0 && index < 0xFFFFFFFF && String(index) === key;
      };
      if (keys.length !== length + 1 || keys.some((key) => !isArrayIndex(key))) {
        throw new TypeError('array has sparse or non-JSON properties');
      }
      const items = [];
      for (let i = 0; i < length; i += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
        if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) {
          throw new TypeError('sparse arrays and accessors are not valid JCS input');
        }
        items.push(serializeCanonical(descriptor.value, active));
      }
      return '[' + items.join(',') + ']';
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError('only plain JSON objects are supported');
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key !== 'string')) {
      throw new TypeError('symbol properties are not valid JCS input');
    }
    const entries = [];
    for (const key of keys) {
      assertJsonCompatible(key);
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !('value' in descriptor) || !descriptor.enumerable) {
        throw new TypeError('accessors and non-enumerable properties are not valid JCS input');
      }
      entries.push([key, serializeCanonical(descriptor.value, active)]);
    }
    entries.sort((left, right) => left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0);
    return '{' + entries.map(([key, encoded]) => JSON.stringify(key) + ':' + encoded).join(',') + '}';
  } finally {
    active.delete(value);
  }
}

export function canonicalizeJson(value) {
  return serializeCanonical(value);
}

/**
 * IEEE 754-aware helpers for JavaScript Number (binary64).
 *
 * Scope: classification and inspection of binary64 values plus division
 * semantics exposed by ECMAScript. This is not a software implementation of
 * every IEEE 754 format or rounding mode, and JavaScript does not expose the
 * complete IEEE exception-status flags.
 */

const MIN_NORMAL = 2 ** -1022;

function assertNumber(value, name) {
  if (typeof value !== 'number') {
    throw new TypeError(name + ' must be a JavaScript number');
  }
}

export function classifyNumber(value) {
  assertNumber(value, 'value');
  const sign = Object.is(value, -0) || value < 0 ? 'negative' : 'positive';

  if (Number.isNaN(value)) return { kind: 'nan', sign };
  if (value === Infinity || value === -Infinity) return { kind: 'infinity', sign };
  if (Object.is(value, 0) || Object.is(value, -0)) return { kind: 'zero', sign };
  if (Math.abs(value) < MIN_NORMAL) return { kind: 'subnormal', sign };
  return { kind: 'normal', sign };
}

/**
 * Inspect the exact sign/exponent/fraction fields of a Number's binary64
 * encoding. The returned fraction is a hexadecimal string to avoid precision
 * loss while exposing the 52-bit field.
 */
export function inspectBinary64(value) {
  assertNumber(value, 'value');
  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);
  view.setFloat64(0, value, false);
  const high = view.getUint32(0, false);
  const low = view.getUint32(4, false);
  const signBit = high >>> 31;
  const exponentBits = (high >>> 20) & 0x7ff;
  const fraction = (BigInt(high & 0xfffff) << 32n) | BigInt(low);

  let encodingKind = 'normal';
  if (exponentBits === 0x7ff) encodingKind = fraction === 0n ? 'infinity' : 'nan';
  else if (exponentBits === 0) encodingKind = fraction === 0n ? 'zero' : 'subnormal';

  return {
    format: 'binary64',
    signBit,
    exponentBits,
    exponentHex: '0x' + exponentBits.toString(16).padStart(3, '0'),
    fractionHex: '0x' + fraction.toString(16).padStart(13, '0'),
    kind: encodingKind,
    hex: '0x' + high.toString(16).padStart(8, '0') + low.toString(16).padStart(8, '0')
  };
}

/**
 * Return both the ECMAScript binary64 result and the mathematical-domain
 * assessment. Mathematical undefinedness is deliberately not represented
 * by NaN or infinity alone.
 */
export function divideIEEE754(numerator, denominator) {
  assertNumber(numerator, 'numerator');
  assertNumber(denominator, 'denominator');

  const numeratorFinite = Number.isFinite(numerator);
  const denominatorFinite = Number.isFinite(denominator);
  const denominatorIsZero = Object.is(denominator, 0) || Object.is(denominator, -0);
  const numeratorIsZero = Object.is(numerator, 0) || Object.is(numerator, -0);
  const finiteInputs = numeratorFinite && denominatorFinite;

  const value = numerator / denominator;
  const numeratorIsInfinite = numerator === Infinity || numerator === -Infinity;
  const denominatorIsInfinite = denominator === Infinity || denominator === -Infinity;
  const invalid = (numeratorIsZero && denominatorIsZero) ||
    (numeratorIsInfinite && denominatorIsInfinite);
  const divideByZero = finiteInputs && !numeratorIsZero && denominatorIsZero;
  const overflow = finiteInputs && denominator !== 0 && (value === Infinity || value === -Infinity);

  let mathematicalStatus = 'defined';
  if (denominatorIsZero && finiteInputs) mathematicalStatus = 'undefined';
  else if (!finiteInputs) mathematicalStatus = 'not-applicable-non-finite-input';

  return {
    value,
    valueKind: classifyNumber(value).kind,
    mathematicalStatus,
    ieee754: {
      format: 'binary64',
      invalid,
      divideByZero,
      overflow,
      roundingMode: 'ECMAScript Number arithmetic; implementation follows IEEE 754 binary64 semantics'
    },
    verification: {
      finiteInputs,
      denominatorIsZero,
      resultIsZero: Object.is(value, -0) || Object.is(value, 0),
      resultZeroSign: Object.is(value, -0) ? 'negative' : Object.is(value, 0) ? 'positive' : null,
      underflowAndInexactFlags: 'not-exposed-by-ECMAScript'
    }
  };
}

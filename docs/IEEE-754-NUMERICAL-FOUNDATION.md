# IEEE 754 Numerical Foundation — v1

## Purpose

Provide a small, testable numerical boundary for Project Q / QZ / QQQ. The
implementation distinguishes mathematical-domain validity from the result
returned by JavaScript floating-point arithmetic.

## Implemented scope

- JavaScript `Number` classification: normal, subnormal, positive/negative
  zero, positive/negative infinity, and NaN.
- Exact binary64 field inspection: sign, 11-bit exponent, 52-bit fraction,
  and 64-bit hexadecimal representation.
- Division result plus separate mathematical status and selected observable
  exceptional conditions: invalid operation, division by zero, and overflow.
- Strict number-type validation; inputs are not silently coerced.
- Automated Node.js tests using the repository's existing `node --test` CI.

## Critical semantic rule

For finite operands:

| Input | Mathematical status | JavaScript binary64 result |
|---|---|---|
| 6 / 0 | undefined | +Infinity |
| -6 / 0 | undefined | -Infinity |
| 0 / 0 | undefined | NaN |
| 6 / 2 | defined | 3 |

The computational result does not change the mathematical status. In
particular, infinity is not a real-number solution to division by zero, and
NaN is a computational value rather than a mathematical proof.

## Format boundary

This module inspects and computes using JavaScript's binary64 Number format.
It does not claim to implement binary16, binary32, binary128, decimal
floating-point, alternate rounding modes, or a complete IEEE 754 exception
environment. ECMAScript does not expose all IEEE status flags; underflow and
inexact are therefore explicitly marked as not exposed rather than guessed.

## Integration contract

Recommended pipeline:

`INPUT → TYPE VALIDATION → DOMAIN VALIDATION → BINARY64 OPERATION →
EXCEPTION CLASSIFICATION → RESULT VERIFICATION → EVIDENCE RECORD`

Callers must preserve both `value` and `mathematicalStatus`. A consumer that
needs a real-number answer must reject an `undefined` mathematical status
even when the binary64 value is Infinity or NaN.

## Verification

Run:

```sh
node --test
```

The tests cover signed zero, normal and subnormal values, infinities, NaN,
binary64 encoding, division-by-zero semantics, invalid operations, overflow,
and strict input typing.

## Release posture

This is a library-level implementation and test addition. It does not wire
itself into production financial, telemetry, Odoo, or autonomous execution
paths. Integration into a consuming engine requires a separate reviewed
change, exact-head CI evidence, and the existing Project QZ release gates.
Production remains HOLD until the applicable approval process is satisfied.

# QQQ-SP-ECMA — ECMAScript, Internationalization & Runtime Engineering
**Parent:** [QQQ Multi-Standards Engineering Architecture](QQQ-STANDARDS-ENGINEERING-ARCHITECTURE.md)  
**Project ID:** QQQ-SP-ECMA  
**Status:** DESIGNED — implementation conformance not verified  
**Baseline:** 2026-11-24

## 1. Mission

Govern QQQ's use of ECMAScript language features, JavaScript internationalization APIs and relevant Ecma standards. Keep published Ecma editions distinct from TC39 proposal stages and from implementation-specific runtime behavior.

Official sources: https://ecma-international.org/publications-and-standards/ ; https://ecma-international.org/technical-committees/tc39/ ; https://tc39.es/ecma262/ ; https://tc39.es/ecma402/ ; https://github.com/tc39/test262 .

The current research snapshot confirms ECMA-262 ECMAScript 2026, 17th edition (June 2026), and ECMA-402 ECMAScript 2026 Internationalization API, 13th edition (June 2026). These editions must be rechecked before any adoption decision.

## 2. Sub-projects

| ID | Sub-project | Scope | Evidence-based deliverable |
|---|---|---|---|
| ECMA-01 | ECMA-262 & TC39 Intelligence | Published language editions, corrigenda and proposal-stage tracking | Versioned language feature register |
| ECMA-02 | ECMA-402 Internationalization | Intl APIs, locales, calendars, numbering systems, date/number formatting and collation | Locale behavior tests and supported-runtime matrix |
| ECMA-03 | Runtime & Host Integration | Browser/Node/other host differences, module behavior and supported language targets | Runtime compatibility profile |
| ECMA-04 | Language Conformance Lab | Test262 adoption, feature coverage and regression testing | Test report by runtime/version |
| ECMA-05 | Edition & Change Management | Annual editions, errata, proposal graduation and migration impact | Change assessment and migration tickets |
| ECMA-06 | JavaScript/TypeScript Engineering Profile | QQQ coding conventions, transpilation/target settings and dependency policy aligned to underlying language standard | Reviewed engineering profile; TypeScript itself is tracked through its own source project, not falsely labeled an Ecma standard |

## 3. Architecture

```text
ECMA PUBLICATION / TC39 PROPOSAL
              |
    EDITION + STAGE RECONCILIATION
              |
      QQQ LANGUAGE PROFILE
              |
      SOURCE / BUILD / RUNTIME
              |
     TEST262 + QQQ REGRESSION
              |
  BROWSER / NODE VERSION MATRIX
              |
    REVIEW → VERSIONED ADOPTION
```

## 4. Adoption rules

- Record the exact Ecma standard number and edition.
- Track TC39 proposals by their actual stage; a Stage 0–3 proposal is not a published Ecma Standard.
- For Stage 4 features, confirm availability in the published edition and target runtimes before adopting.
- Pin runtime versions, syntax targets, build transpilation and polyfills.
- Use ECMA-402 for locale-sensitive functionality; test locale fallback, numbering, calendar, date/time and collation behavior relevant to QQQ.
- Reuse Test262 where applicable; report pass/fail by runtime and version.
- Separate ECMAScript requirements from TypeScript language/compiler behavior and host-environment APIs.

## 5. QQQ integration

Likely targets include web dashboard code, automation scripts, Node.js validation tools and localization-aware reporting. Confirm actual code usage and Node/browser versions in the repository before setting mandatory language targets.

## 6. Acceptance criteria

1. Adopted language features cite a published edition or a reviewed proposal exception.
2. Target runtimes and supported syntax are explicit.
3. Test262/compatibility coverage is reproducible.
4. Intl behavior has locale and boundary tests.
5. Runtime upgrades include regression and rollback planning.
6. No general language-conformance claim is made from unit tests alone.

**Initial state: CHARTER DOCUMENTED / RUNTIME INVENTORY PENDING / CONFORMANCE NOT VERIFIED / PRODUCTION HOLD.**

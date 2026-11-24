# QQQ-SP-WHATWG — Web Platform Engineering
**Parent:** [QQQ Multi-Standards Engineering Architecture](QQQ-STANDARDS-ENGINEERING-ARCHITECTURE.md)  
**Project ID:** QQQ-SP-WHATWG  
**Status:** DESIGNED — implementation and conformance not verified  
**Baseline:** 2026-11-24

## 1. Mission and boundary

Apply the WHATWG Living Standards that define interoperable browser web-platform behavior. This is the authority track for QQQ's use of HTML, DOM, URL, Fetch, Encoding and Infra specifications. W3C work that complements or overlaps these specifications remains separately registered.

WHATWG describes its specifications as continuously updated Living Standards. QQQ therefore records the canonical source, reviewed revision/snapshot or commit, retrieval date and browser implementation status. “Living Standard” does not guarantee that every new feature is available in every browser.

Official sources: https://spec.whatwg.org/ ; https://whatwg.org/faq ; https://html.spec.whatwg.org/ ; https://dom.spec.whatwg.org/ ; https://url.spec.whatwg.org/ ; https://fetch.spec.whatwg.org/ .

## 2. Sub-projects

| ID | Sub-project | Scope | Evidence-based deliverable |
|---|---|---|---|
| WHATWG-01 | Living Standards Intelligence | Spec URI, editors, repositories, changes, issues and upstream revisions | Dated source register |
| WHATWG-02 | HTML Platform Engineering | Document structure, semantics, forms, navigation, parsing and browser lifecycle | HTML behavior and user-journey test suite |
| WHATWG-03 | DOM & Infra Foundations | Nodes, events, tree concepts and shared platform algorithms | DOM API contract and regression tests |
| WHATWG-04 | URL & Encoding Integrity | URL parsing/serialization, canonicalization, origins and character encodings | Valid, malformed, Unicode and boundary test pack |
| WHATWG-05 | Fetch & Cross-Origin Networking | Fetch request/response, credentials, redirects, CORS, service-worker interactions | Safe network contract and negative-path tests |
| WHATWG-06 | Browser Interoperability Lab | Browser-engine behavior and Web Platform Tests reuse | Versioned browser matrix and reproducible reports |

## 3. Reference architecture

```text
WHATWG OFFICIAL SPEC + EDITOR REPOSITORY
                 |
      PINNED / DATED REQUIREMENT
                 |
        QQQ PLATFORM PROFILE
                 |
    HTML / DOM / URL / FETCH CONTRACTS
                 |
       WPT + QQQ REGRESSION TESTS
                 |
       CROSS-BROWSER VERIFICATION
                 |
       REVIEW → VERSIONED ADOPTION
```

## 4. Implementation rules

- Preserve native Living Standard designation; do not assign a fictitious W3C-style Recommendation status.
- Pin the snapshot or repository commit used by each reproducible test.
- Map each adopted behavior to an actual QQQ component and requirement.
- Reuse Web Platform Tests where applicable; add QQQ-specific tests for product behavior.
- Maintain supported browser/version matrix and distinguish supported, unsupported, experimental and untested behavior.
- Test navigation, parsing, redirects, credentials, CORS and failure cases where relevant.
- Require safe fallback for critical features not supported across the agreed browser matrix.
- Treat specification text as normative technical input, not blanket proof that a browser implements the behavior.

## 5. QQQ targets

Potential targets include dashboard pages, forms, navigation, dynamic UI, browser-side API adapters and localization surfaces. The repository inventory must establish the exact targets before implementation.

## 6. Acceptance criteria

1. Canonical WHATWG source and reviewed revision are recorded for each adopted feature.
2. Each feature maps to a QQQ requirement and implementation owner.
3. Positive, negative, boundary and failure-path tests exist.
4. Browser results identify engine/version and tested platform.
5. Deviations and fallback behavior are documented.
6. No blanket compatibility or “WHATWG certified” claim is made.

**Initial state: CHARTER DOCUMENTED / IMPLEMENTATION UNKNOWN / CONFORMANCE NOT VERIFIED / PRODUCTION HOLD.**

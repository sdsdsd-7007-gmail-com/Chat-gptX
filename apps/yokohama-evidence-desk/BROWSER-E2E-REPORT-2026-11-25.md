# Browser End-to-End Test Report — Yokohama Evidence Desk 0.1.1

**Date:** 2026-11-25  
**Application source:** `apps/yokohama-evidence-desk/index.html`  
**Verified Git blob SHA-1:** `16dd61d79f02a4c5b58e2b959f26ff26457b3024`  
**Application version:** `0.1.1`  
**Result:** 10 checks passed; no browser console/page errors observed.

## Test environment

- Chromium `144.0.7559.96`
- Playwright Python `1.57.0`
- Python `3.13.5`
- Linux x86_64 container (Debian 13 userspace)
- Headless Chromium with download acceptance enabled
- No external network requests or live data sources used

The browser harness read the on-disk HTML file and loaded its exact contents into a real Chromium page using Playwright `page.set_content`. The Git blob identity of the local HTML was checked against the feature-branch GitHub blob SHA above. Direct `file://` navigation is blocked by the execution environment's browser policy, so the report does not claim that direct file-navigation was tested. The export itself was downloaded by Chromium to disk and inspected.

## Test results

| # | Test | Result |
|---:|---|---|
| 1 | Application DOM/script load and title | PASS |
| 2 | Default result remains `HOLD_FOR_HUMAN_REVIEW`; expected-impact arithmetic = 2,000 for the supplied sample inputs | PASS |
| 3 | Candidate score ordering rejects second score > best score and clears JSON | PASS |
| 4 | Low weather/sensor reliability triggers `BLOCKED_WEATHER` and human hold | PASS |
| 5 | PSI 0.30 triggers `CRITICAL` drift status | PASS |
| 6 | Missing traceable source ID blocks reference-field completion | PASS |
| 7 | Best-scoring sample still returns `REVIEW_REQUIRED`, not automatic approval | PASS |
| 8 | Input change clears old result; actual browser download saved to disk; downloaded JSON parses and equals visible JSON | PASS |
| 9 | HTML-like operator text remains data and is not interpreted as an image/handler | PASS |
| 10 | 390px mobile viewport smoke test; no uncaught page errors or console errors | PASS |

## Download artifact evidence

The browser completed a download and saved the generated record to the test output directory.

- Suggested filename: `yokohama-evidence-record.json`
- Size: 1,397 bytes
- SHA-256: `1288c12e07d6eec91904dfef7d5f4517d1efde4bcb4f0a5e7da64b2a51237487`
- Readback: UTF-8 decode and JSON parse succeeded.
- Equality: parsed downloaded object equals the visible JSON object.
- Fresh-value check: changed potential-impact value is `6500`; expected impact is `650`.

The downloaded JSON is generated from synthetic test inputs and is not maritime observation evidence, calibration data, or a compliance finding.

## Reproduction

From `apps/yokohama-evidence-desk`:

```bash
python -m pip install playwright
python -m playwright install chromium
python tests/browser_e2e.py
```

For a preinstalled system Chromium binary:

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium python tests/browser_e2e.py
```

To choose the output directory:

```bash
YOKOHAMA_TEST_OUTPUT_DIR=/tmp/yokohama-test-output python tests/browser_e2e.py
```

## Scope limitations

This report demonstrates browser execution and JSON file-download behavior for the exact HTML source version. It does not prove direct `file://` opening under every desktop/browser policy, data-source authorization, vessel-matching accuracy, emissions measurement validity, calibration accuracy, legal compliance, or production suitability.

Independent software review, maritime engineering/metrology review, jurisdiction-qualified legal/environmental review, authorized labelled-data validation, and current-head CI remain separate release gates. Production remains **HOLD**.

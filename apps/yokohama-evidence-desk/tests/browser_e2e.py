"""Dependency-light Chromium E2E checks for the standalone Yokohama Evidence Desk.

Install: python -m pip install playwright && python -m playwright install chromium
Run:     python tests/browser_e2e.py
"""
from __future__ import annotations

import hashlib
import json
import os
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

APP_DIR = Path(__file__).resolve().parent.parent
HTML_FILE = APP_DIR / "index.html"
OUTPUT_DIR = Path(os.environ.get("YOKOHAMA_TEST_OUTPUT_DIR", tempfile.mkdtemp(prefix="yokohama-e2e-")))
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

if not HTML_FILE.is_file():
    raise FileNotFoundError(f"Application HTML not found: {HTML_FILE}")

results: list[str] = []
console_errors: list[str] = []
page_errors: list[str] = []
download_path: Path | None = None

with sync_playwright() as playwright:
    launch_options: dict[str, object] = {"headless": True, "args": ["--no-sandbox"]}
    executable = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE")
    if executable:
        launch_options["executable_path"] = executable

    browser = playwright.chromium.launch(**launch_options)
    try:
        context = browser.new_context(
            accept_downloads=True,
            viewport={"width": 1365, "height": 900},
        )
        page = context.new_page()
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda exc: page_errors.append(str(exc)))

        # Load the exact on-disk HTML bytes into a real Chromium page. This avoids
        # requiring an HTTP server or a network connection during test execution.
        page.set_content(HTML_FILE.read_text(encoding="utf-8"), wait_until="load")
        assert page.title() == "Yokohama Evidence Desk — QQQ MVP"
        results.append("Chromium DOM/script load from committed HTML: PASS")

        page.click("#run")
        default_result = json.loads(page.locator("#json").inner_text())
        assert default_result["version"] == "0.1.1"
        assert default_result["overallDecision"] == "HOLD_FOR_HUMAN_REVIEW"
        assert default_result["financialRisk"]["expectedImpact"] == 2000
        results.append("default HOLD and expected-impact arithmetic: PASS")

        page.fill("#best", "0.30")
        page.fill("#second", "0.50")
        page.click("#run")
        assert page.locator("#json").inner_text().strip() == "{}"
        assert "second candidate score cannot exceed best candidate score" in page.locator("#summary").inner_text()
        results.append("candidate ordering and invalid-result clearing: PASS")

        page.fill("#best", "0.91")
        page.fill("#second", "0.24")
        page.fill("#weather", "0.20")
        page.click("#run")
        weather_result = json.loads(page.locator("#json").inner_text())
        assert weather_result["linkage"]["status"] == "BLOCKED_WEATHER"
        assert weather_result["overallDecision"] == "HOLD_FOR_HUMAN_REVIEW"
        results.append("weather/sensor reliability gate: PASS")

        page.fill("#weather", "0.82")
        page.fill("#psi", "0.30")
        page.click("#run")
        drift_result = json.loads(page.locator("#json").inner_text())
        assert drift_result["modelMonitoring"]["driftStatus"] == "CRITICAL"
        results.append("critical drift gate: PASS")

        page.fill("#psi", "0.06")
        page.select_option("#cal", "yes")
        page.fill("#source", "")
        page.fill("#value", "12.5")
        page.fill("#unc", "1.2")
        page.click("#run")
        assert page.locator("#json").inner_text().strip() == "{}"
        assert "traceable source ID" in page.locator("#summary").inner_text()
        results.append("reference-field presence gate: PASS")

        page.fill("#source", "CAL-DEMO-001")
        page.fill("#best", "0.98")
        page.fill("#second", "0.20")
        page.fill("#weather", "0.90")
        page.fill("#prob", "0.10")
        page.fill("#loss", "5000")
        page.select_option("#legal", "yes")
        page.fill("#evidence", "0.95")
        page.fill("#base", "0.95")
        page.fill("#current", "0.94")
        page.fill("#psi", "0.04")
        page.click("#run")
        reviewed_result = json.loads(page.locator("#json").inner_text())
        assert reviewed_result["linkage"]["status"] == "TOP_SCORING_CANDIDATE_REQUIRES_REVIEW"
        assert reviewed_result["engineering"]["status"] == "MEASUREMENT_REQUIRES_DOMAIN_REVIEW"
        assert reviewed_result["overallDecision"] == "REVIEW_REQUIRED"
        assert reviewed_result["financialRisk"]["expectedImpact"] == 500
        results.append("best-scoring route remains human-review-only: PASS")

        page.fill("#loss", "6500")
        assert page.locator("#json").inner_text().strip() == "{}"
        assert "Inputs changed" in page.locator("#summary").inner_text()
        with page.expect_download() as download_info:
            page.click("#export")
        download = download_info.value
        download_path = OUTPUT_DIR / download.suggested_filename
        download.save_as(download_path)

        exported_bytes = download_path.read_bytes()
        exported_result = json.loads(exported_bytes.decode("utf-8"))
        visible_result = json.loads(page.locator("#json").inner_text())
        assert exported_result == visible_result
        assert exported_result["financialRisk"]["potentialImpact"] == 6500
        assert exported_result["financialRisk"]["expectedImpact"] == 650
        assert exported_result["version"] == "0.1.1"
        assert download_path.name == "yokohama-evidence-record.json"
        results.append("download saved to disk, parsed, and matched visible JSON: PASS")

        marker = "<img src=x onerror=window.__xss=true>"
        page.fill("#obs", marker)
        assert page.locator("#json").inner_text().strip() == "{}"
        page.click("#run")
        safe_result = json.loads(page.locator("#json").inner_text())
        assert safe_result["observationRef"] == marker
        assert page.locator("img").count() == 0
        assert page.evaluate("window.__xss === true") is False
        results.append("operator text remains data, not executable markup: PASS")

        page.set_viewport_size({"width": 390, "height": 844})
        assert page.locator("h1").is_visible()
        assert page.locator("#export").is_visible()
        results.append("mobile viewport smoke test: PASS")

        assert not page_errors, f"Uncaught page errors: {page_errors}"
        assert not console_errors, f"Console errors: {console_errors}"
        results.append("uncaught browser/console errors: NONE")
    finally:
        browser.close()

print("\n".join(results))
if download_path is None:
    raise RuntimeError("Download did not complete")
print(f"Downloaded file: {download_path}")
print(f"Download bytes: {download_path.stat().st_size}")
print(f"Download SHA-256: {hashlib.sha256(download_path.read_bytes()).hexdigest()}")

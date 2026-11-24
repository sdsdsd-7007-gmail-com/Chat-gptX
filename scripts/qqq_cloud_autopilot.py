#!/usr/bin/env python3
"""Read-only, proposal-only QQQ cloud improvement reviewer.

Reads Git metadata and test output, optionally asks Gemini for recommendations,
and writes reports only to the workflow artifact directory. It never writes to
the repository, opens PRs, changes cloud resources, or executes model output.
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
MAX_PROMPT_CHARS = 24_000
MAX_RESPONSE_BYTES = 2 * 1024 * 1024
MAX_ATTEMPTS = 3
TIMEOUT_SECONDS = 90
TRANSIENT_HTTP = {429, 500, 502, 503, 504}


def utc_now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat()


def write_text(path: Path, value: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(value, encoding="utf-8", newline="\n")


def write_json(path: Path, value: dict) -> None:
    write_text(path, json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def git_value(*args: str) -> str:
    result = subprocess.run(
        ["git", *args], capture_output=True, text=True, timeout=10, check=False
    )
    return result.stdout.strip() if result.returncode == 0 else "UNAVAILABLE"


def read_test_log(path: Path) -> str:
    if not path.exists():
        return "Test log was not produced."
    return path.read_text(encoding="utf-8", errors="replace")[-12_000:]


def extract_text(payload: dict) -> str:
    chunks = []
    for candidate in payload.get("candidates", []):
        for part in candidate.get("content", {}).get("parts", []):
            text = part.get("text")
            if isinstance(text, str):
                chunks.append(text)
    return "\n".join(chunks).strip()


def call_gemini(api_key: str, model: str, prompt: str) -> tuple[dict, str]:
    body = json.dumps({
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 4096},
    }).encode("utf-8")
    url = f"{API_BASE}/{model}:generateContent"
    last_error = "Unknown Gemini API error"

    for attempt in range(1, MAX_ATTEMPTS + 1):
        request = urllib.request.Request(
            url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "x-goog-api-key": api_key,
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
                raw = response.read(MAX_RESPONSE_BYTES + 1)
                if len(raw) > MAX_RESPONSE_BYTES:
                    raise RuntimeError("Gemini response exceeded 2 MiB limit.")
                payload = json.loads(raw.decode("utf-8"))
                text = extract_text(payload)
                if not text:
                    raise RuntimeError("Gemini returned no text candidate.")
                return payload, text
        except urllib.error.HTTPError as exc:
            detail = exc.read(8000).decode("utf-8", errors="replace")
            last_error = f"HTTP {exc.code}: {detail}"
            if exc.code not in TRANSIENT_HTTP or attempt == MAX_ATTEMPTS:
                break
        except (urllib.error.URLError, TimeoutError) as exc:
            last_error = f"Network/timeout error: {type(exc).__name__}: {exc}"
            if attempt == MAX_ATTEMPTS:
                break
        time.sleep(min(2 ** attempt, 8))

    raise RuntimeError(last_error)


def main() -> int:
    out = Path(os.environ.get("OUTPUT_DIR", "artifacts/qqq-autopilot"))
    out.mkdir(parents=True, exist_ok=True)
    started = utc_now()
    model = os.environ.get("GEMINI_MODEL", "gemini-3.8-flash").strip()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    test_outcome = os.environ.get("TEST_OUTCOME", "UNKNOWN")
    test_exit = os.environ.get("TEST_EXIT_CODE", "UNKNOWN")
    test_log = read_test_log(out / "test.log")

    metadata = {
        "schema_version": "1.0",
        "started_at_utc": started,
        "repository": os.environ.get("GITHUB_REPOSITORY", "UNAVAILABLE"),
        "ref": os.environ.get("GITHUB_REF", "UNAVAILABLE"),
        "commit_sha": git_value("rev-parse", "HEAD"),
        "commit_subject": git_value("log", "-1", "--format=%s"),
        "test_outcome": test_outcome,
        "test_exit_code": test_exit,
        "model": model,
        "mode": "READ_ONLY_PROPOSAL_ONLY",
        "status": "NOT_STARTED",
    }

    try:
        if not re.fullmatch(r"[A-Za-z0-9._-]{1,128}", model):
            raise ValueError("Invalid Gemini model identifier.")

        evidence = {
            "repository": metadata["repository"],
            "ref": metadata["ref"],
            "commit_sha": metadata["commit_sha"],
            "commit_subject": metadata["commit_subject"],
            "test_outcome": test_outcome,
            "test_exit_code": test_exit,
            "test_log_tail": test_log,
            "constraints": [
                "Do not propose or perform repository, cloud, IAM, secret, billing, or production mutations.",
                "Do not infer missing evidence. Label unknowns NOT_MEASURED.",
                "Keep all recommendations proposal-only and rank by impact, risk, effort, and evidence.",
                "Preserve append-only ledger semantics and all declared runtime invariants.",
                "Treat test failure as a finding; never claim tests passed unless the evidence says PASS.",
                "Focus on safe reliability, testability, observability, security, cost control, and maintainability.",
            ],
        }
        prompt = (
            "You are the QQQ/I-QQQ cloud reliability and continuous-improvement reviewer. "
            "Analyze the evidence below. Return: Executive Summary; Verified Facts; "
            "Failures and Conflicts; Top 5 Improvements (impact, risk, effort, evidence); "
            "KPI scorecard with NOT_MEASURED where evidence is absent; next safe test; "
            "approval gates. Never claim to have changed or deployed anything. "
            "Never provide instructions for bypassing access controls.\n\n"
            + json.dumps(evidence, ensure_ascii=False, indent=2)
        )
        if len(prompt) > MAX_PROMPT_CHARS:
            raise ValueError("Review prompt exceeded configured size limit.")

        if not api_key:
            metadata.update({
                "status": "PARTIAL_NO_GEMINI_SECRET",
                "completed_at_utc": utc_now(),
                "note": "GEMINI_API_KEY is not configured; test evidence was collected but no external AI request was made.",
            })
            write_text(out / "review.md",
                       "# QQQ Cloud Autopilot\n\nGemini review not run: GEMINI_API_KEY is not configured.\n")
        else:
            payload, review = call_gemini(api_key, model, prompt)
            write_text(out / "review.md", review + "\n")
            write_json(out / "gemini-response.json", payload)
            metadata.update({
                "status": "SUCCESS",
                "completed_at_utc": utc_now(),
                "response_sha256": hashlib.sha256(review.encode("utf-8")).hexdigest(),
                "response_chars": len(review),
                "usage_metadata": payload.get("usageMetadata"),
            })

        write_json(out / "metadata.json", metadata)
        print(json.dumps(metadata, ensure_ascii=False))
        return 0
    except Exception as exc:
        metadata.update({
            "status": "FAILURE",
            "completed_at_utc": utc_now(),
            "error_type": type(exc).__name__,
            "error": str(exc),
        })
        write_json(out / "metadata.json", metadata)
        write_text(out / "failure.txt", f"{type(exc).__name__}: {exc}\n")
        print(f"QQQ autopilot review failed: {type(exc).__name__}: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""One bounded QQQ AUTOPILOTS.0.02 cycle. This process always exits."""
import argparse, hashlib, json, os, subprocess, sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from proactive_scenarios import generate_scenarios

def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")

def canonical(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":"))

def digest(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()

def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError("Cannot read valid JSON from " + str(path) + ": " + str(exc)) from exc

def validate_config(config):
    if config.get("system") != "QQQ_RESEARCH_INTELLIGENCE":
        raise ValueError("Wrong system identifier")
    if config.get("mode") != "BOUNDED_SCHEDULED_CYCLE":
        raise ValueError("Only bounded scheduled cycles are permitted; perpetual execution is disabled")
    limits = config.get("limits", {})
    if not isinstance(limits.get("max_dois_per_cycle"), int) or not 1 <= limits["max_dois_per_cycle"] <= 25:
        raise ValueError("max_dois_per_cycle must be between 1 and 25")
    if not isinstance(limits.get("per_doi_timeout_seconds"), int) or not 5 <= limits["per_doi_timeout_seconds"] <= 60:
        raise ValueError("per_doi_timeout_seconds must be between 5 and 60")
    expected = {"NODE_01_SOURCE", "NODE_02_GEMINI", "NODE_03_CHATGPT", "NODE_04_GOVERNANCE", "NODE_PLUS_1_META"}
    nodes = config.get("nodes")
    if not isinstance(nodes, list):
        raise ValueError("nodes must be a list")
    node_ids = [item.get("id") for item in nodes if isinstance(item, dict)]
    actual = set(node_ids)
    if len(node_ids) != len(nodes) or len(node_ids) != len(actual) or actual != expected:
        raise ValueError("Required QQQ node register must contain each expected node exactly once")
    for provider in ("gemini", "chatgpt"):
        if config.get("providers", {}).get(provider, {}).get("state") != "MANUAL_REVIEW_ONLY":
            raise ValueError(provider + " must remain manual until a separately reviewed API adapter exists")

def append_ledger(path, record):
    previous = "GENESIS"
    if path.exists():
        lines = [line for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
        # Verify the entire chain, not only the final record.
        for line_number, line in enumerate(lines, start=1):
            try:
                stored = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Ledger JSON invalid at line {line_number}") from exc
            entry_hash = stored.get("entry_hash")
            payload = {k: v for k, v in stored.items() if k != "entry_hash"}
            if payload.get("previous_hash") != previous:
                raise ValueError(f"Ledger link mismatch at line {line_number}")
            if digest(canonical(payload)) != entry_hash:
                raise ValueError(f"Ledger hash-chain verification failed at line {line_number}")
            previous = entry_hash
    payload = dict(record, previous_hash=previous, hash_algorithm="SHA-256")
    entry_hash = digest(canonical(payload))
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as handle:
        handle.write(canonical(dict(payload, entry_hash=entry_hash)) + "\n")
    return entry_hash

def run_cycle(config_path, queue_path, outdir):
    config = read_json(config_path)
    validate_config(config)
    queue = read_json(queue_path)
    if not isinstance(queue, list):
        raise ValueError("DOI queue must be a JSON array")
    if len(queue) > config["limits"]["max_dois_per_cycle"]:
        raise ValueError("DOI queue exceeds the configured per-cycle limit")
    validator = ROOT / "src" / "doi-validator.mjs"
    if not validator.is_file():
        raise ValueError("DOI validator implementation is missing")
    outdir.mkdir(parents=True, exist_ok=True)
    ledger = outdir / "evidence-ledger.jsonl"
    started = now()
    results = []
    registry_reports = []
    for item in queue:
        if not isinstance(item, dict) or not isinstance(item.get("doi"), str):
            raise ValueError("Every DOI queue item must be an object with a DOI string")
        command = ["node", str(validator), item["doi"]]
        expected = item.get("expected", {})
        if not isinstance(expected, dict):
            raise ValueError("Every DOI queue expected metadata field must be an object")
        for key, flag in (("title", "--title"), ("author", "--author"), ("year", "--year")):
            if expected.get(key) is not None:
                command += [flag, str(expected[key])]
        try:
            proc = subprocess.run(command, cwd=ROOT, capture_output=True, text=True,
                                  timeout=config["limits"]["per_doi_timeout_seconds"],
                                  check=False, env={**os.environ, "NODE_OPTIONS": "--disable-proto=throw"})
            try:
                report = json.loads(proc.stdout)
            except json.JSONDecodeError:
                report = {"status": "INVALID_VALIDATOR_OUTPUT", "stderr_tail": proc.stderr[-1500:]}
        except subprocess.TimeoutExpired:
            report = {"status": "PROCESS_TIMEOUT"}
        registry_reports.append(report)
        record = {
            "record_version": "1.0", "protocol": config["protocol"],
            "recorded_at_utc": now(), "node": "NODE_01_SOURCE",
            "input_doi": item["doi"], "doi_report": report,
            "analysis": {"gemini": "MANUAL_REVIEW_REQUIRED", "chatgpt": "MANUAL_REVIEW_REQUIRED"},
            "governance": {"decision": "NOT_APPROVED", "reviewer": "PENDING"},
            "limitations": ["Registry metadata is not scientific claim verification."]
        }
        entry_hash = append_ledger(ledger, record)
        results.append({"doi": item["doi"], "status": report.get("status", "UNKNOWN"), "evidence_hash": entry_hash})
    statuses = [str(item.get("status", "UNKNOWN")) for item in results]
    blocked_count = sum(status != "METADATA_RECORD_FOUND" for status in statuses)
    if not results:
        run_status = "COMPLETED_NO_INPUT"
    elif blocked_count:
        run_status = "COMPLETED_WITH_BLOCKED_RECORDS"
    else:
        run_status = "COMPLETED_WITH_METADATA_RECORDS"

    summary = {
        "system": config["system"], "engine": config["engine"], "protocol": config["protocol"],
        "mode": config["mode"], "started_at_utc": started, "finished_at_utc": now(),
        "run_status": run_status, "dois_processed": len(results),
        "blocked_records": blocked_count, "evidence_ledger_entries": len(results), "results": results,
        "proactive_scenarios": generate_scenarios(registry_reports),
        "nodes": {
            "NODE_01_SOURCE": "NO_INPUT_NO_LOOKUP_EXECUTED" if not results else "BOUNDED_REGISTRY_LOOKUPS_EXECUTED",
            "NODE_02_GEMINI": "MANUAL_REVIEW_REQUIRED_NOT_CONNECTED",
            "NODE_03_CHATGPT": "MANUAL_REVIEW_REQUIRED_NOT_CONNECTED",
            "NODE_04_GOVERNANCE": "NO_LEDGER_RECORDS_NO_APPROVAL" if not results else "LOCAL_LEDGER_RECORDS_WRITTEN_NO_APPROVAL",
            "NODE_PLUS_1_META": "REPORT_WRITTEN_NO_LEDGER_ENTRIES" if not results else "REPORT_AND_HASH_CHAIN_WRITTEN"
        },
        "production": "HOLD",
        "limitations": [
            "One finite cycle only; no unbounded daemon is implemented.",
            "No Gemini or ChatGPT API calls are made.",
            "A DOI match does not establish claim support or truth.",
            "The local SHA-256 chain is tamper-evident, not immutable or independently signed."
        ]
    }
    filename = "autopilots-run-" + datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + ".json"
    report_path = outdir / filename
    report_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return summary, report_path, ledger

def main():
    parser = argparse.ArgumentParser(description="Run one finite QQQ AUTOPILOTS.0.02 cycle")
    parser.add_argument("--config", type=Path, default=ROOT / "config/autopilots.0.02.example.json")
    parser.add_argument("--queue", type=Path, default=ROOT / "config/research-doi-queue.example.json")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "artifacts")
    args = parser.parse_args()
    try:
        summary, report, ledger = run_cycle(args.config, args.queue, args.output_dir)
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        print("REPORT=" + str(report))
        print("LEDGER=" + str(ledger))
        return 0
    except Exception as exc:
        print("AUTOPILOT_BLOCKED: " + str(exc), file=sys.stderr)
        return 2

if __name__ == "__main__":
    raise SystemExit(main())

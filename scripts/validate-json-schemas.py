#!/usr/bin/env python3
"""Validate QQQ Draft 2020-12 schemas and committed fixtures/registry."""
import json
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_DIR = ROOT / "schemas"
SCHEMA_FILES = sorted(SCHEMA_DIR.glob("*.schema.json"))
FORMAT_CHECKER = FormatChecker()
if not SCHEMA_FILES:
    raise SystemExit("No JSON Schema files found")

schemas = {}
for schema_path in SCHEMA_FILES:
    with schema_path.open(encoding="utf-8") as handle:
        schema = json.load(handle)
    Draft202012Validator.check_schema(schema)
    schemas[schema_path.name] = schema
    print(f"SCHEMA OK: {schema_path.relative_to(ROOT)}")

def validate_file(path, schema_name, label):
    with path.open(encoding="utf-8") as handle:
        instance = json.load(handle)
    errors = sorted(
        Draft202012Validator(schemas[schema_name], format_checker=FORMAT_CHECKER).iter_errors(instance),
        key=lambda error: list(map(str, error.path)),
    )
    if errors:
        for error in errors:
            print(f"{label} ERROR at {list(error.path)}: {error.message}")
        raise SystemExit(1)
    print(f"{label} OK: {path.relative_to(ROOT)}")

fixture_map = {
    "control-registry.valid.json": "control-registry.v1.schema.json",
    "provider-contract.valid.json": "provider-contract.v1.schema.json",
    "evidence-record.valid.json": "evidence-record.v1.schema.json",
    "approval-record.valid.json": "approval-record.v1.schema.json",
    "evaluation-result.valid.json": "evaluation-result.v1.schema.json",
    "ai-output-attestation.valid.json": "ai-output-attestation.v1.schema.json",
    "ai-output-evidence.valid.json": "evidence-record.v1.schema.json",
}
for fixture_name, schema_name in fixture_map.items():
    validate_file(ROOT / "test" / "fixtures" / fixture_name, schema_name, "FIXTURE")

validate_file(ROOT / "data" / "control-registry.v1.json", "control-registry.v1.schema.json", "REGISTRY")
validate_file(ROOT / "config" / "ai-providers.example.json", "provider-config.v1.schema.json", "CONFIG")

def assert_invalid(schema_name, instance, label):
    validator = Draft202012Validator(schemas[schema_name], format_checker=FORMAT_CHECKER)
    if validator.is_valid(instance):
        raise SystemExit(f"{label} ERROR: invalid record was accepted")
    print(f"{label} OK: invalid record rejected")

with (ROOT / "test" / "fixtures" / "evaluation-result.valid.json").open(encoding="utf-8") as handle:
    invalid_evaluation = json.load(handle)
invalid_evaluation["surface"] = "openai_responses_api"
assert_invalid("evaluation-result.v1.schema.json", invalid_evaluation, "NEGATIVE EVALUATION")

with (ROOT / "config" / "ai-providers.example.json").open(encoding="utf-8") as handle:
    invalid_config = json.load(handle)
invalid_config["providers"]["openai"]["api_surface"] = "gemini_interactions"
assert_invalid("provider-config.v1.schema.json", invalid_config, "NEGATIVE CONFIG")

with (ROOT / "test" / "fixtures" / "provider-contract.valid.json").open(encoding="utf-8") as handle:
    invalid_contract = json.load(handle)
invalid_contract["api_surface"] = "gemini_interactions"
assert_invalid("provider-contract.v1.schema.json", invalid_contract, "NEGATIVE CONTRACT")

contract_without_surface = dict(invalid_contract)
contract_without_surface.pop("api_surface")
if not Draft202012Validator(schemas["provider-contract.v1.schema.json"], format_checker=FORMAT_CHECKER).is_valid(contract_without_surface):
    raise SystemExit("OPTIONAL SURFACE ERROR: contract without api_surface should remain valid")
print("OPTIONAL SURFACE OK: provider contract without api_surface remains valid")

with (ROOT / "test" / "fixtures" / "evidence-record.valid.json").open(encoding="utf-8") as handle:
    unsigned_verified_evidence = json.load(handle)
unsigned_verified_evidence["verification_status"] = "verified"
unsigned_verified_evidence.pop("content_digest", None)
assert_invalid("evidence-record.v1.schema.json", unsigned_verified_evidence, "NEGATIVE VERIFIED EVIDENCE")

with (ROOT / "test" / "fixtures" / "approval-record.valid.json").open(encoding="utf-8") as handle:
    unsigned_approval = json.load(handle)
unsigned_approval.pop("signature", None)
assert_invalid("approval-record.v1.schema.json", unsigned_approval, "NEGATIVE UNSIGNED APPROVAL")

consumed_without_timestamp = json.loads(json.dumps(unsigned_approval))
consumed_without_timestamp["signature"] = "fixture-only-not-cryptographically-valid"
consumed_without_timestamp["consumption_status"] = "consumed"
assert_invalid("approval-record.v1.schema.json", consumed_without_timestamp, "NEGATIVE CONSUMED APPROVAL")

with (ROOT / "test" / "fixtures" / "ai-output-attestation.valid.json").open(encoding="utf-8") as handle:
    invalid_attestation = json.load(handle)
invalid_attestation["verification_status"] = "VERIFIED"
assert_invalid("ai-output-attestation.v1.schema.json", invalid_attestation, "NEGATIVE PRODUCER VERIFICATION STATUS")

with (ROOT / "test" / "fixtures" / "ai-output-attestation.valid.json").open(encoding="utf-8") as handle:
    malformed_signature = json.load(handle)
malformed_signature["signature"] = "not-a-valid-ed25519-signature"
assert_invalid("ai-output-attestation.v1.schema.json", malformed_signature, "NEGATIVE MALFORMED AI ATTESTATION SIGNATURE")

with (ROOT / "test" / "fixtures" / "ai-output-attestation.valid.json").open(encoding="utf-8") as handle:
    invalid_lifetime = json.load(handle)
invalid_lifetime["expires_at"] = "2026-11-14T09:59:00Z"
assert_invalid("ai-output-attestation.v1.schema.json", invalid_lifetime, "NEGATIVE AI ATTESTATION LIFETIME")

with (ROOT / "test" / "fixtures" / "ai-output-evidence.valid.json").open(encoding="utf-8") as handle:
    incomplete_ai_evidence = json.load(handle)
incomplete_ai_evidence.pop("provenance", None)
assert_invalid("evidence-record.v1.schema.json", incomplete_ai_evidence, "NEGATIVE AI EVIDENCE WITHOUT PROVENANCE")

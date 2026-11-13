#!/usr/bin/env python3
"""Validate QQQ Draft 2020-12 schemas and committed example fixtures."""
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

fixture_map = {
    "control-registry.valid.json": "control-registry.v1.schema.json",
    "provider-contract.valid.json": "provider-contract.v1.schema.json",
    "evidence-record.valid.json": "evidence-record.v1.schema.json",
    "approval-record.valid.json": "approval-record.v1.schema.json",
    "evaluation-result.valid.json": "evaluation-result.v1.schema.json",
}
for fixture_name, schema_name in fixture_map.items():
    fixture_path = ROOT / "test" / "fixtures" / fixture_name
    with fixture_path.open(encoding="utf-8") as handle:
        instance = json.load(handle)
    errors = sorted(
        Draft202012Validator(schemas[schema_name], format_checker=FORMAT_CHECKER).iter_errors(instance),
        key=lambda error: list(map(str, error.path)),
    )
    if errors:
        for error in errors:
            print(f"FIXTURE ERROR {fixture_name} at {list(error.path)}: {error.message}")
        raise SystemExit(1)
    print(f"FIXTURE OK: {fixture_path.relative_to(ROOT)}")

config_path = ROOT / "config" / "ai-providers.example.json"
with config_path.open(encoding="utf-8") as handle:
    config = json.load(handle)
errors = sorted(
    Draft202012Validator(schemas["provider-config.v1.schema.json"], format_checker=FORMAT_CHECKER).iter_errors(config),
    key=lambda error: list(map(str, error.path)),
)
if errors:
    for error in errors:
        print(f"CONFIG ERROR at {list(error.path)}: {error.message}")
    raise SystemExit(1)
print("CONFIG OK: config/ai-providers.example.json")

#!/usr/bin/env python3
"""Validate QQQ Draft 2020-12 schemas and the committed example configuration."""
import json
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_DIR = ROOT / "schemas"
SCHEMA_FILES = sorted(SCHEMA_DIR.glob("*.schema.json"))

if not SCHEMA_FILES:
    raise SystemExit("No JSON Schema files found")

for schema_path in SCHEMA_FILES:
    with schema_path.open(encoding="utf-8") as handle:
        schema = json.load(handle)
    Draft202012Validator.check_schema(schema)
    print(f"SCHEMA OK: {schema_path.relative_to(ROOT)}")

config_schema_path = SCHEMA_DIR / "provider-config.v1.schema.json"
config_path = ROOT / "config" / "ai-providers.example.json"
with config_schema_path.open(encoding="utf-8") as handle:
    config_schema = json.load(handle)
with config_path.open(encoding="utf-8") as handle:
    config = json.load(handle)

errors = sorted(
    Draft202012Validator(config_schema, format_checker=FormatChecker()).iter_errors(config),
    key=lambda error: list(map(str, error.path)),
)
if errors:
    for error in errors:
        print(f"CONFIG ERROR at {list(error.path)}: {error.message}")
    raise SystemExit(1)

print("CONFIG OK: config/ai-providers.example.json")

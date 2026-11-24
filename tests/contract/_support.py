"""Support functions shared by QQQ contract test atoms."""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

from validate_qqq_contracts import check_action_policy  # noqa: E402

SCHEMAS = {
    "standards": ROOT / "schemas/standards-registry-record.v1.schema.json",
    "knowledge": ROOT / "schemas/qqq-knowledge-record.v1.schema.json",
    "action": ROOT / "schemas/qqq-action-card.v1.schema.json",
}
EXAMPLES = {
    "standards": ROOT / "examples/standards-registry-record.example.json",
    "knowledge": ROOT / "examples/qqq-knowledge-record.example.json",
    "action": ROOT / "examples/qqq-action-card.example.json",
}


def load_json(path: Path) -> Any:
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def load_contract(name: str) -> tuple[Draft202012Validator, dict[str, Any]]:
    schema = load_json(SCHEMAS[name])
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    return validator, load_json(EXAMPLES[name])


def assert_valid(validator: Draft202012Validator, instance: Any) -> None:
    errors = list(validator.iter_errors(instance))
    if errors:
        raise AssertionError("; ".join(error.message for error in errors))


def assert_invalid(validator: Draft202012Validator, instance: Any) -> None:
    if not list(validator.iter_errors(instance)):
        raise AssertionError("negative fixture unexpectedly passed")

#!/usr/bin/env python3
"""Validate QQQ JSON Schema contracts and policy-level invariants.

Requires jsonschema==4.24.0. Uses Draft 2020-12 and format checking.
This script validates examples and negative cases; it does not connect to live systems.
"""
from __future__ import annotations

import copy
import json
import sys
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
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
    try:
        with path.open("r", encoding="utf-8") as handle:
            return json.load(handle)
    except (OSError, json.JSONDecodeError) as exc:
        raise RuntimeError(f"Could not load {path.relative_to(ROOT)}: {exc}") from exc


def errors_for(validator: Draft202012Validator, instance: Any) -> list[str]:
    errors = sorted(
        validator.iter_errors(instance),
        key=lambda error: (list(map(str, error.absolute_path)), error.message),
    )
    return [
        f"{'/'.join(map(str, error.absolute_path)) or '<root>'}: {error.message}"
        for error in errors
    ]


def check_action_policy(action: dict[str, Any]) -> list[str]:
    """Enforce cross-field invariants not conveniently expressed in JSON Schema."""
    errors: list[str] = []
    approval = action.get("approval", {})
    requires_approval = (
        action.get("risk_tier") in {"high", "critical"}
        or action.get("permission_tier") == "A4"
    )
    state = action.get("decision_state")
    if requires_approval and state in {"candidate", "needs_evidence", "proposed"}:
        if approval.get("state") != "pending":
            errors.append("high/critical risk or A4 proposals must remain pending approval")
    if requires_approval and state in {"approved", "in_progress", "verifying", "completed"}:
        if approval.get("state") != "approved":
            errors.append("consequential action requires approved state")
        if not approval.get("approver_id") or not approval.get("approved_at"):
            errors.append("consequential action requires approver identity and timestamp")
        if approval.get("target_version") != action.get("target_version"):
            errors.append("approval must bind to the exact target_version")
    if state == "completed" and not action.get("result_evidence"):
        errors.append("completed action requires result_evidence")
    if state in {"candidate", "needs_evidence", "proposed"} and approval.get("state") == "approved":
        errors.append("proposal intake cannot accept pre-approved action cards")
    if action.get("permission_tier") == "A4" and action.get("autonomy_mode") != "human_approved_external":
        errors.append("A4 requires human_approved_external autonomy_mode")
    if action.get("permission_tier") == "A0" and action.get("autonomy_mode") != "read_only":
        errors.append("A0 requires read_only autonomy_mode")
    return errors

def expect_invalid(name: str, validator: Draft202012Validator, instance: Any) -> None:
    found = errors_for(validator, instance)
    if not found:
        raise AssertionError(f"{name}: negative fixture unexpectedly passed")


def main() -> int:
    validators: dict[str, Draft202012Validator] = {}
    for name, schema_path in SCHEMAS.items():
        schema = load_json(schema_path)
        Draft202012Validator.check_schema(schema)
        validators[name] = Draft202012Validator(schema, format_checker=FormatChecker())

    examples = {name: load_json(path) for name, path in EXAMPLES.items()}
    for name, instance in examples.items():
        found = errors_for(validators[name], instance)
        if found:
            raise AssertionError(f"{name} example invalid: " + "; ".join(found))

    # Negative tests: invalid registry identifier, unsubstantiated knowledge record,
    # and an action card with no traceable evidence.
    bad_registry = copy.deepcopy(examples["standards"])
    bad_registry["organization"] = "UNKNOWN_AUTHORITY"
    expect_invalid("registry organization enum", validators["standards"], bad_registry)

    bad_knowledge = copy.deepcopy(examples["knowledge"])
    bad_knowledge["truth_state"] = "guaranteed"
    expect_invalid("knowledge truth_state enum", validators["knowledge"], bad_knowledge)

    bad_action = copy.deepcopy(examples["action"])
    bad_action["evidence_refs"] = []
    expect_invalid("action evidence requirement", validators["action"], bad_action)

    # Policy-level tests: high-risk work may be proposed, but not advanced without a
    # fresh approval bound to the exact target version.
    high_risk = copy.deepcopy(examples["action"])
    high_risk["risk_tier"] = "critical"
    high_risk["approval"]["state"] = "not_required"
    policy_errors = check_action_policy(high_risk)
    if not any("must remain pending" in error for error in policy_errors):
        raise AssertionError("critical-risk proposal without pending approval was accepted")

    pending_high_risk = copy.deepcopy(high_risk)
    pending_high_risk["approval"]["state"] = "pending"
    if check_action_policy(pending_high_risk):
        raise AssertionError("critical-risk proposal awaiting human approval was rejected")

    stale_approval = copy.deepcopy(pending_high_risk)
    stale_approval["permission_tier"] = "A4"
    stale_approval["autonomy_mode"] = "human_approved_external"
    stale_approval["decision_state"] = "in_progress"
    stale_approval["approval"] = {
        "state": "approved",
        "approver_id": "reviewer-example",
        "approved_at": "2026-11-24T10:00:00Z",
        "target_version": "different-target"
    }
    policy_errors = check_action_policy(stale_approval)
    if not any("exact target_version" in error for error in policy_errors):
        raise AssertionError("approval bound to a different target version was accepted")

    for name in SCHEMAS:
        print(f"PASS schema meta + example + negative fixture: {name}")
    print("PASS policy invariants: explicit approval, exact-version binding, completed evidence, permission/autonomy mapping")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # emit a useful CI failure message
        print(f"QQQ contract validation failed: {exc}", file=sys.stderr)
        raise SystemExit(1)

from __future__ import annotations

import copy

from _support import assert_invalid, assert_valid, check_action_policy, load_contract


def main() -> None:
    validator, example = load_contract("action")
    assert_valid(validator, example)

    no_evidence = copy.deepcopy(example)
    no_evidence["evidence_refs"] = []
    assert_invalid(validator, no_evidence)

    critical_without_pending = copy.deepcopy(example)
    critical_without_pending["risk_tier"] = "critical"
    assert_invalid(validator, critical_without_pending)

    preapproved_proposal = copy.deepcopy(example)
    preapproved_proposal["approval"]["state"] = "approved"
    errors = check_action_policy(preapproved_proposal)
    assert any("pre-approved" in item for item in errors), "pre-approved proposal was not rejected"

    stale_approval = copy.deepcopy(example)
    stale_approval.update({
        "risk_tier": "critical",
        "permission_tier": "A4",
        "autonomy_mode": "human_approved_external",
        "decision_state": "in_progress",
    })
    stale_approval["approval"] = {
        "state": "approved",
        "approver_id": "reviewer-example",
        "approved_at": "2026-11-24T10:00:00Z",
        "target_version": "different-target",
    }
    errors = check_action_policy(stale_approval)
    assert any("exact target_version" in item for item in errors), "stale version-bound approval was accepted"

    completed_without_evidence = copy.deepcopy(example)
    completed_without_evidence["decision_state"] = "completed"
    assert_invalid(validator, completed_without_evidence)

    print("PASS Action Card: schema, evidence, risk approval, pre-approval rejection and exact-version binding")


if __name__ == "__main__":
    main()

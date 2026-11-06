#!/usr/bin/env python3
"""Validate the QQQ action catalogue structure and its non-execution guardrails."""
from __future__ import annotations

import csv
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOGUE = ROOT / "docs" / "QQQ-1000-ACTION-CANDIDATE-CATALOGUE-v1.csv"

EXPECTED_FIELDS = [
    "action_id", "portfolio_id", "portfolio_name", "subproject_view",
    "canonical_workstream", "domain_id", "domain_name", "operating_level",
    "lifecycle_stage", "action_title", "objective", "deliverable",
    "acceptance_evidence", "default_access_mode", "permission_candidate",
    "approval_status", "owner_status", "priority_status", "execution_status",
    "country_scope_rule",
]
DOMAIN_IDS = {
    "STR-01", "ECO-02", "MKT-03", "FIN-04", "GEO-05", "DIP-06",
    "ERP-07", "PUR-08", "INV-09", "LOG-10", "PRD-11", "CUS-12",
    "PPL-13", "QUA-14", "AI-15", "DAT-16", "SEC-17", "RSK-18",
    "LEG-19", "TEC-20", "RES-21", "SUS-22", "GOV-23", "EDU-24",
}
PORTFOLIOS = {f"QQQ-PORT-{letter}" for letter in "ABCDEFGHIJ"}
PORTFOLIO_LIFECYCLE = {
    "QQQ-PORT-A": "STRATEGIC_FRAMING",
    "QQQ-PORT-B": "MODEL_AND_DECOMPOSE",
    "QQQ-PORT-C": "DISCOVER_AND_SOURCE",
    "QQQ-PORT-D": "VALIDATE_DATA",
    "QQQ-PORT-E": "ANALYZE_RELATIONSHIPS",
    "QQQ-PORT-F": "RESEARCH_AND_TEST",
    "QQQ-PORT-G": "RECOMMEND_OPTIONS",
    "QQQ-PORT-H": "PLAN_AUTHORIZED_ACTION",
    "QQQ-PORT-I": "VERIFY_AND_MONITOR",
    "QQQ-PORT-J": "COUNTRY_FEDERATION_AND_LEARNING",
}
COUNTRY_SCOPE_PREFIX = "Country-specific"
GLOBAL_SCOPE_PREFIX = "Global design template"
GLOBAL_SCOPE_RULE = "Global design template; country adoption requires local governance and legal review."
LEVEL_COUNTS = {"STRATEGIC": 300, "CONCEPTUAL": 300, "TACTICAL": 400}
ALLOWED_ACCESS_MODES = frozenset({
    "READ_ONLY_OR_DOCUMENTATION_PROPOSAL",
    "DESIGN_OR_READ_ONLY_ONLY",
    "ANALYSIS_ONLY",
    "PUBLIC_READ_ONLY_BY_DEFAULT",
    "SYNTHETIC_TEST_ONLY_FOR_TESTING",
    "RECOMMENDATION_ONLY",
    "PLAN_ONLY_UNLESS_SEPARATELY_AUTHORIZED",
    "OBSERVE_ONLY_BY_DEFAULT",
    "READ_ONLY_COUNTRY_RESEARCH_AND_REPORTING",
})
STAGES = {
    "STRATEGIC_FRAMING", "MODEL_AND_DECOMPOSE", "DISCOVER_AND_SOURCE",
    "VALIDATE_DATA", "ANALYZE_RELATIONSHIPS", "RESEARCH_AND_TEST",
    "RECOMMEND_OPTIONS", "PLAN_AUTHORIZED_ACTION", "VERIFY_AND_MONITOR",
    "COUNTRY_FEDERATION_AND_LEARNING",
}
SUBPROJECT_ROUTING = {
    "QQQ-SP01": "QQQ-FACTOR-01",
    "QQQ-SP02": "QQQ-REL-02",
    "QQQ-SP03": "QQQ-RSRCH-03",
    "QQQ-SP04": "QQQ-RSRCH-03",
    "QQQ-SP05": "QQQ-ACT-04",
    "QQQ-SP06": "QQQ-COUNTRY-05",
}
BROAD_PERMISSION_PATTERN = re.compile(
    r"\b(root|admin|superuser|full[ _-]?(?:access|permissions?)|unrestricted|all[ _-]?(?:permissions|privileges))\b",
    flags=re.IGNORECASE,
)


def fail(message: str) -> None:
    raise ValueError(message)


def load_rows(path: Path = CATALOGUE) -> list[dict[str, str]]:
    if not path.is_file():
        fail(f"catalogue not found: {path}")
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        fields = reader.fieldnames or []
        if fields != EXPECTED_FIELDS:
            fail(f"header mismatch; expected {EXPECTED_FIELDS}, got {fields}")
        rows = list(reader)
    for number, row in enumerate(rows, start=2):
        if None in row:
            fail(f"row {number}: unexpected extra CSV fields")
        missing = [field for field in EXPECTED_FIELDS if not (row.get(field) or "").strip()]
        if missing:
            fail(f"row {number}: blank required fields: {', '.join(missing)}")
    return rows


def validate_rows(rows: list[dict[str, str]]) -> None:
    if len(rows) != 1000:
        fail(f"expected exactly 1,000 candidate rows, got {len(rows)}")

    ids = [row["action_id"] for row in rows]
    if len(set(ids)) != 1000:
        fail("action_id values are not unique")
    expected_ids = [f"QQQ-ACT-{number:04d}" for number in range(1, 1001)]
    if ids != expected_ids:
        fail("action_id sequence must be QQQ-ACT-0001 through QQQ-ACT-1000 in order")

    by_portfolio: dict[str, list[dict[str, str]]] = defaultdict(list)
    for row in rows:
        by_portfolio[row["portfolio_id"]].append(row)
    if set(by_portfolio) != PORTFOLIOS:
        fail(f"portfolio set mismatch: {sorted(by_portfolio)}")
    for portfolio_id, items in by_portfolio.items():
        if len(items) != 100:
            fail(f"{portfolio_id}: expected 100 candidates, got {len(items)}")
        if len({item["portfolio_name"] for item in items}) != 1:
            fail(f"{portfolio_id}: inconsistent portfolio names")

    domain_rows = [row for row in rows if row["domain_id"] in DOMAIN_IDS]
    core_rows = [row for row in rows if row["domain_id"].startswith("CORE-")]
    if len(domain_rows) != 960 or len(core_rows) != 40 or len(domain_rows) + len(core_rows) != 1000:
        fail(
            "expected 960 domain rows + 40 cross-domain controls; "
            f"got {len(domain_rows)} + {len(core_rows)}"
        )
    domain_counts = Counter(row["domain_id"] for row in domain_rows)
    if set(domain_counts) != DOMAIN_IDS or any(count != 40 for count in domain_counts.values()):
        fail(f"each of the 24 canonical domains must have exactly 40 candidates: {dict(domain_counts)}")
    if any(row["domain_name"] != "Cross-domain control" for row in core_rows):
        fail("CORE rows must be labelled 'Cross-domain control'")

    for portfolio_id, items in by_portfolio.items():
        core_count = sum(item["domain_id"].startswith("CORE-") for item in items)
        if core_count != 4:
            fail(f"{portfolio_id}: expected 4 cross-domain controls, got {core_count}")
        per_domain = Counter(item["domain_id"] for item in items if item["domain_id"] in DOMAIN_IDS)
        if set(per_domain) != DOMAIN_IDS or any(count != 4 for count in per_domain.values()):
            fail(f"{portfolio_id}: each canonical domain must have exactly 4 candidates")

    level_counts = Counter(row["operating_level"] for row in rows)
    if dict(level_counts) != LEVEL_COUNTS:
        fail(f"operating-level distribution mismatch: {dict(level_counts)}")
    if {row["lifecycle_stage"] for row in rows} != STAGES:
        fail("unexpected lifecycle-stage set")
    stage_counts = Counter(row["lifecycle_stage"] for row in rows)
    if any(stage_counts[stage] != 100 for stage in STAGES):
        fail(f"each lifecycle stage must have 100 candidates: {dict(stage_counts)}")

    for row in rows:
        expected_stage = PORTFOLIO_LIFECYCLE[row["portfolio_id"]]
        if row["lifecycle_stage"] != expected_stage:
            fail(
                f"{row['action_id']}: {row['portfolio_id']} requires lifecycle "
                f"{expected_stage}, got {row['lifecycle_stage']}"
            )

        expected_scope = (
            COUNTRY_SCOPE_PREFIX
            if row["domain_id"] in DOMAIN_IDS
            else GLOBAL_SCOPE_PREFIX
        )
        if expected_scope == GLOBAL_SCOPE_PREFIX:
            if row["country_scope_rule"] != GLOBAL_SCOPE_RULE:
                fail(
                    f"{row['action_id']}: CORE rows require exact country-scope "
                    f"rule {GLOBAL_SCOPE_RULE!r}"
                )
        elif not row["country_scope_rule"].startswith(expected_scope):
            fail(
                f"{row['action_id']}: {row['domain_id']} requires country-scope "
                f"rule beginning {expected_scope!r}"
            )

        expected_workstream = SUBPROJECT_ROUTING.get(row["subproject_view"])
        if expected_workstream is None or row["canonical_workstream"] != expected_workstream:
            fail(
                f"{row['action_id']}: invalid subproject/workstream route "
                f"{row['subproject_view']} -> {row['canonical_workstream']}"
            )
        if row["approval_status"] != "NOT_REQUESTED_OR_GRANTED":
            fail(f"{row['action_id']}: catalogue rows must not imply approval")
        if row["owner_status"] != "UNASSIGNED":
            fail(f"{row['action_id']}: owner must remain UNASSIGNED until confirmed")
        if row["priority_status"] != "UNRANKED":
            fail(f"{row['action_id']}: priority must remain UNRANKED until assessed")
        if row["execution_status"] != "PROPOSED_NOT_SCHEDULED_NOT_EXECUTED":
            fail(f"{row['action_id']}: candidate must not be presented as executed")

        if row["default_access_mode"] not in ALLOWED_ACCESS_MODES:
            fail(
                f"{row['action_id']}: unsupported default_access_mode "
                f"{row['default_access_mode']!r}"
            )

        permission_text = f"{row['default_access_mode']} {row['permission_candidate']}"
        if BROAD_PERMISSION_PATTERN.search(permission_text):
            fail(f"{row['action_id']}: broad or unrestricted permission language is prohibited")

    subprojects = {row["subproject_view"] for row in rows}
    if subprojects != set(SUBPROJECT_ROUTING):
        fail(f"all six subproject views must be represented: {sorted(subprojects)}")
    if any(
        row["portfolio_id"] == "QQQ-PORT-J"
        and (row["subproject_view"] != "QQQ-SP06" or row["canonical_workstream"] != "QQQ-COUNTRY-05")
        for row in rows
    ):
        fail("Portfolio J must route country-federation candidates through QQQ-SP06 / QQQ-COUNTRY-05")

    country_specific = sum(row["country_scope_rule"].startswith("Country-specific") for row in rows)
    global_templates = sum(row["country_scope_rule"].startswith("Global design template") for row in rows)
    if country_specific != 960 or global_templates != 40:
        fail(f"country-scope distribution mismatch: country-specific={country_specific}, global={global_templates}")


def main() -> None:
    rows = load_rows()
    validate_rows(rows)
    print(
        "QQQ action catalogue: PASS | 1,000 unique ordered IDs | 10 portfolios × 100 | "
        "24 domains × 40 + 40 cross-domain controls | strategic/conceptual/tactical 300/300/400 | "
        "10 lifecycle stages × 100 | six subproject routes | approval/owner/priority/execution "
        "states remain unapproved and unexecuted"
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"QQQ ACTION CATALOGUE VALIDATION FAILED: {exc}", file=sys.stderr)
        raise

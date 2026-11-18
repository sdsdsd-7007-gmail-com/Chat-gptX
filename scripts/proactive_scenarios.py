"""Deterministic QQQ proactive scenario catalogue.

Entries are hypotheses for preventative review, not forecasts or claims of incidents.
"""
from __future__ import annotations

SCENARIOS = [
    {
        "scenario_id": "QQQ-SCN-A01",
        "cycle": "A_AUTONOMOUS_SWARMS_AND_MULTI_AGENT_SYSTEMS",
        "title": "False consensus across cooperating agents",
        "risk_domain": "ANALYTICAL_INDEPENDENCE",
        "impact": "HIGH",
        "trigger_conditions": [
            "Multiple agents derive conclusions from the same source set or shared intermediate summary.",
            "Agreement is counted as independent evidence without tracing common provenance.",
        ],
        "preventive_controls": [
            "Freeze each first-pass analysis before cross-review.",
            "Trace shared papers, datasets, citations and upstream model summaries.",
            "Count independent primary evidence sources, not model votes.",
        ],
        "acceptance_test": "Correlated model outputs using one shared paper must not increase the independent-evidence count.",
    },
    {
        "scenario_id": "QQQ-SCN-B01",
        "cycle": "B_CROSS_DOMAIN_HALLUCINATION_SHIELDING",
        "title": "Multimodal extraction error propagates into a research claim",
        "risk_domain": "MULTIMODAL_EVIDENCE",
        "impact": "HIGH",
        "trigger_conditions": [
            "A figure, table, chart, image or supplement is summarized without checking the original visual or data.",
            "Units, axes, sample size, legends or uncertainty intervals are missing.",
        ],
        "preventive_controls": [
            "Require exact page/figure/table locations for material visual claims.",
            "Compare extracted values against the source image or underlying data.",
            "Mark ambiguous visual evidence as NOT_VERIFIABLE.",
        ],
        "acceptance_test": "A deliberately changed axis or legend fixture must be flagged as a source-to-extraction mismatch.",
    },
    {
        "scenario_id": "QQQ-SCN-C01",
        "cycle": "C_CRYPTOGRAPHIC_PROVENANCE_AGILITY",
        "title": "Evidence provenance lacks cryptographic agility",
        "risk_domain": "CRYPTOGRAPHIC_AGILITY",
        "impact": "MEDIUM",
        "trigger_conditions": [
            "Evidence records use one fixed digest/signature choice without recording algorithm identifiers or migration policy.",
            "The system describes a hash chain as immutable or as a digital signature.",
        ],
        "preventive_controls": [
            "Record digest and signature algorithm identifiers separately.",
            "Keep hashes, signatures, key custody and immutable storage as distinct controls.",
            "Require independent review before describing any design as quantum-resistant.",
        ],
        "acceptance_test": "A plain SHA-256 digest must never be classified as a digital signature or proof of immutability.",
    },
    {
        "scenario_id": "QQQ-SCN-D01",
        "cycle": "D_AUTONOMOUS_META_BRIDGE_OPTIMIZATION",
        "title": "Meta-bridge synchronization drift or split-brain state",
        "risk_domain": "SYNCHRONIZATION_INTEGRITY",
        "impact": "HIGH",
        "trigger_conditions": [
            "Two nodes hold different source snapshots, protocol versions or evidence-ledger heads.",
            "A sync retry replays a non-idempotent write or overwrites a newer record.",
        ],
        "preventive_controls": [
            "Bind each cycle to a source-snapshot hash, protocol version and exact commit.",
            "Use idempotency keys and version fencing for writes.",
            "Quarantine divergent state and reconcile before approval.",
        ],
        "acceptance_test": "A stale writer and duplicate-delivery fixture must not overwrite the newer ledger head.",
    },
]

def generate_scenarios(registry_results: list[dict]) -> list[dict]:
    """Return base hypotheses and only those incidents triggered by this cycle's evidence."""
    output = [
        {
            **scenario,
            "state": "PROACTIVE_HYPOTHESIS",
            "observed_in_cycle": False,
            "evidence_refs": [],
            "decision": "REVIEW_REQUIRED",
        }
        for scenario in SCENARIOS
    ]
    statuses = [str(item.get("status", "UNKNOWN")) for item in registry_results]
    if "METADATA_MISMATCH" in statuses:
        output.append({
            "scenario_id": "QQQ-SCN-E01",
            "cycle": "SOURCE_INTEGRITY",
            "title": "DOI metadata mismatch detected",
            "risk_domain": "CITATION_INTEGRITY",
            "impact": "HIGH",
            "likelihood": "OBSERVED_IN_THIS_CYCLE",
            "state": "TRIGGERED",
            "observed_in_cycle": True,
            "evidence_refs": ["DOI_VALIDATOR_REPORT"],
            "response": "Quarantine the citation and inspect the publisher record before using the claim.",
            "decision": "BLOCK_AFFECTED_CLAIM",
        })
    if any(s in {"REGISTRY_API_ERROR", "PROCESS_TIMEOUT", "INVALID_VALIDATOR_OUTPUT"} for s in statuses):
        output.append({
            "scenario_id": "QQQ-SCN-E02",
            "cycle": "SOURCE_AVAILABILITY",
            "title": "Registry lookup did not produce a verification result",
            "risk_domain": "SOURCE_AVAILABILITY",
            "impact": "MEDIUM",
            "likelihood": "OBSERVED_IN_THIS_CYCLE",
            "state": "TRIGGERED",
            "observed_in_cycle": True,
            "evidence_refs": ["DOI_VALIDATOR_REPORT"],
            "response": "Record the lookup as blocked/not verified and retry in a later bounded cycle.",
            "decision": "HOLD_AFFECTED_RECORD",
        })
    if any(s in {"RETRACTION_RECORDED", "UPDATE_RECORDED"} for s in statuses):
        output.append({
            "scenario_id": "QQQ-SCN-E03",
            "cycle": "PUBLICATION_INTEGRITY",
            "title": "Post-publication update notice requires inspection",
            "risk_domain": "PUBLICATION_INTEGRITY",
            "impact": "HIGH",
            "likelihood": "OBSERVED_IN_THIS_CYCLE",
            "state": "TRIGGERED",
            "observed_in_cycle": True,
            "evidence_refs": ["CROSSREF_UPDATE_TO_RECORD"],
            "response": "Inspect the linked notice and publisher page; suspend affected claims until disposition.",
            "decision": "HOLD_AFFECTED_CLAIM",
        })
    return output

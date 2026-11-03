# QZ v114.1 — Research Expansion & Control Design
**Review date:** 2026-11-01  
**Parent concept:** QZ v114.0 / Omniversal Hyper-Nexus  
**Baseline retained:** Dropbox v121.0 assurance pack  
**Status:** RESEARCH / DESIGN — proposed, not deployed  
**Release posture:** PRODUCTION HOLD

## Executive decision
Advance v114.0 with three evidence-backed workstreams: Agent Control Plane, Cryptographic Visibility & PQC Readiness, and Workflow Supply-Chain Assurance. These are design candidates, not installed integrations. Keep the existing v121.0 baseline unchanged; version v114.1 is a research increment, not a replacement or production release.

## 1. New subprojects and engines

### A. QZ Agent Control Plane (QZ-ACP)
**Purpose:** make every tool-using agent inspectable, attributable and controllable at runtime.

Submodules:
- Agent Identity Registry: stable agent/workload identity, human initiator, owner, model/version and environment.
- Delegation & Capability Broker: short-lived, task-scoped permissions; attenuate delegated authority; no standing privilege while idle.
- Deterministic Policy Decision Point: authorize exact action/resource/environment/scope; separate policy from model-generated reasoning.
- Runtime Control Hooks: inspect tool calls, inputs/outputs, privilege changes, scope drift, timeouts and budget exhaustion.
- Human Approval Gateway: require independent approval for sensitive or irreversible actions; bind approval to exact proposal digest, environment, expiry and one-time use.
- Evidence & Audit Ledger: timestamped provenance, decision ID, policy version, tool, outcome and evidence reference; redact secrets and unnecessary personal data.

Minimum rules:
1. Model output is a proposal, never an authorization token.
2. Default deny when identity, policy, approval or evidence cannot be verified.
3. Least privilege, task-bound scope, short expiry and revocation.
4. Separate requester, implementer and independent reviewer for critical changes.
5. Bound retries, tool count, runtime, data scope and output size.
6. Untrusted web pages, tickets, comments and files are data, not instructions.
7. Preserve immutable decision evidence; missing telemetry is UNKNOWN.

**Acceptance tests proposed:** forged identity, expired/revoked delegation, self-approval, changed proposal after approval, wrong environment/resource, replay, prompt injection, tool overreach, dependency outage/fail-closed, audit redaction, and recovery after partial failure. These are not run.

### B. QZ Cryptographic Visibility & PQC Readiness (QZ-CVPR)
**Purpose:** discover cryptographic dependencies before selecting migration work.

Submodules:
- Cryptographic Asset Inventory: protocol, algorithm, library, product, endpoint, certificate metadata, owner, data sensitivity and retention horizon.
- CBOM Register: cryptographic bill of materials linked to software/component versions.
- Crypto Agility Assessment: identify algorithm coupling, protocol constraints, vendor dependencies and upgrade paths.
- Interoperability & Benchmark Lab: compare supported implementations in isolated test environments.
- Migration Prioritization: rank by exposure, data lifetime, criticality, dependency readiness and operational cost.

Rules:
- Never store private keys, passwords or raw secret material in the inventory.
- Record metadata and references to approved secret/key management systems only.
- Do not invent or implement a custom cipher.
- Do not claim Dropbox or any external provider is PQC-enabled without provider evidence.
- Prefer standards and validated implementations; require vendor compatibility and independent cryptographic review before migration.

**Initial deliverable:** an empty, privacy-safe inventory schema and owner-approved discovery plan. No cryptographic scan or migration has been performed.

### C. QZ Workflow Supply-Chain Assurance (QZ-WSA)
**Purpose:** make CI inputs reviewable and reproducible.

Submodules:
- Workflow Inventory: default and active branches, workflow files, local actions, third-party actions, reusable workflows and containers.
- Action Pinning: verified full commit SHA for actions when no supported lockfile provides coverage.
- Lockfile Coverage Review: explicitly check what the selected lock tool covers and what it omits.
- Provenance & Attestation: preserve source commit, workflow run, artifact digest and build provenance where supported.
- PR Gate: exact-head checks, independent review and protected-branch policy.

### Reproducible workflow audit snapshot

**Audited commit:** `39fcf500463788908bf1cd07ff669234f8286451`.

At that exact commit, the repository `.github/workflows/` directory listing returned one workflow file in the inspected tree: `.github/workflows/qz-docs-validation.yml`. It pins `actions/checkout` to `3d3c42e5aac5ba805825da76410c181273ba90b1` and sets `persist-credentials: false`. The earlier blanket statement that the QZ validation workflows use mutable `actions/checkout@v7` / `actions/setup-node@v7` references, and the unenumerated “four workflow files” scope, are superseded and must not be relied on.

This is a commit-scoped observation, not a complete audit of every branch or future workflow. Other branches, later commits, reusable workflows and external actions remain outside this snapshot unless separately enumerated and checked. Branch protection/ruleset enforcement remains NOT VERIFIED and requires owner/admin confirmation.

Do not modify action references until each replacement SHA is verified against the intended upstream repository and independently reviewed. A lockfile does not prove action code is safe; it records which code is run.

## 2. Integration architecture

```text
User / human initiator
        |
        v
Agent Identity Registry ---- Delegation & Capability Broker
        |                                  |
        +----------> Deterministic Policy Decision Point
                                      |
                                      v
                              Runtime Control Hooks
                                      |
                     +----------------+----------------+
                     |                                 |
               Read-only tools                  Bounded action
                     |                                 |
                     +----------> Evidence Ledger <----+
                                      |
                           Independent verification
                                      |
                            Human release decision

Workflow source --> SHA/lock review --> CI --> provenance/attestation
Cryptographic assets --> CBOM --> risk ranking --> interoperability lab
```

Integration boundary rules:
- Use documented connector scopes and service identities; do not share broad personal tokens.
- Use read-only access for discovery and initial pilots.
- No direct agent-to-agent trust; all inter-agent delegation passes through the policy boundary.
- Treat Dropbox as a document/evidence store, not an assumed distributed consensus system.
- Synchronization means versioned reconciliation with conflict detection and recovery evidence, not a promise of zero delay or zero loss.

## 3. Proposed strategic partnerships and standards alignment

| Partner / standard | Candidate value | Next safe action | Status |
|---|---|---|---|
| NIST NCCoE PQC Migration project | Inventory and interoperability practices | Adopt its discovery questions and asset fields | RESEARCHED |
| OWASP Agent Control Standard | Inspectability, traceability and runtime control hooks | Map ACS concepts to QZ-ACP controls | RESEARCHED |
| GitHub Actions security guidance | SHA pinning, lockfiles, artifact attestations | Verify repo policy capability and lockfile coverage | RESEARCHED |
| OpenSSF / SLSA ecosystem | Software provenance and build integrity | Evaluate attestation compatibility for artifacts | PROPOSED |
| Cloud / identity provider | Short-lived workload identity and scoped authorization | Inventory existing provider capabilities; no credentials exchanged | NOT ASSESSED |
| Odoo | Operational process data and replenishment use case | Define read-only synthetic pilot and data owner | PROPOSED |

No partnership, vendor agreement, connector, account permission or production integration is claimed as established.

## 4. Delivery sequence and exit criteria

| Stage | Work | Exit evidence | Status |
|---|---|---|---|
| 0 — Governance | Branch rules, owner/reviewer assignment, PR CI baseline | Exported ruleset evidence, named owners, exact-head checks | OPEN |
| 1 — Design | QZ-ACP, QZ-CVPR and QZ-WSA schemas/threat models | Independent design review and disposition | PROPOSED |
| 2 — Offline tests | Synthetic identity, policy, replay, injection, crypto inventory and workflow fixtures | Raw logs, build SHA, expected/actual, independent witness | NOT RUN |
| 3 — Read-only pilot | One source brief, one workflow inventory, one CBOM sample | Provenance, quality, freshness, latency and error data | NOT STARTED |
| 4 — Authorized staging | Failure, recovery, rollback, idempotency and access tests | Staging sign-off and recovery evidence | NOT AUTHORIZED |
| 5 — Release review | Benefits, residual risk, controls and operational readiness | Separate human release decision | HOLD |

## 5. KPI and graph contract

| KPI | Definition | Required evidence | Current status |
|---|---|---|---|
| Agent action authorization rate | Authorized tool calls / all attempted calls | Decision ledger and complete denominator | NOT CONNECTED |
| Unauthorized side effects | Actions completed without valid authorization | Negative-test logs and runtime ledger | NOT RUN |
| Approval integrity | Valid approvals bound to exact proposal and scope | Signed approval evidence and replay store | NOT VERIFIED |
| Evidence traceability | Critical claims with source and observation metadata / all critical claims | Claim-source register | PARTIAL / BASELINE ONLY |
| Crypto inventory coverage | In-scope systems with complete crypto metadata / all in-scope systems | Approved asset inventory and owner sign-off | NOT STARTED |
| Workflow immutability coverage | External actions pinned/locked with verified source / all external actions | Workflow inventory and lock verification | PARTIAL |
| CI duration | Workflow wall time per exact run | Run IDs, timestamps, outcome | CI DATA ONLY |
| Application p50/p95/p99 | End-to-end application duration percentiles | Timestamped comparable application events | NOT CONNECTED |
| Recovery objective | Measured restore duration and data loss | Authorized staging restore drill | NOT RUN |
| Benefit realization | Verified outcome change vs baseline | Pre-registered method and denominator | NOT CONNECTED |

Required visualizations:
1. Workflow duration by run and outcome (CI only).
2. Milestone completion vs elapsed time (actual dates only; planned dates visibly distinct).
3. Agent authorization decisions by allow/deny/block and reason.
4. Crypto inventory coverage by system/domain and discovery freshness.
5. Workflow SHA/lock coverage with explicit excluded dependency classes.
6. Test status: proposed, executed, passed, failed, blocked, waived.
7. Application latency percentiles only after comparable runtime events exist.

Do not chart missing data as zero, merge unlike workloads, or call a planned milestone complete. Do not use CI duration as a proxy for application performance.

## 6. Research sources
- NIST Agent Identity Management design tenets: https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems
- NIST Agent Identity Foundation: https://www.nist.gov/blogs/cybersecurity-insights/back-future-why-agentic-ai-needs-strong-identity-foundation
- OWASP Agent Control Standard (1 Sep 2026): https://genai.owasp.org/resource/agent-control-standard-acs/
- OWASP announcement and 2026 GenAI Top 10: https://genai.owasp.org/2026/09/01/owasp-genai-security-project-unveils-2026-top-10-for-llm-applications-new-agent-control-standard-and-sponsors-as-community-tops-30000-members/
- GitHub secure use: https://docs.github.com/en/actions/reference/security/secure-use
- GitHub workflow dependency lockfiles: https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles
- GitHub Actions security and artifact attestations: https://docs.github.com/en/actions/how-tos/secure-your-work
- NIST NCCoE PQC migration FAQ and inventory guidance: https://pages.nist.gov/nccoe-migration-post-quantum-cryptography/
- NIST IR 8547: https://csrc.nist.gov/pubs/ir/8547/final

## 7. Version and change control
- v114.0: concept and architecture baseline.
- v114.1: research expansion and control-design increment (this document).
- v121.0: existing Dropbox assurance pack retained as separate current baseline.
- No baseline overwritten. No production configuration changed.
- Each future change must include owner, reviewer, source evidence, exact commit, acceptance tests, status, rollback path and graph/data impact.

## 8. Decision
Proceed with Stage 0 governance closure, then Stage 1 design review. Do not install new agent frameworks, perform live cryptographic scans, alter workflows, connect production data or enable write actions until scope, owner, reviewer and environment are approved. Production remains HOLD.

# Project Q & Z — ASSD Foundation

feature/qz-hardening-recommendations
This repository contains a small, dependency-free foundation for validating telemetry events before they can be considered by the Project QZ master register, plus proposed QQQ architecture, study and integration documentation.

## Implementation baseline
- Versioned telemetry contract: `schemas/telemetry-event.v1.schema.json`
- Fail-closed validator: `src/validate-event.mjs`
- Automated tests: `test/validate-event.test.mjs`
- CI test workflow: `.github/workflows/qz-validation.yml`
- QQQ multi-AI governance schemas: `schemas/*-v1.schema.json`
- Provider example configuration: `config/ai-providers.example.json`
- QGS control registry baseline: `data/control-registry.v1.json`
- Fail-closed QGS autopilot gate and tamper-evident audit helper: `src/qqq-governance-gate.mjs`
- QGS gate tests: `test/qqq-governance-gate.test.mjs`
- Bounded JSON canonicalization utility using RFC 8785 JCS serialization rules: `src/qqq-canonical-json.mjs`
- AI output gateway attestation verifier: `src/qqq-ai-attestation.mjs`
- AI attestation to Evidence Ledger adapter: `src/qqq-ai-evidence-adapter.mjs`
- AI output attestation contract: `schemas/ai-output-attestation.v1.schema.json`
- AI attestation security tests: `test/qqq-ai-attestation.test.mjs`
- AI evidence adapter tests: `test/qqq-ai-evidence-adapter.test.mjs`
- JCS regression tests: `test/qqq-canonical-json.test.mjs`

## QQQ architecture & sub-project documentation
- [QQQ Master Framework v53.0](docs/QQQ-MASTER-FRAMEWORK-v53.md)
- [QQQ-Mega-Engine v53.2 Master Inventory](docs/QQQ-MEGA-ENGINE-v53.2-MASTER-INVENTORY.md)
- [QQQ-SP1 Integration Vanguard Charter](docs/QQQ-SP1-CHARTER.md)
- [QQQ-SP1 Dashboard Verification Notes](docs/QQQ-SP1-DASHBOARD.md)
- [QQQ Master Sovereign Final Report](docs/QQQ-MASTER-SOVEREIGN-FINAL-REPORT.md)
- [Online Operations Matrix](docs/ONLINE-OPERATIONS-MATRIX.md)
- [Validation Hardening Plan](docs/VALIDATION-HARDENING-PLAN.md)
- [Autopilot Engine Protocol](docs/AUTOPILOT-ENGINE-PROTOCOL.md)
- [QQQ Next-Cycle Steering Charter](docs/QQQ-ISP-NEXT-CYCLE-CHARTER.md)
- [Intelligence + Recommendation Engine Contract](docs/QQQ-INTELLIGENCE-AND-RECOMMENDATION-ENGINES.md)
- [Multi-AI Governance Architecture: ChatGPT + Gemini](docs/QQQ-MULTI-AI-GOVERNANCE-ARCHITECTURE.md)
- [QGS Governance Gate — Autopilot Integration](docs/QQQ-QGS-AUTOPILOT-INTEGRATION.md)
- [QQQ AI Output Attestation Contract](docs/QQQ-AI-OUTPUT-ATTESTATION.md)

## Study & Knowledge Assimilation
- [QQQ-Study & Knowledge Assimilation Core](docs/QQQ-STUDY-KNOWLEDGE-CORE.md)
- [QQQ-ISP-JassimSultan-Leadership Project](docs/QQQ-ISP-JASSIMSULTAN-LEADERSHIP.md)
- [First Strategic Thinking Executive Synthesis](docs/QQQ-JS-ST-01-EXECUTIVE-SYNTHESIS.md)
- [Second Synthesis: Historical Change & Societal Renewal](docs/QQQ-JS-HL-02-HISTORICAL-LAWS-SYNTHESIS.md)

The Jassim Sultan study project uses official author descriptions and published contents as its initial evidence base. The syntheses are original study notes, not substitutes for the books; full chapter-by-chapter study and reconciliation of the complete book/programme catalogue remain in progress.

## Intelligence & recommendation cycle
The Next-Cycle design separates an evidence-based Intelligence Engine (all analysis phases and report) from a Recommendation Engine (options, priority, risk, acceptance criteria and rollback), followed by a bounded next-cycle decision. The dashboard's local cycle simulator does not fetch live sources, call external APIs or execute recommendations.

## NextGen AI project family
- [NextGen AI Ecosystem](docs/QQQ-SP-NEXTGEN-AI-ECOSYSTEM.md)
- [Gemini](docs/QQQ-SP-Gemini.md)
- [ChatGPT / OpenAI](docs/QQQ-SP-ChatGPT.md)
- [WebVerse](docs/QQQ-SP-WebVerse.md)
- [NextGenAI Observatory](docs/QQQ-SP-NextGenAI.md)
- [Cross-Platform AI Comparative Evaluation](docs/QQQ-SP-AI-COMPARATIVE-EVALUATION.md)

## Requirements & local checks

This branch introduces a small, dependency-free foundation for validating telemetry events before they can be considered by the Project QZ master register.

## Scope
- Versioned telemetry contract: schemas/telemetry-event.v1.schema.json
- Fail-closed validator: src/validate-event.mjs
- Automated tests: test/validate-event.test.mjs
- CI test workflow: .github/workflows/qz-validation.yml
- Governed study/update engine: src/assd-autopilot.mjs
- MCU, CERE, ARRE and IPSU evaluators: src/engines/subengines.mjs
- Example tuning config: config/assd-engine-config.example.json
- Engine governance: docs/ASSD-AUTOPILOT.md

This is a starter implementation, not a deployed telemetry service. It does not connect to production systems, write to a master register, route to a backup channel, or execute autonomous actions.

## Requirements
main
Node.js 24.x LTS is the CI target. No third-party runtime dependencies are required for the telemetry validator. The QQQ JSON Schema CI check installs the pinned Python `jsonschema` validation package.

Run tests:
```sh
node --test
```

Validate one JSON event:
```sh
node src/validate-event.mjs < event.json
```

Validate QQQ schemas and fixtures:
```sh
python -m pip install 'jsonschema[format-nongpl]==4.25.1'
python scripts/validate-json-schemas.py
```

feature/qz-hardening-recommendations
Exit code 0 means valid; exit code 1 means invalid event or invalid JSON. The validator emits a compact JSON result. Do not send secrets, credentials or unnecessary personal data in telemetry.

## ASSD autopilot study cycle
Use `runStudyCycle(study, config)` to validate study metadata, evaluate MCU/CERE/ARRE/IPSU signals, and create a proposal only when evidence, confidence and subengine gates pass. `applyApprovedEngineUpdate(config, proposal, approval)` applies an allowlisted config adjustment only after a separate reviewer approves the exact proposal and version. See docs/ASSD-AUTOPILOT.md.

The autopilot does not rewrite its own source code or bypass safety/compliance gates. It proposes bounded configuration changes; it does not auto-approve or deploy them.

## Validate one JSON event
Run: `node src/validate-event.mjs < event.json`
main

## Evidence and production gate
This is a starter implementation and documentation/prototype workspace, not a deployed telemetry or autonomous service. Repository documents and a local dashboard do not themselves connect to cloud storage, Dropbox, Odoo, Gemini, ChatGPT, disaster feeds or production systems. A scheduled review is not a 24/7 live agent.

Live status remains **UNKNOWN** unless a current, direct health check and fresh heartbeat prove otherwise. Production remains **HOLD / NOT APPROVED** until accountable owners and independent reviewers are assigned, permissions are reviewed, current-head CI and staging tests pass, backup/restore and rollback are demonstrated, live telemetry is connected and verified, and an authorized approver signs off.

Financial impact must be classified as forecast, estimated, attributed or realized. A value must not be described as realized unless reconciled to an approved source of record. Do not claim zero latency, zero risk, 100% accuracy, complete web coverage or a cryptographic certification without a defined method and reproducible evidence.


## Mandatory governance pipeline
- [QQQ mandatory governance pipeline](docs/QQQ-MANDATORY-GOVERNANCE-PIPELINE.md)
- [QGS autopilot integration](docs/QQQ-QGS-AUTOPILOT-INTEGRATION.md)
- Implementation: `src/qqq-governed-pipeline.mjs`
- Tests: `test/qqq-governed-pipeline.test.mjs`

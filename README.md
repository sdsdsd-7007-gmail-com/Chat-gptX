# Project Q & Z — ASSD Foundation

feature/qz-hardening-recommendations
This repository contains a small, dependency-free foundation for validating telemetry events before they can be considered by the Project QZ master register, plus proposed QQQ architecture, study and integration documentation.

## Implementation baseline
- Versioned telemetry contract: `schemas/telemetry-event.v1.schema.json`
- Fail-closed validator: `src/validate-event.mjs`
- Automated tests: `test/validate-event.test.mjs`
- CI test workflow: `.github/workflows/qz-validation.yml`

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
- [QQQ Multi-Standards Engineering Architecture](docs/QQQ-STANDARDS-ENGINEERING-ARCHITECTURE.md)
- [QQQ Ω∞ Seed-to-Tree, Knowledge DNA & NOW Architecture](docs/QQQ-OMEGA-GROWTH-NOW-ARCHITECTURE.md)
- [QQQ Automation Authorization Guardrails](docs/QQQ-AUTOMATION-AUTHORIZATION-GUARDRAILS.md)
- [Federated Standards Registry v1 JSON Schema](schemas/standards-registry-record.v1.schema.json)
- [Example W3C Standards Registry Record](examples/standards-registry-record.example.json)
- [W3C Standards & Web Engineering](docs/QQQ-SP-W3C-STANDARDS-ENGINEERING.md)
- [WHATWG Web Platform Engineering](docs/QQQ-SP-WHATWG-WEB-PLATFORM.md)
- [IETF Internet Protocols & Interoperability](docs/QQQ-SP-IETF-INTERNET-PROTOCOLS.md)
- [Ecma ECMAScript & Runtime Engineering](docs/QQQ-SP-ECMA-LANGUAGE-RUNTIME.md)
- [ISO/IEC International IT Standards](docs/QQQ-SP-ISO-IEC-TECHNOLOGY-STANDARDS.md)
- [OASIS Open Technical Standards](docs/QQQ-SP-OASIS-OPEN-STANDARDS.md)

## Adaptive Intelligence & Country Programme Mesh
- [QQQ Adaptive Intelligence Mesh (Q-AIM)](docs/QQQ-ADAPTIVE-INTELLIGENCE-MESH.md)
- [QQQ Country Programme Mesh](docs/QQQ-COUNTRY-PROGRAMME-MESH.md)

## CI Runner Diagnosis
- [GitHub Actions Runner Failure — Evidence & Triage](docs/QQQ-GITHUB-ACTIONS-RUNNER-TRIAGE.md)

## Cloud Autopilot & Staging Infrastructure
- [QQQ Cloud Autopilot — Proposal Intake Staging](docs/QQQ-CLOUD-AUTOPILOT-STAGING.md)
- [Applied Supabase Proposal Intake SQL Snapshot](infra/supabase/qqq_autopilot_proposal_intake.sql)
- [RLS and policy hardening migration v2](infra/supabase/qqq_proposal_intake_service_role_only_v2.sql)
- [Authenticated-owner policy migration v3](infra/supabase/qqq_proposal_intake_authenticated_owner_read_policy_v3.sql)
- [Service-role-only RLS policy migration v4](infra/supabase/qqq_proposal_intake_service_policy_v4.sql)
- [QQQ Proposal Intake Edge Function](supabase/functions/qqq-autopilot-proposals/index.ts)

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
Node.js 24.x LTS is the CI target. No third-party runtime dependencies are required.

Run tests:
```sh
node --test
```

Validate one JSON event:
```sh
node src/validate-event.mjs < event.json
```

Exit code 0 means valid; exit code 1 means invalid event or invalid JSON. The validator emits a compact JSON result. Do not send secrets, credentials or unnecessary personal data in telemetry.

## ASSD autopilot study cycle
Use `runStudyCycle(study, config)` to validate study metadata, evaluate MCU/CERE/ARRE/IPSU signals, and create a proposal only when evidence, confidence and subengine gates pass. `applyApprovedEngineUpdate(config, proposal, approval)` applies an allowlisted config adjustment only after a separate reviewer approves the exact proposal and version. See docs/ASSD-AUTOPILOT.md.

The autopilot does not rewrite its own source code or bypass safety/compliance gates. It proposes bounded configuration changes; it does not auto-approve or deploy them.

## Validate one JSON event
Run: `node src/validate-event.mjs < event.json>`

## Evidence and production gate
This is a starter implementation and documentation/prototype workspace, not a deployed telemetry or autonomous service. Repository documents and a local dashboard do not themselves connect to cloud storage, Dropbox, Odoo, Gemini, ChatGPT, disaster feeds or production systems. A scheduled review is not a 24/7 live agent.

Live status remains **UNKNOWN** unless a current, direct health check and fresh heartbeat prove otherwise. Production remains **HOLD / NOT APPROVED** until accountable owners and independent reviewers are assigned, permissions are reviewed, current-head CI and staging tests pass, backup/restore and rollback are demonstrated, live telemetry is connected and verified, and an authorized approver signs off.

Financial impact must be classified as forecast, estimated, attributed or realized. A value must not be described as realized unless reconciled to an approved source of record. Do not claim zero latency, zero risk, 100% accuracy, complete web coverage or a cryptographic certification without a defined method and reproducible evidence.


## Cloud Autopilot & CI Portability
- [QQQ Cloud Autopilot — Supabase Staging](docs/QQQ-CLOUD-AUTOPILOT-STAGING.md)
- [Proposal Intake Migration](infra/supabase/qqq_autopilot_proposal_intake.sql)
- [Daily Assurance Cron Migration](infra/supabase/qqq_autopilot_daily_assurance_v1.sql)
- [QQQ Proposal Intake Edge Function](supabase/functions/qqq-autopilot-proposals/index.ts)
- [GitHub Actions Runner Triage](docs/QQQ-GITHUB-ACTIONS-RUNNER-TRIAGE.md)
- [CircleCI Smarter Testing Configuration](.circleci/config.yml)
- [CircleCI Test Suite Definition](.circleci/test-suites.yml)
- [QQQ Contract Test Atoms](tests/contract)
- [pg_jsonschema activation migration](infra/supabase/qqq_enable_pg_jsonschema_contract_validation_v1.sql)
- [Action Card database schema guard](infra/supabase/qqq_action_card_database_schema_guard_v1.sql)
- [Daily assurance cron migration](infra/supabase/qqq_autopilot_daily_assurance_v1.sql)
- [Contract test atoms](tests/contract/)
- [CircleCI runner test-atom harness](scripts/run_contract_test_atom.py)


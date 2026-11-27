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
- [QQQ Smart Autopilot Factory — Temporal Specialist System](docs/QQQ-SMART-AUTOPILOT-FACTORY.md)
- [QQQ Smart Autopilot Orchestrator — Evidence-Gated Runtime Core](docs/QQQ-SMART-AUTOPILOT-ORCHESTRATOR.md)
- [QQQ Next-Cycle Steering Charter](docs/QQQ-ISP-NEXT-CYCLE-CHARTER.md)
- [Intelligence + Recommendation Engine Contract](docs/QQQ-INTELLIGENCE-AND-RECOMMENDATION-ENGINES.md)

## Smart-A Ultra cloud intelligence
- [QQQ Smart-A Ultra — Governed Cloud Intelligence Architecture](docs/QQQ-SMART-A-ULTRA-CLOUD-INTELLIGENCE-ARCHITECTURE.md)
- [Cloud intelligence configuration example](config/qqq-cloud-intelligence.example.json)
- [Cloud intelligence configuration schema](schemas/qqq-cloud-intelligence-architecture.v1.schema.json)

The architecture is a proposal, not a deployment. Gemini, Microsoft Foundry and OpenAI remain separately evaluated provider candidates. Google Cloud Run is the proposed low-operations pilot host; provisioning, billing, API access, live integrations and production use remain disabled pending owner, cost, identity, security and release gates. The Copilot shared conversation still requires an accessible owner-provided export or text before it can be reconciled.

## QQQ Ω Meta-Intelligence + Wisdom Governance
- [Meta-Intelligence Layer Governance, KPI Catalogue and DAX Patterns](docs/QQQ-META-INTELLIGENCE-LAYER-GOVERNANCE.md)
- [Intelligence Depth + Wisdom Governance Architecture](docs/QQQ-INTELLIGENCE-DEPTH-AND-WISDOM-GOVERNANCE.md)
- [PostgreSQL reference data model](sql/qqq-meta-intelligence-governance.v1.sql) — reference DDL only; not executed.
- [Fillable 19-layer CSV governance matrix](templates/qqq-meta-intelligence-matrix.v1.csv)
- [JSON Schema for matrix exchange](schemas/qqq-meta-intelligence-matrix.v1.schema.json)

The L0–L18 lifecycle remains intact. The Intelligence Fabric (I0–I10) deepens sensing, evidence, context, causal, temporal, predictive, scenario, adversarial, collective and meta-evaluation capabilities. The Wisdom Governance Plane (W0–W9) applies purpose, truth, rights, justice, safety, proportionality, stewardship, accountability, reversibility and humility checks across the lifecycle. Hard constraints apply before optimization; no composite wisdom score can override a failed gate. These are logical modules, not 30 new services. Live scores and KPI baselines remain NOT MEASURED until connected to governed sources.

## Agricultural Intelligence — Uganda / East Africa
- [QQQ Agricultural Intelligence Ecosystem and Integration Assessment](docs/QQQ-AGRICULTURAL-INTELLIGENCE-ECOSYSTEM.md)
- [AgriTech partner and source evidence register](templates/qqq-agritech-ecosystem-register.v1.csv)

The assessment maps CropSense, AgriNet/Odoo, Lima, ShareCARD, M-Omulimisa, Everlend, Earth Signal, NileOrbital and KijaniSpace to the QQQ L0–L18 stack. It separates official/vendor-reported claims from independently supported evidence, records AgriNet's conflicting public network counts, corrects the EUDR application-date split, and defines consent, credit-model, geospatial, ERP and field-data integration gates. No partner integration is active or verified by the research document.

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
- Specialist autopilot factory: src/autopilot-factory.mjs
- Evidence-gated specialist orchestrator: src/autopilot-orchestrator.mjs
- Optional OpenAI Agents SDK adapter (read-only): src/openai-agents-sdk-adapter.mjs
- Optional SDK family runner: scripts/run-autopilot-family.mjs
- Orchestrator contract tests: test/autopilot-orchestrator.test.mjs
- SDK adapter contract tests: test/openai-agents-sdk-adapter.test.mjs
- Specialist blueprint contract: schemas/qqq-autopilot-blueprint.v1.schema.json
- Specialist factory tests: test/autopilot-factory.test.mjs
- Blueprint generator CLI: scripts/create-autopilot-blueprint.mjs
- Exact-head Node 24 verifier: scripts/verify-qqq-autopilot-factory.sh
- Exact-head Node 24 GitHub Actions workflow (`ubuntu-latest` runner label): .github/workflows/qqq-autopilot-node24.yml
- CircleCI Smarter Testing suites and teardown evidence retention: .circleci/test-suites.yml, .circleci/config.yml
- Cross-temporal intake example: examples/autopilot-issue.cross-temporal.json
- Example local evidence payload (placeholder data only): examples/autopilot-evidence.local.example.json
- Example factory policy: config/qqq-autopilot-factory.example.json

This is a starter implementation, not a deployed telemetry service. It does not connect to production systems, write to a master register, route to a backup channel, or execute autonomous actions.

## Requirements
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
Run: node src/validate-event.mjs < event.json

## Optional read-only specialist runtime

The model adapter is optional and is not needed by the dependency-free core tests. Follow [the orchestrator guide](docs/QQQ-SMART-AUTOPILOT-ORCHESTRATOR.md) to install the pinned SDK in an isolated Node.js 24 environment.

Generate a blueprint:

```sh
node scripts/create-autopilot-blueprint.mjs --config config/qqq-autopilot-factory.example.json < examples/autopilot-issue.cross-temporal.json
```

The local example is a guard demonstration and will return BLOCKED until a trusted resolver is connected. Do not expect the placeholder evidence file to run model specialists. The intended invocation shape after trusted resolver integration is:

```sh
node scripts/run-autopilot-family.mjs --blueprint blueprint.json --evidence evidence.json
```

The included evidence file contains placeholders, not genuine business records. Local-file mode checks reference completeness and SHA-256 content integrity but cannot authenticate publishers or classify conflicts; it now fails closed before loading the model SDK or calling a model. A trusted evidence resolver is required before model execution. Evidence content sent to a model provider must be approved and minimized/redacted. The specialist agents have no tools, MCP servers, handoffs, or external-write capability.

## Evidence and production gate
This is a starter implementation and documentation/prototype workspace, not a deployed telemetry or autonomous service. Repository documents and a local dashboard do not themselves connect to cloud storage, Dropbox, Odoo, Gemini, ChatGPT, disaster feeds or production systems. A scheduled review is not a 24/7 live agent.

Live status remains **UNKNOWN** unless a current, direct health check and fresh heartbeat prove otherwise. Production remains **HOLD / NOT APPROVED** until accountable owners and independent reviewers are assigned, permissions are reviewed, current-head CI and staging tests pass, backup/restore and rollback are demonstrated, live telemetry is connected and verified, and an authorized approver signs off.

Financial impact must be classified as forecast, estimated, attributed or realized. A value must not be described as realized unless reconciled to an approved source of record. Do not claim zero latency, zero risk, 100% accuracy, complete web coverage or a cryptographic certification without a defined method and reproducible evidence.

## CI runner portability and evidence
- [QQQ CI Runner Portability and Failover Design](docs/QQQ-CI-RUNNER-PORTABILITY.md)
- [QQQ Learnability and Continuous Improvement Operating Model](docs/QQQ-LEARNABILITY-IMPROVEMENT-OPERATING-MODEL.md)
- Provider-neutral exact-head verification: `scripts/verify-qqq-autopilot-factory.sh`
- Independent CircleCI configuration: `.circleci/config.yml` (requires an authorized project connection before it can run)

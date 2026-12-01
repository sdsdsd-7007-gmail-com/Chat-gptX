## QQQ Layered Self-Review Engine

A deterministic evidence-led internal review across strategic, conceptual, tactical and execution layers. It validates registered evidence, KPI baselines/targets/current values, dependency version/status evidence and findings, then produces prioritized actions and self-advice.

Repeated independently evidenced gaps can become an internal engine proposal. A proposal requires at least two evidence references, bounded capabilities and three measurable acceptance criteria. It proceeds through contract, threat model, isolated prototype, positive/negative/regression tests, baseline comparison, independent review and staging acceptance.

Strategic self-advice: confirm outcomes/context/assumptions; verify definitions/contracts/traceability; check owners/dependencies/criteria/resources; verify exact version/tests/security/staging/rollback/authorization; improve evidence before autonomy and measure against baselines.

Safety: missing evidence downgrades PASS to HOLD. Critical/high findings and unverified dependencies hold. No source mutation, external communications, code generation, model promotion or production deployment.

CLI: node scripts/run-qqq-strategic-self-review.mjs --input review.json --output report.json
Exit codes: 0 ready for independent review; 1 degraded; 2 hold; 64 usage error.

## Layered improvement roadmap

The exported `buildLayeredImprovementRoadmap(report, context)` function converts review findings into an evidence-first, sequential plan: resolve holds, align strategy, repair concepts/contracts, sequence tactical owners and dependencies, verify execution readiness, then measure and learn. It carries resource limits as proposals and always leaves production authorization false.

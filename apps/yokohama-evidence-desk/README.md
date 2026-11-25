# Yokohama Evidence Desk — QQQ MVP

A deliberately small, standalone browser prototype replacing the slower multi-module integration path with one auditable evidence-triage screen.

## Run
Open `index.html` in a modern browser. No build step, package manager, server, credentials, API keys, or external network calls are required.

## Included
- Observation-to-candidate triage with weather/sensor reliability gate.
- Engineering evidence gate: checks that operator-entered reference ID, value, and uncertainty fields are present; it does not independently verify a certificate, source, calibration, or measurement.
- Scenario expected-impact arithmetic and a legal/evidence gate that can only route a case to human review.
- Simple PSI/performance-degradation drift flags.
- JSON output and local download.

## Explicit boundaries
- This is a local prototype, not a production service.
- Candidate scores, weather reliability, performance metrics, and scenario probabilities are operator-entered assumptions, not calibrated or independently verified probabilities.
- Expected impact is illustrative and uses numeric units entered by the operator; the app does not define or validate a currency or unit.
- No satellite, AIS, weather, vessel registry, engine telemetry, bank, or regulatory system is connected.
- It does not estimate statutory emissions from imagery, establish a violation, make credit decisions, or automate enforcement.
- Thresholds are provisional demonstration values and require validation against representative labelled data.
- Editing any input clears the displayed prior result; export recalculates from the current form values.
- Human engineering, legal, and financial domain review is mandatory; the app cannot establish reviewer qualifications or approve the evidence.

## Versioning
MVP 0.1.1. All generated records include version and timestamp. Exported records should be retained with source IDs, reviewer identity, and dataset/model version by the adopting organization.

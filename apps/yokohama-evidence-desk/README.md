# Yokohama Evidence Desk — QQQ MVP

A deliberately small, standalone browser prototype replacing the slower multi-module integration path with one auditable evidence-triage screen.

## Run
Open `index.html` in a modern browser. No build step, package manager, server, credentials, API keys, or external network calls are required.

## Included
- Observation-to-candidate triage with weather/sensor reliability gate.
- Engineering evidence gate: no measurement is presented as validated unless a traceable reference, calibration source, value, and uncertainty are supplied.
- Scenario expected-impact arithmetic and a legal/evidence gate that can only route a case to human review.
- Simple PSI/performance-degradation drift flags.
- JSON output and local download.

## Explicit boundaries
- This is a local prototype, not a production service.
- Inputs are user-entered and are not calibrated probabilities.
- No satellite, AIS, weather, vessel registry, engine telemetry, bank, or regulatory system is connected.
- It does not estimate statutory emissions from imagery, establish a violation, make credit decisions, or automate enforcement.
- Thresholds are provisional demonstration values and require validation against representative labelled data.
- Human domain review is mandatory.

## Versioning
MVP 0.1.0. All generated records include version and timestamp. Exported records should be retained with source IDs, reviewer identity, and dataset/model version by the adopting organization.

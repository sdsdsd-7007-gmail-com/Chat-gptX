# AUTOPILOTS.0.02 — Bounded Operations Guide

**Status:** Draft workflow and runner implemented; exact-head CI is unverified.  
**Execution model:** One finite job per trigger. This is not a resident daemon and does not run continuously inside ChatGPT.

## What this branch can do

1. Validate a bounded list of DOI identifiers against Crossref and DataCite metadata.
2. Compare registry metadata to optional expected title, author and year values.
3. Generate four predefined proactive risk hypotheses: false consensus across agents, multimodal extraction error, cryptographic agility, and synchronization drift.
4. Trigger additional review scenarios for metadata mismatch, registry/API failure, or Crossref post-publication update metadata.
5. Append evidence records to a local SHA-256 hash-linked JSONL file and write a JSON run report.
6. Run Python and Node tests in GitHub Actions when a runner is available.

## What it does not do

- It does not keep a Python process alive after a job ends.
- It does not call Gemini or ChatGPT APIs in the current configuration.
- It does not discover new ResearchGate publications or crawl ResearchGate.
- It does not verify that a source supports a scientific claim.
- It does not automatically change model weights, prompts, policies, permissions, or code.
- It does not grant human approval or authorize production operations.
- The local SHA-256 chain is tamper-evident, not immutable storage, a digital signature, or proof of quantum resistance.

## Run one bounded cycle

From the repository root:

~~~sh
python3 -m unittest test/test_autopilots_runner.py test/test_proactive_scenarios.py -v
node --test test/doi-validator.test.mjs
python3 scripts/autopilots_runner.py
~~~

To validate a DOI directly:

~~~sh
node src/doi-validator.mjs 10.1000/example-doi
node src/doi-validator.mjs 10.1000/example-doi --title "Expected title" --author "Expected Author" --year 2025
~~~

The example DOI queue is empty by design. No papers are processed until an operator adds real DOI records and optional expected metadata to the example queue configuration.

Run outcomes distinguish an empty cycle (COMPLETED_NO_INPUT), a cycle containing any non-matching or unavailable record (COMPLETED_WITH_BLOCKED_RECORDS), and a cycle where every DOI produced a registry metadata record (COMPLETED_WITH_METADATA_RECORDS). These labels describe registry processing only; none means a scientific claim was verified. An empty queue explicitly reports that no registry lookup or evidence-ledger entry occurred.

## Scheduled execution

The workflow includes manual dispatch and a daily schedule at 04:17 UTC. GitHub scheduled workflows run only from the repository's default branch, using the latest commit there. This branch is a draft pull request and is not the default branch; therefore its schedule is not active yet. A schedule is a periodic finite job, not continuous/perpetual execution. GitHub may delay scheduled jobs during high load.

Before enabling scheduled runs on the default branch:
1. Populate and review the DOI queue.
2. Confirm the scheduled frequency and API request volume are appropriate.
3. Confirm GitHub Actions runner availability.
4. Review artifact contents and retention requirements.
5. Keep production on HOLD.

## Gemini and ChatGPT analysis

Provider nodes remain MANUAL_REVIEW_ONLY and credentials are NOT_CONFIGURED. The system deliberately does not transmit papers, abstracts, or user data to external AI services without an explicit integration review and credential setup.

Gemini and ChatGPT should each receive the same frozen primary-source pack in separate first-pass reviews. Save each response separately, then compare claims and source locations. Do not give either model the other's conclusions before first-pass capture. Model agreement is never a ground-truth signal.

## Proactive scenarios

The scenario generator emits preventative hypotheses with observed_in_cycle=false. It only marks an incident TRIGGERED when a cycle result meets a defined trigger. A hypothesis is not a forecast and not evidence that an incident has occurred.

## Evidence and approval

Each cycle report states that provider analysis is manual, final approval is NOT_APPROVED, and production is HOLD. Failed, missing or inconclusive evidence must remain visible and must not be counted as a pass.

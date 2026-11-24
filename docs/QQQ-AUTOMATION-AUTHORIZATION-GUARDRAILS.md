# QQQ Automation Guardrail — Human Approval & Authorship Controls
**Finding ID:** QQQ-SEC-AUTH-001  
**Source:** user-supplied pasted JavaScript snippet (reviewed 2026-11-24)  
**Status:** REVIEW FINDING — do not execute the supplied snippet

## 1. Finding

The supplied script searches for a DOM element matching `.btn-yes.btn-claim.js-change-state` and invokes `btn.click()` when the element is enabled. The accompanying log message describes the control as an authorship confirmation button.

This is an approval-like, user-attributed or state-changing action. Automatically activating it may create an unintended authorship claim or other consequential state change.

## 2. Static code observations

1. The token `ELSE` is uppercase and appears where JavaScript syntax does not permit an else branch. As pasted, the script cannot be parsed as valid JavaScript.
2. The expression `1000*1000*1000^[1-9]` uses `^`, which is JavaScript bitwise XOR, not exponentiation. It does not express the apparent timer intention.
3. The code calls `btn.click()` for the detected control. The script does not establish that the user reviewed the claim or intended to approve it.
4. A long-running interval can repeatedly inspect and act on a page state, creating repeat-action and stale-page risks.

## 3. Required control

- Do not run, repair or deploy the auto-click behavior.
- Separate passive observation from state-changing actions.
- Monitoring may detect and report that an approval is available; it must never trigger the approval.
- Require a direct human action for authorship, consent, legal attestation, permission grant, financial approval or production release.
- Before approval, show the exact action, target, identity/claim, effect and relevant evidence.
- Provide cancel/deny paths, duplicate-action prevention and a durable audit record.
- Bind approval to the exact object/version and invalidate it when the target changes.
- Do not infer approval from a visible button, session state, browser focus or an automation agent.

## 4. Acceptance tests

- A passive monitor does not click, submit, change state or send a write request.
- No approval occurs without a fresh, direct user gesture and explicit confirmation.
- Duplicate/replayed approvals are rejected or made idempotent.
- Approval evidence records actor, target, object version, action, timestamp and result.
- Changed target/version invalidates prior approval.
- Cancellation and denial leave the target state unchanged.

## 5. QQQ integration

This guardrail belongs to QQQ Governance, Security & Assurance, Build-Ops release gates and the AUTO-ALL operating contract. It applies to every external side effect, not only authorship confirmation.

**Disposition: HOLD the supplied auto-click snippet. A non-interactive inspection or alerting design may be evaluated separately.**

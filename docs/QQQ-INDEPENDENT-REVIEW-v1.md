# QQQ Independent Review Contract v1.0

**Parent:** QQQ OMNI-WISDOM Decision Assurance  
**Status:** offline structural validator and review-record schema  
**Boundary:** no identity provider, reviewer registry, signing key or operational approval has been connected

## 1. Purpose

Capture a review of an exact decision/artifact version. A review record must bind the decision ID, artifact reference, artifact version and SHA-256 digest so a review cannot silently be reused for materially changed content.

## 2. Separation of duties

The record requires distinct author and reviewer principal identifiers and a HUMAN reviewer type. The validator rejects a reviewer identifier equal to the author identifier. Both `PASS` and `PASS_WITH_FINDINGS` outcomes additionally require:
- an identity-check declaration of VERIFIED with a verification reference;
- an independence assessment of PASS with an assessment reference;
- conflict-of-interest status NONE;
- no open HIGH or CRITICAL findings.

Only a valid record with outcome `PASS` sets `canCountAsIndependentReview` and may satisfy the decision validator's independent-review prerequisite. `PASS_WITH_FINDINGS` remains a valid recorded review with findings, but it does not count as the required independent review.

The JSON Schema expresses the local approval-ready outcome rules. Author/reviewer identifier inequality and `finding_id` uniqueness are enforced by the JavaScript validator because those cross-instance uniqueness/equality checks are not represented in the published schema.

These are structural checks over supplied declarations and references. They do not authenticate the person, verify the identity provider, prove reviewer competence, validate the independence authority or establish that consultation was meaningful. Those controls require trusted external evidence and qualified human governance.

## 3. Findings

Findings carry unique IDs, severity, status, summary and evidence references. ACCEPTED_RISK and NOT_APPLICABLE dispositions require a reference. PASS/PASS_WITH_FINDINGS cannot hide open HIGH or CRITICAL findings.

## 4. Files

- `schemas/qqq-independent-review.v1.schema.json`
- `src/qqq-independent-review.mjs`
- `test/qqq-independent-review.test.mjs`

## 5. Limits

This validator does not sign a review, verify authentication, authorize a recommendation, establish a reviewer identity, or execute a decision. A passing structure means only that the supplied review record meets this contract's checks. A genuine independent human review must be performed and recorded by the responsible organization.

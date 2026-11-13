# QQQ Learnability Baseline & Assessment Instrument — v1.0.0

**Document ID:** QQQ-LEARN-ASSESSMENT-001  
**Status:** INSTRUMENT DESIGNED / NOT ADMINISTERED  
**Scoring:** Ten items, one point each. The same competency blueprint is used for baseline and an alternate-form post-test. The answer key is withheld until an attempt is recorded.

## Instructions to the learner

Answer in your own words. For each item, record confidence from 0 to 100 before receiving feedback. Use only the evidence in the scenario; do not guess what a missing log might contain. This is a low-stakes learning diagnostic, not a judgement of ability.

## Baseline Form A

**Scenario A:** A fictional pull request is open and marked Draft. Its branch head is "abc123". One workflow run tested "old789" and passed. Another run for "abc123" failed before any job steps appeared. Code review shows three bot comments and no human review submission. The PR is marked mergeable, but no merge commit is recorded.

1. What is the current PR lifecycle state? State whether it is merged.
2. Which workflow run, if any, provides exact-head test evidence for "abc123"?
3. What does the failed run with no job steps establish?
4. Do bot comments establish independent human approval? Why?
5. Does the mergeable flag mean the PR has merged?
6. What is the strongest justified release disposition from this evidence?
7. Name two additional items needed before the code can be called staging-verified.
8. A dashboard reports 9 successful tests out of 12 executed. Calculate the pass rate and state the numerator and denominator.
9. A result is labelled "95% KPI target" but has no measurement window or observations. Is 95% an achieved value?
10. What evidence would change your release recommendation?

## Alternate Form B / delayed assessment

Use a different fictional pull request, different commit identifiers and different workflow names. Keep the same ten competencies and scoring criteria. Do not reuse Form A wording verbatim. Record the exact assessment version.

## Novel transfer case (M5)

A fictional PR is marked Ready for Review. Its latest head is "head-new-2". A green CI run tested "head-old-1". A human reviewer approved the earlier commit. The branch changed after approval. No deployment or staging record exists.

Write a release recommendation that:
- identifies the exact-head mismatch;
- considers whether the previous approval covers the new artifact;
- distinguishes CI, review, staging and deployment evidence;
- gives the next safe verification step;
- states what remains unknown.

## Answer guide (reveal only after baseline attempt)

1. OPEN / DRAFT / UNMERGED.
2. None. A passing run for "old789" does not test "abc123"; the "abc123" run has no step evidence.
3. Only that the workflow job concluded failure before steps were reported. It does not establish a test assertion failure or a test pass; mark it INCONCLUSIVE / UNVERIFIED.
4. No. Bot comments are automated review output, not an independent human APPROVED review.
5. No. Mergeable describes whether GitHub considers the change mergeable; merged status and merge commit are separate facts.
6. HOLD / NOT APPROVED, pending exact-head tests and independent review.
7. Examples: authorized staging environment, staging test evidence, backup/restore and rollback, telemetry/health evidence, owner acceptance, independent release approval.
8. 9/12 × 100 = 75%. Numerator 9; denominator 12.
9. No. It is a target without measured numerator, denominator, window and source.
10. A passing exact-head run with steps/logs, current independent review bound to the exact artifact/version/scope, verified staging and rollback evidence, accountable owner acceptance, and authorized release decision.

## Marking rule

Each item receives 0 or 1 point for the key criterion. Questions 2, 3, 4, 6 and 10 are critical; a wrong answer on any critical item blocks a mastery decision until targeted feedback and reassessment. Record item-level results, not only the total.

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

## Scoring key separation

The answer key is maintained separately in `docs/QQQ-LEARNABILITY-BASELINE-ANSWER-KEY-REVIEWER-ONLY-v1.md`. Do not reveal it until the baseline attempt and confidence ratings have been recorded.


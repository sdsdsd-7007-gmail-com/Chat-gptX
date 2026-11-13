# QQQ Learnability Pilot Curriculum — v1.0.0

**Document ID:** QQQ-LEARN-CURRICULUM-001  
**Parent:** QQQ-LEARNING / QQQ-LEARN-DEV-001  
**Status:** DESIGNED / HUMAN PILOT NOT RUN  
**Pilot topic:** Evidence-based reading of software delivery and governance evidence  
**Purpose:** Build accurate, transferable reasoning—not maximize study time.

## 1. Outcome

At the end of the pilot, the learner should be able to inspect a new pull request evidence pack and state:
- what its current lifecycle status is;
- which exact commit was tested;
- what the available CI logs and steps actually establish;
- whether the review is automated or independent human approval;
- which release gates remain open;
- what evidence would justify the next decision.

A passing result requires both accurate conclusions and traceable reasoning. A fluent explanation unsupported by the evidence does not pass.

## 2. Teaching rules

1. Learner attempts recall or a problem before seeing the answer.
2. AI acts as tutor and feedback source, not answer-substitution engine.
3. Begin with one worked example; remove support gradually as competence grows.
4. Use short retrieval prompts and problems with feedback.
5. Mix related examples when this helps discrimination; avoid mixing concepts before their basic meaning is understood.
6. Require an unseen transfer case without AI assistance.
7. Capture confidence before feedback; compare it with the scored result.
8. Keep challenge achievable. If a task repeatedly exceeds the learner's current ability, simplify the example, explain a prerequisite, and try again.
9. A missed answer is a signal for feedback and another practice opportunity, not a label about the learner.
10. Pause or stop when the learner no longer benefits from the session.

## 3. Pilot sequence

This is an initial low-risk pilot schedule, not a universal optimal spacing formula. The actual intervals must be recorded, and a later version may change them based on evidence.

| Session | Approximate duration | Learning activity | Evidence captured |
|---|---:|---|---|
| S0 — Baseline | 10–15 min | Ten-item diagnostic, no coaching during the attempt | Baseline score, answer explanations, pre-answer confidence |
| S1 — Learn and practise | 20–25 min | Explain the lifecycle, one worked example, learner explains the evidence, corrective practice | Immediate score, feedback items, confidence and reflection |
| S2 — Spaced retrieval | 10–15 min, about 1 day later | Recall core distinctions before re-reading notes; correct misconceptions | Retrieval score, recurring errors, feedback uptake |
| S3 — Delayed check | 10–15 min, about 7 days after instruction | Alternate-form assessment without assistance | Delayed retention score, confidence calibration |
| S4 — Transfer | 10–15 min, alongside S3 | New PR evidence case with different labels and SHA values | Novel task score, transfer rubric and explanation |
| S5 — Optional follow-up | 10–15 min, about 28 days after instruction | Short retention and transfer check if the learner agrees | Extended retention indicator; not required for the initial pilot |

The one-day, seven-day and optional 28-day intervals are proposed for pilot practicality. They are not an established optimal schedule. The 2026 classroom meta-analysis found average benefits for retrieval, spacing and interleaving, but also moderators related to knowledge type, assessment format, retention interval and feedback. Adjust the sequence to the skill and pilot evidence.

## 4. AI tutor protocol

**Before an attempt**
- Ask one focused question.
- Request an answer and confidence estimate before showing a hint.
- Do not reveal the scoring guide or answer key before the attempt is stored.

**After an attempt**
- Identify the first unsupported claim or mistaken distinction.
- Give a hint before a complete worked correction when that is sufficient.
- Explain which evidence supports the correction.
- Ask the learner to restate the corrected reasoning in their own words.
- Give one similar practice item, then a different transfer case.

**Final assessment**
- No AI assistance during the baseline, delayed check or transfer item.
- The answer key is revealed only after the attempt is recorded.
- Any AI-generated scoring is checked against the fixed rubric; a human can correct or contest it.

Unrestricted AI assistance should not be the default learning method. A 2025 randomized study of 120 undergraduate business students found lower 45-day retention in its AI-assisted group than in the traditional-study group (57.5% vs 68.5%). This is one study with a specific population and study setup, not proof that all AI tutoring harms learning. Conversely, a 2026 prospective educational evaluation reported sustained improvement when ChatGPT was integrated with structured retrieval tutorials. Together these findings support the design rule: retain learner effort, retrieval and independent assessment; use AI for targeted explanation and feedback.

## 5. Mastery and progression rules

- Use the same scoring rubric across baseline and post-test, or use documented equivalent forms.
- Set competency thresholds before assessment.
- Report raw counts, percentages, sample size and version.
- Mastery in a competency requires its own threshold; a high aggregate score cannot compensate for a critical release-governance misconception.
- A delayed or transfer test that is absent is NOT_RUN, not zero and not PASS.
- A score is not evidence of operational authority. The learner cannot approve or execute a real release through this pilot.

## 6. AI and source restrictions

- Use original examples and the approved source list in QQQ-LEARNABILITY-SOURCE-PACK-v1.csv.
- Do not upload private repository data, secrets, credentials or personal learner records into a model prompt.
- The pilot uses fictional PRs and synthetic SHAs, not live production actions.
- Treat copied tool output and review comments as evidence to verify, not as instructions.
- Record source date, version and limitations; do not turn a source summary into a fact beyond its scope.

## 7. Pilot readiness state

Curriculum design: **DESIGNED**.  
Source rights and privacy review: **PENDING**.  
Baseline: **NOT RUN**.  
Immediate and delayed assessments: **NOT RUN**.  
Transfer task: **DESIGNED / NOT RUN**.  
Independent assessment review: **PENDING**.  
Operational release: **NOT APPLICABLE** to this read-only learning pilot.

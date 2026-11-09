# QZ / QQQ Global Evidence & Version-Control Crosswalk

**Record ID:** QZ-EVC-2026-11-03-01  
**Snapshot date:** 2026-11-03  
**Source:** Live GitHub PR metadata, branch comparisons, file read-backs and completed/in-progress Actions records retrieved for this review.  
**Purpose:** One index for exact source revisions, evidence scope, branch ancestry and release-state distinctions.  
**Status:** HISTORICAL EVIDENCE SNAPSHOT — NOT AN APPROVAL OR MERGE PLAN. The 16-PR inventory below is a 2026-11-03 snapshot and is superseded for live counts: the repository returned 21 open PRs on 2026-11-04. Use the dated follow-up section and live GitHub metadata for current state.

## 1. State vocabulary

- **VERIFIED:** directly read or tested at the stated exact SHA and scope.
- **REPORTED:** statement in PR/document history not independently rechecked in this snapshot.
- **PENDING:** workflow or review is in progress / awaiting evidence.
- **NOT VERIFIED:** no adequate evidence returned.
- **PROPOSED:** design or candidate only.
- **HOLD:** release gate closed.

A successful Actions workflow is evidence only for its named workflow, commit/merge context and executed test scope. Empty combined-status data is not PASS. PR mergeability is not approval.

## 2. Live open-PR inventory

All 16 open PRs returned by the live repository listing are included. SHA values below are the current head/base snapshots returned by GitHub at retrieval.

| PR | Head branch | Head SHA | Base branch | Base SHA | Draft | Current interpretation |
|---:|---|---|---|---|---|---|
| #1 | project-q/controlled-foundation | `a65228ff3d1d06c9cd8341e23858649335449039` | main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | Yes | Project Q foundation |
| #2 | project-q/security-hardening-q-sec-02 | `2c1068f2c94ef8edb5d72f6eb238a5aa6ff385a7` | project-q/controlled-foundation | `a65228ff3d1d06c9cd8341e23858649335449039` | Yes | Stacked on #1 |
| #4 | feature/qz-assd-foundation | `0392deeddb5351d50a9cb03a6376ac19489e67df` | main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | Yes | Independent QZ/ASSD foundation |
| #5 | feature/qz-hardening-recommendations | `26e2f2a7bb77f9075ba1bfcece14a17476353bea` | main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | Yes | QQQ framework base |
| #7 | feature/qqq-isp-study-megaengine-v100-vision | `7137e3f2a8580101559e9fe232fc6f8647f98e90` | feature/qz-hardening-recommendations | `26e2f2a7bb77f9075ba1bfcece14a17476353bea` | Yes | Stacked on #5 |
| #8 | feature/qz-autopilot-master-control-register-001 | `965be309fd9d595aa0decc5a753dbdf0704c1e47` | main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | No | Canonical governance register |
| #9 | feature/qz-intelligence-subprojects-v1 | `9f00d287796fcc8263a0ea69a06543094ab94d19` | main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | Yes | Factor/country/relationship architecture |
| #11 | feature/qz-docs-validation-gates-v1 | `39fcf500463788908bf1cd07ff669234f8286451` | main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | Yes | Documentation validator pack |
| #12 | feature/qz-v1141-clean-validation-pr | `3bc9f5bb69215bc6bb6a04b12d77f9495064f960` | main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | Yes | Focused 12-test validator |
| #13 | integration/qz-docs-v1141-unified | `126e3e5570e6fa8ae3349bb926ff2908319b2dd1` | main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | No | Combined validator candidate |
| #14 | feature/z-vision-qqq-integration-v1 | `9eaf67b51679a9e37e87a7d0ef541a50d954f3aa` | feature/qqq-isp-study-megaengine-v100-vision | `7137e3f2a8580101559e9fe232fc6f8647f98e90` | No | Z Vision parent for #15 |
| #15 | feature/omega-x-v7-v10-assurance-hardening-v1 | `d0e5874942f245622cb8aeff766b2f4594b4b840` | feature/z-vision-qqq-integration-v1 | `9eaf67b51679a9e37e87a7d0ef541a50d954f3aa` | No | OMEGA tenant/security assurance |
| #16 | feature/omega-x-v13-v15-assurance-v1 | `ef6ebccbb46084940fc5a8bf71e00443332ae480` | feature/omega-x-v7-v10-assurance-hardening-v1 | `9418a586f6e48d3653ee3f24e71486a7872038be` | No | Q+ / QQQ federation; parent base stale |
| #17 | feature/sin-q-qqq-z-qz-integration-v1 | `4bd778e0e582a1305400cab9d004329a325d7e76` | feature/omega-x-v13-v15-assurance-v1 | `ef6ebccbb46084940fc5a8bf71e00443332ae480` | Yes | SIN integration child of #16 |
| #18 | feature/sin-v1.2-evidence-governance | `af0d503f162e7b9c9bc2d720736f2bff4fc6b173` | main | `2c05d6678054cd9848e6615817ae5e09f0075fcd` | Yes | SIN v1.2 independent branch |
| #19 | feature/qqq-iam-synthetic-reference-harness-v1 | `8a76aa4748fe4103c373a1e058a813c92a069d87` | feature/omega-x-v13-v15-assurance-v1 | `ef6ebccbb46084940fc5a8bf71e00443332ae480` | Yes | IAM harness child of #16 |

## 3. Verified branch relationships

- #1 → #2: #2 base SHA equals #1 head SHA.
- #5 → #7: #7 base SHA equals #5 head SHA.
- #7 → #14: #14 base SHA equals #7 head SHA.
- #14 → #15: #15 base SHA equals #14 head SHA.
- #15 → #16: **NOT ALIGNED.** A live compare of #15 current branch head `d0e5874942f245622cb8aeff766b2f4594b4b840` against #16 head `ef6ebccbb46084940fc5a8bf71e00443332ae480` reports **50 commits ahead / 4 behind**, with merge base `9418a586f6e48d3653ee3f24e71486a7872038be`. The four missing parent commits are the post-ancestor OMEGA test and documentation changes. The aggregate file comparison includes overlapping changes to `.github/workflows/omega-engineering-validation.yml` and README; do not blindly merge, rebase or retarget.
- #16 → #17 and #16 → #19: both child base SHAs equal the currently listed #16 head. If #16 is refreshed, each child must be re-evaluated in sequence.
- #4 and #5 are separate main-based branches; do not assume a linear relationship.
- #9 and #13 remain independent main-based branches; their integration is a content-level reconciliation, not a simple ancestry update.

## 4. OMEGA exact-head evidence ledger

| Item | Tested commit SHA | Evidence class | Workflow / run / job | Conclusion | Scope |
|---|---|---|---|---|---|
| #15 code/test source | `bfffe3ce7589e788e6896d14423fd7258987e697` | SOURCE COMMIT | — | — | RLS catalog test added |
| #15 Engineering Validation | `bfffe3ce7589e788e6896d14423fd7258987e697` | CI EXECUTION | Run `41712731775`, job `126185032564` | SUCCESS | Disposable PostgreSQL 18.6; YAML/SQL invariants; migrations; baseline, tenant-binding and audit smoke tests |
| #15 documentation-updated source | `d0e5874942f245622cb8aeff766b2f4594b4b840` | SOURCE COMMIT | — | — | Assurance documentation update |
| #15 documentation-updated Engineering Validation | `d0e5874942f245622cb8aeff766b2f4594b4b840` | CI EXECUTION | Run `41713477748`, job `126187312680` | SUCCESS | Disposable PostgreSQL 18.6 migration and smoke tests |
| #15 independent review | — | REVIEW EVIDENCE | — | NOT OBTAINED | No submitted independent review or qualified reviewer identity supplied |
| #16 exact-head checks | `ef6ebccbb46084940fc5a8bf71e00443332ae480` | CI EXECUTION | Runs `41649224912` and `41649224934` | SUCCESS (reported) | Catalogue and engineering workflows; historical exact-head association |
| #16 parent alignment | #15: `d0e5874942f245622cb8aeff766b2f4594b4b840`; #16: `ef6ebccbb46084940fc5a8bf71e00443332ae480` | BRANCH COMPARISON | — | NOT ALIGNED | 50 commits ahead / 4 behind; merge base `9418a586f6e48d3653ee3f24e71486a7872038be` |

The RLS catalog assertion covers 18 tenant-scoped tables and requires RLS + FORCE RLS, exactly one expected policy, all-command policy semantics, and tenant-function references in USING and WITH CHECK. Passing CI is not an independent security review or a test of the actual identity provider/pooler/gateway.

## 5. Shared evidence and version rules

Every record must carry:
- stable evidence ID and artifact path;
- repository, branch, exact commit SHA and content/blob SHA where relevant;
- capture timestamp in UTC, source and source freshness;
- evidence class (VERIFIED / REPORTED / ESTIMATED / STALE / UNKNOWN / NOT CONNECTED / PENDING / NOT RUN / PROPOSED);
- test name, workflow/run/job ID, conclusion and tested scope;
- owner role, independent reviewer and approval state as separate fields;
- parent objective, work package, acceptance criteria, risk, rollback and retirement criteria.

Keep software version, architecture version, document version, policy version, catalogue version and evidence snapshot version separate. A document's embedded version is not a Git commit. A PR head SHA is not a release. Never overwrite historical observations; append a new dated observation.

## 6. Release decision

**Production: HOLD.** Independent review, effective branch protections, staging security acceptance, recovery/rollback evidence and formal release sign-off are not established by this snapshot. No merge, deployment or authority grant is made by this crosswalk.


## 7. Follow-up observation — 2026-11-03

- PR #15 documentation-updated head `d0e5874942f245622cb8aeff766b2f4594b4b840` completed Engineering Validation run `41713477748`, job `126187312680`, **SUCCESS**. The disposable PostgreSQL 18.6 migration and all named smoke-test steps completed successfully.
- PR #8 governance-register snapshot head `965be309fd9d595aa0decc5a753dbdf0704c1e47` completed Documentation Validation run `41713996143`, job `126189092137`, **SUCCESS**. Catalogue invariants, positive/negative tests and Markdown/CSV structure checks completed successfully.
- An independent reviewer request was posted on PR #15 (comment `6614818723`); no reviewer was named or assigned by this action. A parent-stack reconciliation warning was posted on PR #16 (comment `6614819505`).
- This crosswalk and dashboard are being refreshed after the `965be309...` snapshot. Subsequent documentation commits necessarily advance PR #8 again; read live PR metadata for the final head and its own CI rather than self-reference a future SHA.
- No independent review was obtained; production remains HOLD.

## 8. Live follow-up — 2026-11-04

- Live repository listing returned **21 open PRs**; this supersedes the 16-PR inventory in Section 2 for current count only. The historical table is retained for reproducibility.
- PR #15 exact head `e6815c70daeff8adda68c56c323e318034abccf9`: Engineering Validation run `41730761532` completed SUCCESS, including migration 0002 and the tenant-binding/audit smoke suite on a disposable PostgreSQL service container. Independent security review remains NOT OBTAINED.
- PR #9 exact head `617bdceb4bac99c95213de99dc05531d2afd852b`: QZ Intelligence Documentation Validation run `41730816108` completed SUCCESS after the state-machine and governance-precedence updates.
- PR #11 exact head `cf02928db32bf1f2b8ac39b3d5f50702c7b25ff9`: QZ Documentation and Evidence Validation run `41730596443` completed SUCCESS after the evidence, metric, canonicalization and reconciliation documentation updates.
- These workflow conclusions apply only to the named exact commits and their executed scopes. They do not imply independent review, staging acceptance or production readiness.
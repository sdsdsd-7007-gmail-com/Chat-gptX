#!/usr/bin/env node
/**
 * QQQ Recovery Orchestrator — read-only evidence collector.
 * Never reruns jobs, changes code, opens PRs, or authorizes release.
 */
import { readFileSync, writeFileSync } from "node:fs";

const token = process.env.GH_TOKEN;
const repository = process.env.GH_REPOSITORY;
const eventPath = process.env.GH_EVENT_PATH;
if (!token || !repository) throw new Error("GH_TOKEN and GH_REPOSITORY are required");

const api = async (path) => {
  const response = await fetch(`https://api.github.com/repos/${repository}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status} for ${path}`);
  return response.json();
};

const report = {
  schema_version: 1,
  subsystem: "QQQ-RECOVERY-ORCHESTRATOR",
  generated_at: new Date().toISOString(),
  repository,
  mode: "READ_ONLY",
  action_taken: "COLLECTED_EVIDENCE_ONLY",
  release_authorization: false,
  root_cause: "UNKNOWN_UNTIL_PROVIDER_DIAGNOSTICS",
};

try {
  const event = eventPath ? JSON.parse(readFileSync(eventPath, "utf8")) : {};
  const workflowRun = event.workflow_run;
  let sha = workflowRun?.head_sha || event.pull_request?.head?.sha || null;
  let runId = workflowRun?.id || null;

  // Scheduled/manual runs target the current open PR head, not the monitor's own SHA.
  if (!sha) {
    const prs = await api("/pulls?state=open&per_page=100");
    const pr = prs.find((item) =>
      item.head?.ref === "feature/qqq-ci-portability-v1" &&
      item.base?.ref === "feature/qqq-smart-autopilot-factory-v1"
    );
    if (pr) {
      sha = pr.head.sha;
      report.pull_request = pr.number;
    }
  }

  if (!sha) {
    report.status = "NO_TARGET_SHA";
    report.next_action = "Find the open CI portability PR and capture its exact head SHA.";
  } else {
    report.target_sha = sha;
    const runsResponse = await api(
      `/actions/workflows/qqq-autopilot-node24.yml/runs?head_sha=${encodeURIComponent(sha)}&per_page=10`
    );
    const runs = runsResponse.workflow_runs || [];
    const targetRun = runId
      ? runs.find((item) => item.id === runId) || await api(`/actions/runs/${runId}`)
      : runs.find((item) => item.name?.includes("QQQ Autopilot Factory"));

    if (!targetRun) {
      report.status = "TARGET_RUN_NOT_FOUND";
      report.next_action = "Wait for the exact-SHA CI run; do not infer a pass or failure.";
    } else {
      report.target_run_id = targetRun.id;
      report.target_run_url = targetRun.html_url;
      report.target_run_status = targetRun.status;
      report.target_run_conclusion = targetRun.conclusion;
      const jobsResponse = await api(`/actions/runs/${targetRun.id}/jobs?per_page=100`);
      report.jobs = (jobsResponse.jobs || []).map((job) => ({
        name: job.name,
        status: job.status,
        conclusion: job.conclusion,
        steps: Array.isArray(job.steps)
          ? job.steps.map((step) => ({ name: step.name, conclusion: step.conclusion }))
          : null,
      }));

      const completedJobs = report.jobs.filter((job) => job.status === "completed");
      const jobsWithNoSteps = completedJobs.filter((job) => !job.steps || job.steps.length === 0);
      const failedSteps = report.jobs.flatMap((job) =>
        (job.steps || []).filter((step) => step.conclusion === "failure")
          .map((step) => ({ job: job.name, step: step.name }))
      );

      if (targetRun.conclusion === "success") {
        report.status = "GITHUB_ACTIONS_PASS_CIRCLECI_NOT_VERIFIED_HERE";
        report.next_action = "Confirm CircleCI and remaining independent acceptance gates separately.";
      } else if (targetRun.conclusion === "failure" && jobsWithNoSteps.length) {
        report.status = "PRE_STEP_PROVIDER_FAILURE_DIAGNOSTICS_REQUIRED";
        report.next_action = "Inspect provider runner/workflow initialization logs; no blind retry.";
      } else if (failedSteps.length) {
        report.status = "STEP_FAILURE_REQUIRES_LOG_REVIEW";
        report.failed_steps = failedSteps;
        report.next_action = "Review failed-step logs, fix on a branch, then rerun exact SHA.";
      } else {
        report.status = "RUN_INCOMPLETE_OR_INCONCLUSIVE";
        report.next_action = "Collect provider logs and retain exact-SHA evidence.";
      }
    }
  }
} catch (error) {
  report.status = "EVIDENCE_COLLECTION_ERROR";
  report.collection_error = String(error?.message || error);
  report.next_action = "Check read-only Actions permission and provider/API availability.";
}

writeFileSync("recovery-report.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({
  subsystem: report.subsystem,
  status: report.status,
  target_sha: report.target_sha || null,
  next_action: report.next_action || null,
  release_authorization: false,
}, null, 2));

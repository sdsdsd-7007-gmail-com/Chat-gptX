from __future__ import annotations

from pathlib import Path
import re
import sys

import yaml

ROOT = Path(__file__).resolve().parents[1]


def load_one(path: Path) -> dict:
    docs = list(yaml.safe_load_all(path.read_text(encoding="utf-8")))
    docs = [doc for doc in docs if doc is not None]
    if len(docs) != 1 or not isinstance(docs[0], dict):
        raise AssertionError(f"{path}: expected exactly one YAML object")
    return docs[0]


def check(condition: bool, message: str) -> None:
    if not condition:
        raise AssertionError(message)


def validate_manifests() -> None:
    base = ROOT / "k8s" / "omega"
    namespace = load_one(base / "namespace.yaml")
    check(namespace.get("kind") == "Namespace", "namespace.yaml kind must be Namespace")
    labels = namespace["metadata"]["labels"]
    check(labels.get("pod-security.kubernetes.io/enforce") == "restricted",
          "namespace must enforce the restricted Pod Security Standard")

    accounts = list(yaml.safe_load_all((base / "serviceaccounts.yaml").read_text(encoding="utf-8")))
    by_name = {item["metadata"]["name"]: item for item in accounts}
    check(set(by_name) == {"omega-observer-sa", "omega-backup-sa"},
          "observer and backup must use distinct service accounts")
    check(all(item.get("automountServiceAccountToken") is False for item in accounts),
          "templates must not auto-mount Kubernetes API tokens")

    deployment = load_one(base / "observer-deployment.yaml")
    check(deployment.get("kind") == "Deployment", "observer manifest must be a Deployment")
    spec = deployment["spec"]
    check(spec.get("replicas") == 2, "observer replica count must be 2")
    pod = spec["template"]["spec"]
    check(pod.get("serviceAccountName") == "omega-observer-sa",
          "observer must use its dedicated service account")
    check(pod.get("automountServiceAccountToken") is False,
          "observer must not receive Kubernetes API token")
    check(pod["securityContext"]["seccompProfile"]["type"] == "RuntimeDefault",
          "observer must set RuntimeDefault seccomp")
    container = pod["containers"][0]
    image = container["image"]
    check("@sha256:REPLACE_WITH_VERIFIED_64_HEX_DIGEST" in image,
          "observer image must remain an explicit unverified digest placeholder")
    env = {item["name"]: item["value"] for item in container.get("env", [])}
    check(env.get("OMEGA_MODE") == "observe-only", "observer must stay in observe-only mode")
    check(env.get("OMEGA_ACTIONS_ENABLED") == "false", "observer actions must remain disabled")
    check("RECURSIVE_SYNC_MS" not in env, "one-millisecond recursive polling must not return")
    security = container["securityContext"]
    check(security.get("allowPrivilegeEscalation") is False, "privilege escalation must be disabled")
    check(security.get("readOnlyRootFilesystem") is True, "root filesystem must be read-only")
    check("ALL" in security.get("capabilities", {}).get("drop", []),
          "all Linux capabilities must be dropped")
    check(all(key in container for key in ("startupProbe", "readinessProbe", "livenessProbe")),
          "startup, readiness and liveness probes are required")
    check("resources" in container and "requests" in container["resources"] and "limits" in container["resources"],
          "resource requests and limits are required")

    service = load_one(base / "observer-service.yaml")
    check(service.get("kind") == "Service", "observer Service is required")
    pdb = load_one(base / "observer-pdb.yaml")
    check(pdb.get("kind") == "PodDisruptionBudget" and pdb["spec"].get("minAvailable") == 1,
          "observer PDB must preserve at least one replica")

    cron = load_one(base / "backup-cronjob.yaml")
    check(cron.get("kind") == "CronJob", "backup template must be a CronJob")
    cron_spec = cron["spec"]
    check(cron_spec.get("suspend") is True, "backup CronJob must remain suspended")
    check(cron_spec.get("concurrencyPolicy") == "Forbid", "backup jobs must not overlap")
    check(cron_spec.get("startingDeadlineSeconds", 0) >= 600, "backup start deadline must be explicit")
    check(cron_spec.get("timeZone") == "Etc/UTC", "backup schedule must have an explicit timezone")
    job = cron_spec["jobTemplate"]["spec"]
    check(job.get("backoffLimit", 99) <= 2, "backup retries must be bounded")
    check(job.get("activeDeadlineSeconds", 0) > 0, "backup runtime must be bounded")
    backup_pod = job["template"]["spec"]
    check(backup_pod.get("serviceAccountName") == "omega-backup-sa",
          "backup must use its own service account")
    check(backup_pod.get("automountServiceAccountToken") is False,
          "backup pod must not receive Kubernetes API token by default")
    backup_container = backup_pod["containers"][0]
    check("@sha256:REPLACE_WITH_VERIFIED_64_HEX_DIGEST" in backup_container["image"],
          "backup image must remain an explicit unverified digest placeholder")
    check("envFrom" not in backup_container,
          "backup must not import broad environment secrets")

    print("Kubernetes YAML invariants: PASS (templates are intentionally non-deployable placeholders)")


def validate_sql() -> None:
    sql = (ROOT / "db" / "migrations" / "0001_omega_core.sql").read_text(encoding="utf-8")
    required = [
        "CREATE TABLE omega.tenant",
        "CREATE TABLE omega.managed_object",
        "FOREIGN KEY (tenant_id, object_id, object_type)",
        "CREATE TABLE omega.evidence_record",
        "CREATE TABLE omega.metric_observation",
        "CREATE TABLE omega.assumption_evidence",
        "CREATE TABLE omega.decision_assessment",
        "CREATE TABLE omega.enterprise_memory",
        "CREATE TABLE omega.audit_event",
        "ENABLE ROW LEVEL SECURITY",
        "FORCE ROW LEVEL SECURITY",
        "current_setting(''app.tenant_id'', true)",
        "WITH (security_invoker = true)",
        "CREATE VIEW omega.metric_velocity",
    ]
    for fragment in required:
        check(fragment in sql, f"migration missing required design element: {fragment}")
    check("uuid-ossp" not in sql, "unneeded uuid-ossp extension must not be installed")
    check("RECURSIVE_SYNC_MS" not in sql, "database migration must not add millisecond recursive polling")
    print("PostgreSQL schema design invariants: PASS")


if __name__ == "__main__":
    try:
        validate_manifests()
        validate_sql()
    except Exception as exc:  # fail CI with the exact invariant
        print(f"OMEGA ARTIFACT VALIDATION FAILED: {exc}", file=sys.stderr)
        raise

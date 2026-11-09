from __future__ import annotations

from pathlib import Path
import re
import shlex
import subprocess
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
    check(len(pod.get("containers", [])) == 1,
          "observer must contain exactly one validated regular container")
    check(not pod.get("initContainers") and not pod.get("ephemeralContainers"),
          "observer must not add unchecked init or ephemeral containers")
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
    check(len(backup_pod.get("containers", [])) == 1,
          "backup pod must contain exactly one validated regular container")
    check(not backup_pod.get("initContainers") and not backup_pod.get("ephemeralContainers"),
          "backup pod must not add unchecked init or ephemeral containers")
    backup_container = backup_pod["containers"][0]
    check("@sha256:REPLACE_WITH_VERIFIED_64_HEX_DIGEST" in backup_container["image"],
          "backup image must remain an explicit unverified digest placeholder")
    check("envFrom" not in backup_container,
          "backup must not import broad environment secrets")

    print("Kubernetes YAML invariants: PASS (templates are intentionally non-deployable placeholders)")



def _iter_yaml_strings(value):
    """Yield scalar strings from parsed YAML, including workflow run/command blocks."""
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from _iter_yaml_strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _iter_yaml_strings(item)


DELETE_OPTION = "-" * 2 + "delete"


def _contains_unsafe_backup_mirror_command(text: str) -> bool:
    """Detect direct AWS S3 sync commands carrying the destructive delete option.

    Shell tokenization preserves quoted global-option values and does not split
    command separators that occur inside quotes. This remains a repository-local
    static guard: it cannot resolve arbitrary shell expansion or indirect command
    construction, and it does not inspect remote images, live workloads or IAM.
    """
    global_options_with_values = {
        "--ca-bundle",
        "--cli-binary-format",
        "--cli-connect-timeout",
        "--cli-input-json",
        "--cli-input-yaml",
        "--cli-read-timeout",
        "--color",
        "--endpoint-url",
        "--output",
        "--profile",
        "--query",
        "--region",
    }
    normalized = re.sub(r"\\\r?\n[ \t]*", " ", text)

    for line in normalized.splitlines():
        lexer = shlex.shlex(line, posix=True, punctuation_chars=";&|")
        lexer.whitespace_split = True
        lexer.commenters = "#"
        try:
            tokens = list(lexer)
        except ValueError:
            # Malformed shell quoting must not make a suspicious command invisible.
            if re.search(r"\baws\b", line, re.IGNORECASE) and re.search(
                r"(?<![\w-])--delete\b", line, re.IGNORECASE
            ):
                return True
            continue

        command_tokens = []
        segments = []
        for token in tokens + [";"]:
            if token and all(char in ";&|" for char in token):
                segments.append(command_tokens)
                command_tokens = []
            else:
                command_tokens.append(token)

        for command in segments:
            for index, token in enumerate(command):
                if token.casefold() != "aws":
                    continue

                cursor = index + 1
                while cursor < len(command) and command[cursor].startswith("--"):
                    option = command[cursor].casefold()
                    cursor += 1
                    if "=" in option:
                        continue
                    # Required-value global options consume their value even when
                    # it resembles a command token (for example --profile s3).
                    if option in global_options_with_values:
                        if cursor < len(command):
                            cursor += 1
                    # For less common/optional flags, consume an ordinary value
                    # but preserve the actual "s3 sync" command boundary.
                    elif (
                        cursor < len(command)
                        and not command[cursor].startswith("--")
                        and not (
                            command[cursor].casefold() == "s3"
                            and cursor + 1 < len(command)
                            and command[cursor + 1].casefold() == "sync"
                        )
                    ):
                        cursor += 1

                if [part.casefold() for part in command[cursor:cursor + 2]] != ["s3", "sync"]:
                    continue
                has_delete = any(
                    part.casefold().split("=", 1)[0] == DELETE_OPTION
                    for part in command[cursor + 2:]
                )
                if has_delete:
                    return True

    return False

EXECUTABLE_SUFFIXES = frozenset({
    ".sh", ".bash", ".zsh", ".ps1", ".bat", ".cmd",
    ".py", ".rb", ".pl", ".php", ".js", ".mjs", ".cjs", ".ts",
    ".go", ".rs", ".java", ".jar", ".class",
    ".yaml", ".yml", ".json", ".tf", ".toml", ".ini", ".conf",
    ".properties", ".env", ".sql", ".gradle", ".xml",
})
EXECUTABLE_NAMES = frozenset({"Dockerfile", "Makefile", "Procfile"})


def _is_backup_scan_candidate(relative: Path, mode: str = "100644") -> bool:
    """Keep test and docs subdirectories in scope; skip only Markdown."""
    if relative.suffix.lower() == ".md":
        return False
    return (
        mode in {"100755", "120000"}
        or relative.suffix.lower() in EXECUTABLE_SUFFIXES
        or relative.name in EXECUTABLE_NAMES
    )


def validate_backup_mirror_delete_gate() -> None:
    """Fail CI if a tracked executable/configuration path reintroduces unsafe mirroring."""
    listing = subprocess.run(
        ["git", "ls-files", "-z"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    check(listing.returncode == 0, "cannot establish tracked-file inventory for backup safety scan")

    candidates = []
    for raw_path in listing.stdout.split("\0"):
        if not raw_path:
            continue
        relative = Path(raw_path)
        if _is_backup_scan_candidate(relative):
            candidates.append(relative)

    check(bool(candidates), "no tracked executable/configuration paths found for backup safety scan")

    # Prove the detector catches unsafe commands, including global AWS options
    # and quoted option values, before scanning real files.
    synthetic_unsafe = "aws s3 sync /source s3://destination " + DELETE_OPTION
    check(
        _contains_unsafe_backup_mirror_command(synthetic_unsafe),
        "negative fixture failed: the backup safety detector did not reject the unsafe mirror command",
    )
    profile_fixture = "aws --profile 'fixture profile' s3 sync /source s3://destination " + DELETE_OPTION
    check(
        _contains_unsafe_backup_mirror_command(profile_fixture),
        "negative fixture failed: the detector missed --profile before s3 sync",
    )
    query_fixture = "aws --query 'items[?name==a;b]' --profile 'fixture profile' s3 sync /source s3://destination " + DELETE_OPTION
    check(
        _contains_unsafe_backup_mirror_command(query_fixture),
        "negative fixture failed: quoted global-option values or separators hid the unsafe command",
    )
    check(
        not _contains_unsafe_backup_mirror_command("aws --profile 'fixture profile' s3 sync /source s3://destination"),
        "positive fixture failed: a safe profiled sync command was rejected",
    )
    check(
        not _contains_unsafe_backup_mirror_command("aws --profile 'fixture profile' ec2 describe-instances " + DELETE_OPTION),
        "positive fixture failed: an unrelated AWS command was rejected",
    )

    violations = []
    for relative in candidates:
        absolute = ROOT / relative
        try:
            source = absolute.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue

        probes = [source]
        if relative.suffix.lower() in {".yaml", ".yml"}:
            try:
                parsed = list(yaml.safe_load_all(source))
                probes.extend(_iter_yaml_strings(parsed))
            except yaml.YAMLError:
                # The raw-file scan still applies; malformed YAML is handled by its own validators.
                pass

        if any(_contains_unsafe_backup_mirror_command(probe) for probe in probes):
            violations.append(relative.as_posix())

    check(
        not violations,
        "unsafe backup mirror command found in tracked executable/configuration path(s): "
        + ", ".join(sorted(set(violations))),
    )
    print(
        "Backup safety CI gate: PASS "
        f"({len(candidates)} tracked executable/configuration paths scanned; "
        "unsafe-command negative fixture rejected)"
    )


def validate_sql() -> None:
    baseline_sql = (ROOT / "db" / "migrations" / "0001_omega_core.sql").read_text(encoding="utf-8")
    security_sql = (ROOT / "db" / "migrations" / "0002_authenticated_tenant_binding.sql").read_text(encoding="utf-8")
    required_baseline = [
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
        "WITH (security_invoker = true)",
        "CREATE VIEW omega.metric_velocity",
    ]
    for fragment in required_baseline:
        check(fragment in baseline_sql, f"baseline migration missing design element: {fragment}")

    required_security = [
        "CREATE TABLE omega.tenant_database_role",
        "database_role_oid oid NOT NULL",
        "binding.database_role_oid =",
        "must be run by a PostgreSQL superuser",
        "CREATE OR REPLACE FUNCTION omega.current_tenant_id()",
        "SECURITY DEFINER",
        "SET search_path = pg_catalog, omega, pg_temp",
        "WHERE binding.database_role = session_user",
        "REVOKE ALL PRIVILEGES ON TABLE omega.tenant_database_role FROM PUBLIC",
        "DROP POLICY IF EXISTS tenant_isolation",
        "CREATE POLICY tenant_isolation",
        "omega.current_tenant_id()",
        "CREATE TRIGGER audit_event_no_update_delete",
        "CREATE TRIGGER audit_event_no_truncate",
    ]
    for fragment in required_security:
        check(fragment in security_sql, f"tenant-security migration missing design element: {fragment}")
    executable_security_sql = re.sub(r"(?m)^\s*--.*$", "", security_sql)
    check("current_setting" not in executable_security_sql,
          "hardened tenant policy must not rely on a client-writable session GUC")
    check("uuid-ossp" not in baseline_sql + security_sql,
          "unneeded uuid-ossp extension must not be installed")
    check("RECURSIVE_SYNC_MS" not in baseline_sql + security_sql,
          "database migration must not add millisecond recursive polling")
    print("PostgreSQL schema + authenticated tenant-binding + audit controls: PASS")


if __name__ == "__main__":
    try:
        validate_manifests()
        validate_backup_mirror_delete_gate()
        validate_sql()
    except Exception as exc:  # fail CI with the exact invariant
        print(f"OMEGA ARTIFACT VALIDATION FAILED: {exc}", file=sys.stderr)
        raise

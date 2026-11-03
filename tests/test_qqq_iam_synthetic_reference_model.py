"""Positive and negative tests for the synthetic QQQ IAM reference model."""
from __future__ import annotations

import sys
import unittest
from dataclasses import replace
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from qqq_iam_synthetic_reference_model import (
    AuthorizationRequest,
    SyntheticDelegation,
    SyntheticGrant,
    SyntheticIdentity,
    authorize,
)


class SyntheticIamReferenceModelTests(unittest.TestCase):
    def setUp(self) -> None:
        self.now = 100
        self.identity = SyntheticIdentity(
            issuer="fixture-issuer",
            subject="agent:research-01",
            workload_id="workload-01",
            environment="test",
            config_digest="sha256:fixture-config",
            tenant_id="tenant-a",
        )
        self.request = AuthorizationRequest(
            subject=self.identity.subject,
            issuer=self.identity.issuer,
            workload_id=self.identity.workload_id,
            environment=self.identity.environment,
            config_digest=self.identity.config_digest,
            audience="qqq-test-api",
            scope="research:read",
            tenant_id="tenant-a",
        )
        self.grant = self.make_grant(
            subject=self.identity.subject,
            audience="qqq-test-api",
            scopes=frozenset({"research:read"}),
            issued_at=90,
            expires_at=110,
        )

    def make_grant(self, *args, **kwargs):
        kwargs.setdefault("tenant_id", "tenant-a")
        return SyntheticGrant(*args, **kwargs)

    def make_delegation(self, *args, **kwargs):
        kwargs.setdefault("tenant_id", "tenant-a")
        return SyntheticDelegation(*args, **kwargs)

    def test_valid_bound_identity_and_live_grant_are_allowed(self) -> None:
        result = authorize(self.identity, self.request, self.now, grant=self.grant)
        self.assertEqual((result.allowed, result.reason), (True, "AUTHORIZED"))

    def test_missing_identity_is_denied(self) -> None:
        self.assertEqual(
            authorize(None, self.request, self.now, grant=self.grant).reason,
            "IDENTITY_MISSING",
        )

    def test_unknown_or_impersonated_subject_is_denied(self) -> None:
        request = AuthorizationRequest(**{**self.request.__dict__, "subject": "agent:other"})
        self.assertEqual(
            authorize(self.identity, request, self.now, grant=self.grant).reason,
            "IDENTITY_BINDING_MISMATCH",
        )

    def test_workload_environment_or_configuration_mismatch_is_denied(self) -> None:
        identity = SyntheticIdentity(
            self.identity.issuer, self.identity.subject, "workload-other",
            self.identity.environment, self.identity.config_digest, self.identity.tenant_id,
        )
        self.assertEqual(
            authorize(identity, self.request, self.now, grant=self.grant).reason,
            "IDENTITY_BINDING_MISMATCH",
        )

    def test_human_or_wrong_issuer_identity_is_not_accepted_as_agent(self) -> None:
        identity = SyntheticIdentity(
            "untrusted-issuer", self.identity.subject, self.identity.workload_id,
            self.identity.environment, self.identity.config_digest, self.identity.tenant_id,
        )
        self.assertEqual(
            authorize(identity, self.request, self.now, grant=self.grant).reason,
            "IDENTITY_BINDING_MISMATCH",
        )

    def test_idle_agent_without_grant_has_no_standing_privilege(self) -> None:
        self.assertEqual(
            authorize(self.identity, self.request, self.now).reason,
            "NO_ACTIVE_GRANT",
        )

    def test_wrong_subject_grant_is_denied(self) -> None:
        grant = self.make_grant(
            "agent:other", self.grant.audience, self.grant.scopes, 90, 110
        )
        self.assertEqual(
            authorize(self.identity, self.request, self.now, grant=grant).reason,
            "GRANT_SUBJECT_MISMATCH",
        )

    def test_wrong_audience_is_denied(self) -> None:
        grant = self.make_grant(
            self.grant.subject, "other-api", self.grant.scopes, 90, 110
        )
        self.assertEqual(
            authorize(self.identity, self.request, self.now, grant=grant).reason,
            "GRANT_AUDIENCE_MISMATCH",
        )

    def test_expired_grant_is_denied_at_expiry_boundary(self) -> None:
        grant = self.make_grant(
            self.grant.subject, self.grant.audience, self.grant.scopes, 90, 100
        )
        self.assertEqual(
            authorize(self.identity, self.request, self.now, grant=grant).reason,
            "GRANT_INACTIVE",
        )

    def test_revoked_grant_is_denied(self) -> None:
        grant = self.make_grant(
            self.grant.subject, self.grant.audience, self.grant.scopes,
            90, 110, revoked=True,
        )
        self.assertEqual(
            authorize(self.identity, self.request, self.now, grant=grant).reason,
            "GRANT_INACTIVE",
        )

    def test_ungranted_scope_is_denied(self) -> None:
        request = AuthorizationRequest(**{**self.request.__dict__, "scope": "finance:write"})
        self.assertEqual(
            authorize(self.identity, request, self.now, grant=self.grant).reason,
            "SCOPE_NOT_GRANTED",
        )

    def test_valid_attenuated_delegation_is_allowed(self) -> None:
        parent = self.make_grant(
            "agent:parent", "qqq-test-api",
            frozenset({"research:read", "research:write"}), 90, 120,
        )
        delegation = self.make_delegation(
            "agent:parent", self.identity.subject, "qqq-test-api",
            frozenset({"research:read"}), 95, 105,
        )
        result = authorize(
            self.identity, self.request, self.now,
            parent_grant=parent, delegation=delegation,
        )
        self.assertEqual(
            (result.allowed, result.reason),
            (True, "AUTHORIZED_VIA_BOUNDED_DELEGATION"),
        )

    def test_delegation_cannot_expand_parent_scope(self) -> None:
        parent = self.make_grant(
            "agent:parent", "qqq-test-api", frozenset({"research:read"}), 90, 120
        )
        delegation = self.make_delegation(
            "agent:parent", self.identity.subject, "qqq-test-api",
            frozenset({"research:read", "finance:write"}), 95, 105,
        )
        self.assertEqual(
            authorize(
                self.identity, self.request, self.now,
                parent_grant=parent, delegation=delegation,
            ).reason,
            "DELEGATION_EXCEEDS_PARENT_SCOPE",
        )

    def test_revoked_parent_grant_invalidates_delegation(self) -> None:
        parent = self.make_grant(
            "agent:parent", "qqq-test-api", frozenset({"research:read"}),
            90, 120, revoked=True,
        )
        delegation = self.make_delegation(
            "agent:parent", self.identity.subject, "qqq-test-api",
            frozenset({"research:read"}), 95, 105,
        )
        self.assertEqual(
            authorize(
                self.identity, self.request, self.now,
                parent_grant=parent, delegation=delegation,
            ).reason,
            "PARENT_GRANT_INACTIVE",
        )

    def test_expired_delegation_is_denied(self) -> None:
        parent = self.make_grant(
            "agent:parent", "qqq-test-api", frozenset({"research:read"}), 90, 120
        )
        delegation = self.make_delegation(
            "agent:parent", self.identity.subject, "qqq-test-api",
            frozenset({"research:read"}), 90, 100,
        )
        self.assertEqual(
            authorize(
                self.identity, self.request, self.now,
                parent_grant=parent, delegation=delegation,
            ).reason,
            "DELEGATION_INACTIVE",
        )

    def test_ambiguous_direct_and_delegated_authority_is_denied(self) -> None:
        delegation = self.make_delegation(
            "agent:parent", self.identity.subject, "qqq-test-api",
            frozenset({"research:read"}), 95, 105,
        )
        parent = self.make_grant(
            "agent:parent", "qqq-test-api", frozenset({"research:read"}), 90, 120
        )
        self.assertEqual(
            authorize(
                self.identity, self.request, self.now, grant=self.grant,
                parent_grant=parent, delegation=delegation,
            ).reason,
            "AMBIGUOUS_AUTHORITY_PATH",
        )


    def test_wildcard_grant_scope_is_denied(self) -> None:
        grant = self.make_grant(
            self.identity.subject, self.grant.audience, frozenset({"*"}), 90, 110
        )
        self.assertEqual(
            authorize(self.identity, self.request, self.now, grant=grant).reason,
            "GRANT_SCOPE_TOO_BROAD",
        )

    def test_wildcard_parent_scope_is_denied(self) -> None:
        parent = self.make_grant(
            "agent:parent", "qqq-test-api", frozenset({"*"}), 90, 120
        )
        delegation = self.make_delegation(
            "agent:parent", self.identity.subject, "qqq-test-api",
            frozenset({"research:read"}), 95, 105,
        )
        self.assertEqual(
            authorize(
                self.identity, self.request, self.now,
                parent_grant=parent, delegation=delegation,
            ).reason,
            "PARENT_SCOPE_TOO_BROAD",
        )

    def test_wildcard_delegation_scope_is_denied(self) -> None:
        parent = self.make_grant(
            "agent:parent", "qqq-test-api",
            frozenset({"research:read", "finance:write"}), 90, 120,
        )
        delegation = self.make_delegation(
            "agent:parent", self.identity.subject, "qqq-test-api",
            frozenset({"*"}), 95, 105,
        )
        self.assertEqual(
            authorize(
                self.identity, self.request, self.now,
                parent_grant=parent, delegation=delegation,
            ).reason,
            "DELEGATION_SCOPE_TOO_BROAD",
        )


    def test_request_from_another_tenant_is_denied(self) -> None:
        request = replace(self.request, tenant_id="tenant-b")
        self.assertEqual(
            authorize(self.identity, request, self.now, grant=self.grant).reason,
            "IDENTITY_BINDING_MISMATCH",
        )

    def test_grant_from_another_tenant_is_denied(self) -> None:
        grant = replace(self.grant, tenant_id="tenant-b")
        self.assertEqual(
            authorize(self.identity, self.request, self.now, grant=grant).reason,
            "GRANT_TENANT_MISMATCH",
        )

    def test_delegation_from_another_tenant_is_denied(self) -> None:
        parent = self.make_grant(
            "agent:parent", "qqq-test-api", frozenset({"research:read"}), 90, 120,
        )
        delegation = replace(
            self.make_delegation(
                "agent:parent", self.identity.subject, "qqq-test-api",
                frozenset({"research:read"}), 95, 105,
            ),
            tenant_id="tenant-b",
        )
        self.assertEqual(
            authorize(
                self.identity, self.request, self.now,
                parent_grant=parent, delegation=delegation,
            ).reason,
            "DELEGATION_TENANT_MISMATCH",
        )

    def test_missing_tenant_context_fails_closed(self) -> None:
        identity = replace(self.identity, tenant_id="")
        self.assertEqual(
            authorize(identity, self.request, self.now, grant=self.grant).reason,
            "IDENTITY_INCOMPLETE",
        )


if __name__ == "__main__":
    unittest.main()

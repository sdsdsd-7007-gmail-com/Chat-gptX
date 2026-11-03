"""Synthetic, deterministic reference model for QQQ agent-authorization tests.

This is a test fixture model, not an identity provider, cryptographic verifier,
production policy decision point, or credential implementation.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import FrozenSet, Optional


@dataclass(frozen=True)
class SyntheticIdentity:
    issuer: str
    subject: str
    workload_id: str
    environment: str
    config_digest: str
    tenant_id: str = ""


@dataclass(frozen=True)
class SyntheticGrant:
    subject: str
    audience: str
    scopes: FrozenSet[str]
    issued_at: int
    expires_at: int
    revoked: bool = False
    tenant_id: str = ""


@dataclass(frozen=True)
class SyntheticDelegation:
    parent_subject: str
    child_subject: str
    audience: str
    scopes: FrozenSet[str]
    issued_at: int
    expires_at: int
    revoked: bool = False
    tenant_id: str = ""


@dataclass(frozen=True)
class AuthorizationRequest:
    subject: str
    issuer: str
    workload_id: str
    environment: str
    config_digest: str
    audience: str
    scope: str
    tenant_id: str = ""


@dataclass(frozen=True)
class Decision:
    allowed: bool
    reason: str


def _active(issued_at: int, expires_at: int, revoked: bool, now: int) -> bool:
    return not revoked and issued_at <= now < expires_at and expires_at > issued_at


def _has_only_narrow_scopes(scopes: FrozenSet[str]) -> bool:
    return bool(scopes) and all(scope.strip() and "*" not in scope for scope in scopes)


def authorize(
    identity: Optional[SyntheticIdentity],
    request: AuthorizationRequest,
    now: int,
    grant: Optional[SyntheticGrant] = None,
    parent_grant: Optional[SyntheticGrant] = None,
    delegation: Optional[SyntheticDelegation] = None,
) -> Decision:
    """Return a deterministic allow/deny decision using synthetic fixture data."""
    if identity is None:
        return Decision(False, "IDENTITY_MISSING")
    if not all((identity.issuer, identity.subject, identity.workload_id,
                identity.environment, identity.config_digest, identity.tenant_id,
                request.tenant_id)):
        return Decision(False, "IDENTITY_INCOMPLETE")
    if (
        identity.issuer != request.issuer
        or identity.subject != request.subject
        or identity.workload_id != request.workload_id
        or identity.environment != request.environment
        or identity.config_digest != request.config_digest
        or identity.tenant_id != request.tenant_id
    ):
        return Decision(False, "IDENTITY_BINDING_MISMATCH")

    if delegation is not None:
        if grant is not None:
            return Decision(False, "AMBIGUOUS_AUTHORITY_PATH")
        if parent_grant is None:
            return Decision(False, "PARENT_GRANT_MISSING")
        if parent_grant.tenant_id != identity.tenant_id or delegation.tenant_id != identity.tenant_id:
            return Decision(False, "DELEGATION_TENANT_MISMATCH")
        if parent_grant.subject != delegation.parent_subject:
            return Decision(False, "PARENT_SUBJECT_MISMATCH")
        if not _active(parent_grant.issued_at, parent_grant.expires_at,
                       parent_grant.revoked, now):
            return Decision(False, "PARENT_GRANT_INACTIVE")
        if parent_grant.audience != request.audience:
            return Decision(False, "PARENT_AUDIENCE_MISMATCH")
        if not _has_only_narrow_scopes(parent_grant.scopes):
            return Decision(False, "PARENT_SCOPE_TOO_BROAD")
        if delegation.parent_subject == delegation.child_subject:
            return Decision(False, "DELEGATION_SUBJECT_INVALID")
        if delegation.child_subject != identity.subject:
            return Decision(False, "DELEGATION_CHILD_MISMATCH")
        if delegation.audience != request.audience:
            return Decision(False, "DELEGATION_AUDIENCE_MISMATCH")
        if not _active(delegation.issued_at, delegation.expires_at,
                       delegation.revoked, now):
            return Decision(False, "DELEGATION_INACTIVE")
        if not _has_only_narrow_scopes(delegation.scopes):
            return Decision(False, "DELEGATION_SCOPE_TOO_BROAD")
        if not delegation.scopes.issubset(parent_grant.scopes):
            return Decision(False, "DELEGATION_EXCEEDS_PARENT_SCOPE")
        if request.scope not in delegation.scopes:
            return Decision(False, "SCOPE_NOT_DELEGATED")
        return Decision(True, "AUTHORIZED_VIA_BOUNDED_DELEGATION")

    if grant is None:
        return Decision(False, "NO_ACTIVE_GRANT")
    if grant.tenant_id != identity.tenant_id:
        return Decision(False, "GRANT_TENANT_MISMATCH")
    if grant.subject != identity.subject:
        return Decision(False, "GRANT_SUBJECT_MISMATCH")
    if grant.audience != request.audience:
        return Decision(False, "GRANT_AUDIENCE_MISMATCH")
    if not _active(grant.issued_at, grant.expires_at, grant.revoked, now):
        return Decision(False, "GRANT_INACTIVE")
    if not _has_only_narrow_scopes(grant.scopes):
        return Decision(False, "GRANT_SCOPE_TOO_BROAD")
    if request.scope not in grant.scopes:
        return Decision(False, "SCOPE_NOT_GRANTED")
    return Decision(True, "AUTHORIZED")

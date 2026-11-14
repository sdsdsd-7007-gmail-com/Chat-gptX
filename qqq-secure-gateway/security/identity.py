from dataclasses import dataclass

@dataclass(frozen=True)
class IdentityRegistry:
    scopes_by_identity: dict[str, frozenset[str]]

    def validate(self, identity: str, required_scope: str) -> bool:
        return required_scope in self.scopes_by_identity.get(identity, frozenset())

# Explicitly test-only sample identities. Replace with a verified identity provider
# and centrally governed policy before any non-test use.
TEST_IDENTITIES = IdentityRegistry({
    "SERVICE-GPT-EXT-01": frozenset({"dispatch:webhook", "telemetry:read"}),
    "UNIT-ALPHA-01": frozenset({"dispatch:webhook", "telemetry:write"}),
    "READ-ONLY-AUDITOR-01": frozenset({"audit:read"}),
})

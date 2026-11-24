from __future__ import annotations

import copy

from _support import assert_invalid, assert_valid, load_contract


def main() -> None:
    validator, example = load_contract("standards")
    assert_valid(validator, example)

    invalid = copy.deepcopy(example)
    invalid["organization"] = "UNKNOWN_AUTHORITY"
    assert_invalid(validator, invalid)

    invalid_uri = copy.deepcopy(example)
    invalid_uri["canonical_uri"] = "not-a-uri"
    assert_invalid(validator, invalid_uri)

    print("PASS standards registry: Draft 2020-12 meta-schema, example, organization enum and URI negatives")


if __name__ == "__main__":
    main()

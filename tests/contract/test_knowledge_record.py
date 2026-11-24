from __future__ import annotations

import copy

from _support import assert_invalid, assert_valid, load_contract


def main() -> None:
    validator, example = load_contract("knowledge")
    assert_valid(validator, example)

    invalid = copy.deepcopy(example)
    invalid["truth_state"] = "guaranteed"
    assert_invalid(validator, invalid)

    invalid_timestamp = copy.deepcopy(example)
    invalid_timestamp["recorded_at"] = "yesterday"
    assert_invalid(validator, invalid_timestamp)

    print("PASS knowledge DNA: Draft 2020-12 meta-schema, example, truth-state enum and timestamp negatives")


if __name__ == "__main__":
    main()

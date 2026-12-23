def adversary(oracle) -> int:
    view = oracle.challenge(None)
    r = view["release"]
    # From 6 up, r is e^ε times
    # more likely with count 6
    # than with count 5. From 5
    # down, it is the other way
    # round. So return the count
    # on the same side as r.
    return 1 if r >= 6 else 0

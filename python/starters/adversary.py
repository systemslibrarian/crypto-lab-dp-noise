def adversary(oracle) -> int:
    view = oracle.challenge(None)
    r = view["release"]
    # r is the noisy count, an int.
    # view["candidates"] is [5, 6].
    # Return 0 for true count 5
    # or 1 for true count 6.
    # TODO: which count is more
    # likely to give this r?
    return 0

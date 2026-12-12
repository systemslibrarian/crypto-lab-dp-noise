def adversary(oracle) -> int:
    """Return the hidden neighboring world, exactly 0 or 1."""
    view = oracle.challenge(None)
    # TODO: use the released count and the two public candidates.
    _ = view
    return 0

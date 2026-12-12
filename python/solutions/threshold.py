def adversary(oracle) -> int:
    view = oracle.challenge(None)
    return 1 if view["release"] >= view["candidates"][1] else 0

"""Public constructor and shared fixture adapter."""

from labkit.game import DPNoiseGame, fixture_view


def create_game(mode="epsilon-one", randbelow=None):
    """Create one fresh neighboring-count distinguishing game."""
    return DPNoiseGame(mode) if randbelow is None else DPNoiseGame(mode, randbelow)


__all__ = ["create_game", "fixture_view"]

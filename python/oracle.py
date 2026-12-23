"""The game of this kit: create_game() makes one fresh game, as the page does for every game.

run_game.py calls create_game() and keeps the game in its own process. Your
program only gets an oracle with one method, challenge.
"""

from labkit.game import MODES, DPNoiseGame, GameError, fixture_view

EXERCISES = MODES


def create_game(exercise="epsilon-one"):
    """Create a fresh game: new fair hidden bit, new exact discrete-Laplace noise."""
    return DPNoiseGame(exercise)


__all__ = ["EXERCISES", "DPNoiseGame", "GameError", "create_game", "fixture_view"]

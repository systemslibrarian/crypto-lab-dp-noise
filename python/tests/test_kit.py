import json
import math
import random
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from labkit.game import DPNoiseGame, GameError, fixture_view  # noqa: E402
from solutions.threshold import adversary as threshold  # noqa: E402


class SeededBelow:
    def __init__(self, seed):
        self.random = random.Random(seed)

    def __call__(self, upper):
        return self.random.randrange(upper)


class KitTests(unittest.TestCase):
    def test_shared_browser_python_fixtures(self):
        cases = json.loads((ROOT / "fixtures" / "vectors.json").read_text(encoding="utf-8"))
        for case in cases:
            self.assertEqual(fixture_view(case), case["view"], case["name"])

    def test_contract_types_budget_and_sticky_failure(self):
        malformed = DPNoiseGame("epsilon-one", bit=0, noise=0)
        with self.assertRaisesRegex(GameError, r"challenge\(None\)"):
            malformed.challenge(0)
        with self.assertRaisesRegex(GameError, r"challenge\(None\)"):
            malformed.challenge(None)
        for answer in (True, False, -1, 2, "0", None):
            invalid = DPNoiseGame("epsilon-one", bit=0, noise=0)
            with self.assertRaisesRegex(GameError, "integer 0 or 1"):
                invalid.finish(answer)
        repeated = DPNoiseGame("epsilon-one", bit=1, noise=0)
        repeated.challenge(None)
        with self.assertRaisesRegex(GameError, "one challenge"):
            repeated.challenge(None)

    def test_threshold_rule_for_scripted_noise(self):
        cases = ((0, -1, 0), (0, 0, 0), (0, 1, 1), (1, -1, 0), (1, 0, 1), (1, 1, 1))
        for bit, noise, expected in cases:
            game = DPNoiseGame("epsilon-one", bit=bit, noise=noise)
            view = game.challenge(None)
            guess = 1 if view["release"] >= 6 else 0
            self.assertEqual(guess, expected)

    def test_seeded_solution_matches_theory(self):
        settings = {"epsilon-tenth": 0.1, "epsilon-one": 1.0, "epsilon-five": 5.0}
        trials = 10_000
        for mode, epsilon in settings.items():
            source = SeededBelow(f"dp-noise/{mode}")
            wins = 0
            for _ in range(trials):
                game = DPNoiseGame(mode, source)
                wins += int(game.finish(threshold(game)))
            expected = math.exp(epsilon) / (1 + math.exp(epsilon))
            self.assertLess(abs(wins / trials - expected), 0.02, mode)


if __name__ == "__main__":
    unittest.main()

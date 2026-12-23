import json
import math
import random
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import oracle  # noqa: E402
import run_game  # noqa: E402
from labkit import helpers  # noqa: E402
from labkit.game import (  # noqa: E402
    EPSILON,
    BAD_ANSWER,
    BAD_ARGUMENT,
    CLOSED,
    SECOND_CALL,
    DPNoiseGame,
    GameError,
    fixture_view,
    sample_discrete_laplace,
)
from solutions.threshold import adversary as threshold  # noqa: E402

SOLUTION = (ROOT / "solutions" / "threshold.py").read_text(encoding="utf-8")
STARTER = (ROOT / "starters" / "adversary.py").read_text(encoding="utf-8")
ANSWERS = json.loads((ROOT / "fixtures" / "answers.json").read_text(encoding="utf-8"))["cases"]


class SeededBelow:
    def __init__(self, seed):
        self.random = random.Random(seed)

    def __call__(self, upper):
        return self.random.randrange(upper)


def play(source, games, mode="epsilon-five", time_limit=run_game.TIME_LIMIT):
    """Play `games` fresh games through the separate process; return outcomes or the stop message."""
    outcomes = []
    try:
        with run_game.Runner(source, time_limit=time_limit) as runner:
            for _ in range(games):
                outcomes.append(runner.play(oracle.create_game(mode)))
    except run_game.GameStopped as stop:
        return outcomes, str(stop)
    return outcomes, None


class GameTests(unittest.TestCase):
    def test_shared_browser_python_fixtures(self):
        cases = json.loads((ROOT / "fixtures" / "vectors.json").read_text(encoding="utf-8"))
        for case in cases:
            self.assertEqual(fixture_view(case), case["view"], case["name"])

    def test_view_has_only_public_fields(self):
        game = DPNoiseGame("epsilon-tenth", bit=1, noise=-4)
        view = game.challenge(None)
        self.assertEqual(view, {"release": 2, "candidates": [5, 6], "epsilon": {"numerator": 1, "denominator": 10}})
        view["candidates"][0] = 99
        view["release"] = 6
        self.assertEqual(game._view["candidates"], [5, 6])
        self.assertEqual(game._view["release"], 2)
        self.assertFalse(hasattr(game, "bit"))
        self.assertEqual(game.finish(1).won, True)

    def test_argument_and_one_call(self):
        malformed = DPNoiseGame("epsilon-one", bit=0, noise=0)
        with self.assertRaisesRegex(GameError, r"^Call challenge\(None\)\.$"):
            malformed.challenge(0)
        for argument in ([], [None, None], "None", False):
            with self.assertRaisesRegex(GameError, r"challenge\(None\)"):
                DPNoiseGame("epsilon-one", bit=0, noise=0).challenge(argument)
        repeated = DPNoiseGame("epsilon-one", bit=1, noise=0)
        repeated.challenge(None)
        with self.assertRaisesRegex(GameError, re.escape(SECOND_CALL)):
            repeated.challenge(None)

    def test_first_broken_rule_ends_the_game(self):
        caught = DPNoiseGame("epsilon-one", bit=0, noise=0)
        with self.assertRaises(GameError):
            caught.challenge(1)
        for later in (lambda: caught.challenge(None), lambda: caught.finish(0)):
            with self.assertRaisesRegex(GameError, r"^Call challenge\(None\)\.$"):
                later()
        twice = DPNoiseGame("epsilon-one", bit=0, noise=0)
        twice.challenge(None)
        with self.assertRaises(GameError):
            twice.challenge(None)
        with self.assertRaisesRegex(GameError, re.escape(SECOND_CALL)):
            twice.finish(0)

    def test_answers_and_closed_game(self):
        for answer in (True, False, -1, 2, "0", None, 1.0, [1]):
            with self.assertRaisesRegex(GameError, f"^{re.escape(BAD_ANSWER)}$"):
                DPNoiseGame("epsilon-one", bit=0, noise=0).finish(answer)
        game = DPNoiseGame("epsilon-one", bit=1, noise=0)
        outcome = game.finish(1)
        self.assertEqual((outcome.won, outcome.bit, outcome.guess), (True, 1, 1))
        self.assertEqual(outcome.title, "Correct neighboring world")
        self.assertEqual(outcome.detail, "Your guess was 1; the hidden world was 1.")
        with self.assertRaisesRegex(GameError, re.escape(CLOSED)):
            game.finish(1)
        with self.assertRaisesRegex(GameError, re.escape(CLOSED)):
            game.challenge(None)
        lost = DPNoiseGame("epsilon-one", bit=0, noise=0).finish(1)
        self.assertEqual((lost.won, lost.title), (False, "Incorrect neighboring world"))

    def test_messages_are_the_page_messages(self):
        page = (ROOT.parent / "src" / "challenge" / "dp-noise.ts")
        if not page.exists():
            self.skipTest("the page source is not next to the kit")
        source = page.read_text(encoding="utf-8")
        for message in (BAD_ARGUMENT, SECOND_CALL, BAD_ANSWER, CLOSED):
            self.assertIn(f"'{message}'", source)

    def test_threshold_rule_for_scripted_noise(self):
        cases = ((0, -1, 0), (0, 0, 0), (0, 1, 1), (1, -1, 0), (1, 0, 1), (1, 1, 1))
        for bit, noise, expected in cases:
            game = DPNoiseGame("epsilon-one", bit=bit, noise=noise)
            self.assertEqual(threshold(game), expected)

    def test_seeded_solution_matches_theory_and_constant_control_stays_at_half(self):
        settings = {"epsilon-tenth": 0.1, "epsilon-one": 1.0, "epsilon-five": 5.0}
        trials = 10_000
        for mode, epsilon in settings.items():
            source = SeededBelow(f"dp-noise/{mode}")
            wins = 0
            zero_wins = 0
            for _ in range(trials):
                game = DPNoiseGame(mode, source)
                wins += int(game.finish(threshold(game)).won)
                zero_wins += int(DPNoiseGame(mode, source).finish(0).won)
            expected = math.exp(epsilon) / (1 + math.exp(epsilon))
            self.assertLess(abs(wins / trials - expected), 0.02, mode)
            self.assertLess(abs(zero_wins / trials - 0.5), 0.02, mode)

    def test_noise_distribution(self):
        # Pr[noise = 0] = (1 - p) / (1 + p) with p = exp(-epsilon); the noise is symmetric.
        draw = SeededBelow("dp-noise/noise")
        for mode, epsilon in (("epsilon-one", 1.0), ("epsilon-five", 5.0)):
            self.assertEqual(EPSILON[mode], epsilon)
            samples = [sample_discrete_laplace(draw, EPSILON[mode]) for _ in range(20_000)]
            p = math.exp(-epsilon)
            self.assertAlmostEqual(samples.count(0) / len(samples), (1 - p) / (1 + p), delta=0.015)
            self.assertLess(abs(sum(samples) / len(samples)), 0.05)

    def test_real_games_draw_fresh_secrets(self):
        bits = set()
        releases = set()
        for _ in range(300):
            game = oracle.create_game("epsilon-tenth")
            releases.add(game.challenge(None)["release"])
            bits.add(game._bit)
        self.assertEqual(bits, {0, 1})
        self.assertGreater(len(releases), 10)


class RunnerTests(unittest.TestCase):
    def test_solution_wins_and_starter_stays_at_chance(self):
        outcomes, stopped = play(SOLUTION, 40)
        self.assertIsNone(stopped)
        self.assertGreaterEqual(sum(outcome.won for outcome in outcomes), 37)
        outcomes, stopped = play(STARTER, 40)
        self.assertIsNone(stopped)
        self.assertEqual({outcome.guess for outcome in outcomes}, {0})

    def test_page_and_kit_decide_every_listed_answer_alike(self):
        for case in ANSWERS:
            with self.subTest(case["name"]):
                outcomes, stopped = play(case["source"], 3)
                if case["outcome"] == "complete":
                    self.assertIsNone(stopped)
                    self.assertEqual(len(outcomes), 3)
                else:
                    self.assertEqual(outcomes, [])
                    self.assertIn(case["message"], stopped)

    def test_program_cannot_reach_the_game(self):
        search = (
            "import gc, sys\n"
            "def adversary(oracle) -> int:\n"
            "    names = {'DPNoiseGame', 'Runner', 'Outcome'}\n"
            "    found = [type(o).__name__ for o in gc.get_objects() if type(o).__name__ in names]\n"
            "    frame = sys._getframe()\n"
            "    while frame is not None:\n"
            "        found += [k for k in frame.f_locals if k in ('game', 'runner')]\n"
            "        frame = frame.f_back\n"
            "    if found or hasattr(oracle, '_bit') or dir(oracle) != ['challenge']:\n"
            "        raise RuntimeError(f'reached {found}')\n"
            "    return 0\n"
        )
        outcomes, stopped = play(search, 2)
        self.assertIsNone(stopped)
        self.assertEqual(len(outcomes), 2)
        # The same search does find a game that lives in its own process.
        namespace = {}
        exec(compile(search, "<search>", "exec"), namespace)
        game = DPNoiseGame("epsilon-one")
        with self.assertRaisesRegex(RuntimeError, "reached"):
            namespace["adversary"](game)
        del game

    def test_time_limit(self):
        slow = "import time\ndef adversary(oracle) -> int:\n    time.sleep(5)\n    return 0\n"
        outcomes, stopped = play(slow, 1, time_limit=0.5)
        self.assertEqual(outcomes, [])
        self.assertIn("took longer than 0.5 seconds", stopped)
        self.assertEqual(run_game.TIME_LIMIT, 4.0)

    def test_async_program_and_missing_await(self):
        awaited = (
            "async def adversary(oracle) -> int:\n"
            "    view = await oracle.challenge(None)\n"
            "    return 1 if view['release'] >= 6 else 0\n"
        )
        outcomes, stopped = play(awaited, 5)
        self.assertIsNone(stopped)
        self.assertEqual(len(outcomes), 5)
        forgotten = "async def adversary(oracle) -> int:\n    oracle.challenge(None)\n    return 0\n"
        outcomes, stopped = play(forgotten, 1)
        self.assertIn("Await every oracle.challenge call", stopped)

    def test_helpers_are_the_page_helpers(self):
        self.assertEqual(helpers.__all__, ["hex", "xor", "blocks", "concat", "equal", "complement", "fill"])
        uses = "def adversary(oracle) -> int:\n    return 1 if fill(2, 1) == bytes([1, 1]) else 0\n"
        outcomes, stopped = play(uses, 1)
        self.assertIsNone(stopped)
        self.assertEqual(outcomes[0].guess, 1)

    def test_run_game_as_a_command(self):
        command = [sys.executable, str(ROOT / "run_game.py")]
        done = subprocess.run(command + [str(ROOT / "solutions" / "threshold.py"), "--mode", "epsilon-five", "--trials", "20"],
                              capture_output=True, text=True, timeout=120, cwd=str(ROOT))
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("epsilon-five:", done.stdout)
        self.assertIn("signed advantage", done.stdout)
        self.assertIn("game 20:", done.stdout)
        with tempfile.TemporaryDirectory() as folder:
            cheat = Path(folder) / "cheat.py"
            cheat.write_text("def adversary(oracle) -> int:\n    return oracle.bit\n", encoding="utf-8")
            stopped = subprocess.run(command + [str(cheat), "--trials", "10"],
                                     capture_output=True, text=True, timeout=120, cwd=str(ROOT))
        self.assertEqual(stopped.returncode, 1)
        self.assertIn("game 1 stopped: Line 2: AttributeError: The oracle has no method 'bit'", stopped.stdout)
        refused = subprocess.run(command + [str(ROOT / "starters" / "adversary.py"), "--trials", "0"],
                                 capture_output=True, text=True, timeout=60, cwd=str(ROOT))
        self.assertNotEqual(refused.returncode, 0)
        self.assertIn("--trials must be from 1 to 10000", refused.stderr)


if __name__ == "__main__":
    unittest.main()

"""The neighboring-count game of this lab, for the take-home kit.

The page plays the same game in the browser (src/challenge/dp-noise.ts). This
copy draws the same exact discrete-Laplace noise from Python's `secrets`
module, with integer comparisons only, as the page does.

Your program never gets this object: run_game.py keeps it in its own process
and gives your program an oracle with one method, challenge.
"""

import copy
import secrets
from fractions import Fraction

MODES = ("epsilon-tenth", "epsilon-one", "epsilon-five")
EPSILON = {
    "epsilon-tenth": Fraction(1, 10),
    "epsilon-one": Fraction(1, 1),
    "epsilon-five": Fraction(5, 1),
}
CANDIDATES = (5, 6)
# The page's sampler stops after this many steps in a row (src/dp/rng.ts). At
# epsilon = 1/10 the mean run is about 10 steps, so no real game reaches it.
GEOMETRIC_CAP = 1 << 22

# The same words as the page (src/challenge/dp-noise.ts).
BAD_ARGUMENT = "Call challenge(None)."
SECOND_CALL = "This game allows one challenge(None) call."
BAD_ANSWER = "adversary(oracle) must return the integer 0 or 1."
CLOSED = "This game is already closed."


class GameError(Exception):
    """The program broke a rule of the game. The game ends as an error, never as a win or a loss."""


class Outcome:
    """The result of one finished game, as the page shows it."""

    def __init__(self, won, bit, guess):
        self.won = won
        self.bit = bit
        self.guess = guess
        self.title = "Correct neighboring world" if won else "Incorrect neighboring world"
        self.detail = f"Your guess was {guess}; the hidden world was {bit}."


def build_view(mode, bit, noise):
    """The public view that challenge(None) returns: no hidden bit, no noise."""
    if mode not in MODES:
        raise GameError("Unknown privacy setting.")
    if type(bit) is not int or bit not in (0, 1):
        raise GameError("The hidden world must be 0 or 1.")
    if type(noise) is not int:
        raise GameError("Noise must be an integer.")
    epsilon = EPSILON[mode]
    return {
        "release": CANDIDATES[0] + bit + noise,
        "candidates": list(CANDIDATES),
        "epsilon": {"numerator": epsilon.numerator, "denominator": epsilon.denominator},
    }


def bernoulli(randbelow, numerator, denominator):
    """True with probability numerator / denominator, exactly."""
    if numerator <= 0:
        return False
    if numerator >= denominator:
        return True
    return randbelow(denominator) < numerator


def bernoulli_exp_neg(randbelow, numerator, denominator):
    """True with probability exp(-numerator / denominator), exactly, as bernoulliExpNeg in src/dp/rng.ts."""
    if numerator < 0 or denominator <= 0:
        raise GameError("bernoulli_exp_neg needs a non-negative rational.")
    if numerator == 0:
        return True
    if numerator > denominator:
        whole, rest = divmod(numerator, denominator)
        for _ in range(whole):
            if not bernoulli_exp_neg(randbelow, 1, 1):
                return False
        return True if rest == 0 else bernoulli_exp_neg(randbelow, rest, denominator)
    k = 1
    while bernoulli(randbelow, numerator, denominator * k):
        k += 1
    return k % 2 == 1


def geometric_exp_neg(randbelow, epsilon):
    """How many Bernoulli(exp(-epsilon)) successes come before the first failure."""
    count = 0
    while bernoulli_exp_neg(randbelow, epsilon.numerator, epsilon.denominator):
        count += 1
        if count > GEOMETRIC_CAP:
            raise GameError("geometric_exp_neg: implausible run length")
    return count


def sample_discrete_laplace(randbelow, epsilon):
    """Pr[noise = z] is proportional to exp(-epsilon * |z|)."""
    return geometric_exp_neg(randbelow, epsilon) - geometric_exp_neg(randbelow, epsilon)


class DPNoiseGame:
    """One game: a fair hidden bit, one fresh noise draw, one release.

    `randbelow`, `bit` and `noise` exist only so that the tests can fix them.
    A real game draws all of them with `secrets`.
    """

    def __init__(self, mode="epsilon-one", randbelow=None, bit=None, noise=None):
        if mode not in MODES:
            raise GameError("Unknown privacy setting.")
        self.mode = mode
        draw = randbelow or secrets.randbelow
        self._bit = draw(2) if bit is None else bit
        sampled = sample_discrete_laplace(draw, EPSILON[mode]) if noise is None else noise
        self._view = build_view(mode, self._bit, sampled)
        self._sampled = False
        self._closed = False
        self._failure = None

    def _fail(self, message):
        # The first broken rule ends the game, even when the program catches the error.
        if self._failure is None:
            self._failure = GameError(message)
        raise self._failure

    def _check_open(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError(CLOSED)

    def challenge(self, argument):
        """One release; checks in the page's order: open, argument, one call."""
        self._check_open()
        if argument is not None:
            self._fail(BAD_ARGUMENT)
        if self._sampled:
            self._fail(SECOND_CALL)
        self._sampled = True
        return copy.deepcopy(self._view)

    def finish(self, answer):
        """Judge the answer: a win exactly when it is the hidden bit."""
        self._check_open()
        if type(answer) is not int or answer not in (0, 1):
            raise GameError(BAD_ANSWER)
        self._closed = True
        return Outcome(answer == self._bit, self._bit, answer)


def fixture_view(case):
    """Build one shared fixture view (python/fixtures/vectors.json)."""
    return build_view(case["mode"], case["bit"], case["noise"])

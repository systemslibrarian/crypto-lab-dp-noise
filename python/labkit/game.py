"""Native mirror of the DP Noise neighboring-count game."""

import copy
import secrets
from fractions import Fraction

MODES = ("epsilon-tenth", "epsilon-one", "epsilon-five")
EPSILON = {
    "epsilon-tenth": Fraction(1, 10),
    "epsilon-one": Fraction(1, 1),
    "epsilon-five": Fraction(5, 1),
}
GEOMETRIC_CAP = 1 << 22


class GameError(Exception):
    """A fail-closed game-contract violation."""


def build_view(mode, bit, noise):
    if mode not in MODES:
        raise GameError("Unknown privacy setting.")
    if type(bit) is not int or bit not in (0, 1):
        raise GameError("The hidden world must be 0 or 1.")
    if type(noise) is not int:
        raise GameError("Noise must be an integer.")
    epsilon = EPSILON[mode]
    return {
        "release": 5 + bit + noise,
        "candidates": [5, 6],
        "epsilon": {"numerator": epsilon.numerator, "denominator": epsilon.denominator},
    }


def bernoulli(randbelow, numerator, denominator):
    if numerator <= 0:
        return False
    if numerator >= denominator:
        return True
    return randbelow(denominator) < numerator


def bernoulli_exp_neg(randbelow, numerator, denominator):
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
    count = 0
    while bernoulli_exp_neg(randbelow, epsilon.numerator, epsilon.denominator):
        count += 1
        if count > GEOMETRIC_CAP:
            raise GameError("geometric_exp_neg: implausible run length")
    return count


def sample_discrete_laplace(randbelow, epsilon):
    return geometric_exp_neg(randbelow, epsilon) - geometric_exp_neg(randbelow, epsilon)


class DPNoiseGame:
    """One fair-bit game with one immutable noisy-count release."""

    def __init__(self, mode="epsilon-one", randbelow=None, bit=None, noise=None):
        if mode not in MODES:
            raise GameError("Unknown privacy setting.")
        self.mode = mode
        self._randbelow = randbelow or secrets.randbelow
        self.bit = self._randbelow(2) if bit is None else bit
        sampled_noise = sample_discrete_laplace(self._randbelow, EPSILON[mode]) if noise is None else noise
        self._view = build_view(mode, self.bit, sampled_noise)
        self._sampled = False
        self._closed = False
        self._failure = None

    def _fail(self, error):
        if self._failure is None:
            self._failure = error if isinstance(error, GameError) else GameError(str(error))
        raise self._failure

    def _check_open(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError("This game is already closed.")

    def challenge(self, argument):
        self._check_open()
        if argument is not None:
            self._fail(GameError("Call challenge(None)."))
        if self._sampled:
            self._fail(GameError("This game allows one challenge(None) call."))
        self._sampled = True
        return copy.deepcopy(self._view)

    def finish(self, answer):
        self._check_open()
        if type(answer) is not int or answer not in (0, 1):
            self._fail(GameError("adversary(oracle) must return the integer 0 or 1."))
        self._closed = True
        return answer == self.bit


def fixture_view(case):
    """Build one shared deterministic browser/Python fixture."""
    return build_view(case["mode"], case["bit"], case["noise"])

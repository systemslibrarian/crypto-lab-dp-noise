# DP Noise Challenge kit

This dependency-free Python 3.11+ kit mirrors the browser's neighboring-count
distinguishing game with the same exact discrete-Laplace distribution.

```bash
python run_game.py solutions/threshold.py --mode epsilon-tenth --trials 1000
python run_game.py solutions/threshold.py --mode epsilon-one --trials 1000
python run_game.py solutions/threshold.py --mode epsilon-five --trials 1000
python -m unittest discover -s tests
```

Write `def adversary(oracle) -> int:`. Call `oracle.challenge(None)` exactly
once and return the hidden world as the exact integer `0` or `1`. The view
contains one released integer, the public candidate counts `[5, 6]`, and public
epsilon as an exact numerator and denominator. It never contains the hidden
bit, true count, sampled noise, or random state.

The threshold solution guesses world 1 when the release is at least 6. For the
ideal uncapped two-sided geometric distribution its exact success is
`exp(epsilon) / (1 + exp(epsilon))`: about 0.5250, 0.7311, and 0.9933 at the
three included settings. The implementation has a fail-closed run-length cap
more than a thousand times the largest mean shown, so its completed-run
distribution is technically conditional on that tripwire not firing.

The helpers `hex`, `bytes`, `xor`, `blocks`, `concat`, `equal`, and
`complement` are in scope (`bytes` is Python's built-in constructor). The kit
never writes hidden bits, sampled noise, randomness, or secret-bearing results
to links or persistent storage.

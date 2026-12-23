# DP Noise Challenge contract

Tier A · Distinguish · component release `2026.12.10.1` at git commit
`b70969fc88ded0ca8c983a9d1874f720072fbbd8` · Pyodide `314.0.8`.

## Game

A fair hidden bit selects neighboring true count 5 (`b = 0`) or 6 (`b = 1`).
The challenger adds one fresh sample from the lab's exact discrete-Laplace
sampler at the selected rational epsilon and returns one public view. The
student implements `def adversary(oracle) -> int:` and wins exactly when the
returned integer is the hidden bit. As in every Distinguish game of the shared
runner, Python `True` and `False` arrive as 1 and 0; strings, floats, other
integers, `None`, and all other values fail closed. The list of answers in
`python/fixtures/answers.json` is decided alike by the page
(`e2e/student-challenge.spec.ts`) and the kit (`python/tests/test_kit.py`).

`oracle.challenge(None)` may be called once. It returns:

```text
{
  "release": int,
  "candidates": [5, 6],
  "epsilon": {"numerator": int, "denominator": int}
}
```

Any non-`None` argument, repeated query, query after completion, malformed
result, student exception, or a game longer than 4 seconds fails the batch,
also when the program catches the error. The true count, hidden
bit, sampled noise, sampler state, and random state never cross the oracle
bridge. The public view is detached from challenger state.

## Sampling and metric

Every trial samples a new fair bit and new exact lattice noise. Every deliberate
Run creates a new run identifier and fresh games even when source and trial
count are unchanged. Epsilon and candidates are fixed within the selected
exercise. No key or state persists across trials or runs.

The chance success baseline is `1/2`. The panel reports successes, trials,
success rate, a 95% Wilson interval, signed advantage `2p - 1`, and the Wilson
interval transformed by the same convention. A constant-bit control therefore
has success `1/2` and signed advantage zero; it is not expected to approach
zero success.

For ideal uncapped discrete-Laplace noise with adjacent counts and equal prior,
the likelihood changes direction between releases 5 and 6. The threshold rule
`release >= 6` is therefore optimal. Its exact success is
`exp(epsilon) / (1 + exp(epsilon))`, with signed advantage
`tanh(epsilon / 2)`:

| Exercise | Ideal success | Signed advantage |
| --- | ---: | ---: |
| epsilon = 1/10 | 0.5249791875 | 0.0499583750 |
| epsilon = 1 | 0.7310585786 | 0.4621171573 |
| epsilon = 5 | 0.9933071491 | 0.9866142982 |

The production sampler has a fail-closed geometric run-length tripwire at more
than one thousand times the largest mean offered by the page. Thus a completed
browser run is technically conditional on the tripwire not firing; the table
above is labeled as the ideal uncapped theorem rather than silently attributed
to that conditional implementation.

## Source basis and controls

- DWORK-ROTH-2014, doi:10.1561/0400000042: neighboring-database definition,
  Laplace mechanism, and likelihood-ratio interpretation.
- CKS-DISCRETE-GAUSSIAN, doi:10.29012/jpc.784: exact Bernoulli primitives and
  discrete mechanisms.
- CL21845, doi:10.1145/2382196.2382264: why a floating-point inverse-CDF
  implementation is not substituted for the lab's authoritative sampler.

## Python kit

`python/run_game.py` runs the student program in a separate Python process
whose oracle has only `challenge`; the game, its hidden bit and its noise stay
in the `run_game.py` process, as the page keeps them outside the Python worker.
The kit uses the page's helper file, starter and worked solution unchanged
(`src/python-kit.test.ts`), the same refusal texts, and the same 4-second limit
per game.

Browser and Python fixture adapters independently reproduce the six pinned
public views. Tests cover the threshold attack, constant baseline, exact ideal
rates, wrong types, malformed and repeated oracle calls, exception, timeout,
runtime-load failure, recovery, stale-result retirement, no-op preservation,
fresh reruns, concurrent duplicate suppression, fragment sharing, and the
oversize cap.

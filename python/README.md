# DP Noise Challenge: the take-home Python kit

This kit plays the same game as the Challenge on the DP Noise page, on your own
computer. It needs Python 3.10 or newer and nothing else.

## Start here

```bash
python run_game.py starters/adversary.py
python run_game.py solutions/threshold.py --mode epsilon-five
python run_game.py solutions/threshold.py --mode epsilon-tenth --trials 1000
```

Copy `starters/adversary.py`, write your idea where it says `TODO`, and run
your copy with `run_game.py`. Look at `solutions/threshold.py` only when you
want to see one answer.

## The game

In every game a fair coin picks the hidden bit `b`. The true count is `5 + b`:
5 for the database without one extra person, 6 for the same database with that
person. The game adds fresh noise and gives your program only the sum, the
**release**. The noise is a whole number `z` drawn exactly with probability
proportional to `e^(−ε·|z|)` (discrete-Laplace noise).

| `--mode` | Name on the page | Noise |
| --- | --- | --- |
| `epsilon-tenth` | Strong: ε = 1/10 | on average about 10 away from 0, up or down |
| `epsilon-one` (default) | Middle: ε = 1 | on average about 1 away from 0, up or down |
| `epsilon-five` | Weak: ε = 5 | 0 in about 99 of 100 games |

Write `def adversary(oracle) -> int:`. Your program may call
`view = oracle.challenge(None)` at most once in each game. It returns a dict:

- `view["release"]`: the noisy count, an `int`;
- `view["candidates"]`: `[5, 6]`, the two possible true counts;
- `view["epsilon"]`: ε as a fraction, for example
  `{"numerator": 1, "denominator": 10}` for ε = 1/10.

The hidden bit and the noise are never returned. Return `0` (true count 5) or
`1` (true count 6); `True` and `False` count as 1 and 0. You win a game when
your answer is `b`. A program that ignores the release wins about half of the
games.

## Rules

These are the page's rules:

- Your program runs in a separate Python process. Its `oracle` has one method,
  `challenge`, and nothing else; the hidden bit and the noise stay in the
  process of `run_game.py`.
- A second `challenge` call or any argument other than `None` stops the whole
  batch with a message, even when your program catches the error. An answer
  other than 0 or 1, an error that your program does not catch, and more than
  4 seconds in one game also stop the whole batch. Such a game is never
  counted as a loss.
- Your program runs again for each game, with a new hidden bit and new
  noise.

## Results

`run_game.py` prints what the page prints: your wins, the success rate, the
signed advantage `2 × success rate − 1` with its 95% Wilson interval, how often
you guessed 0 and 1 in each world, and the gap between the two worlds. With
`--trials 20` or fewer it also prints every game. Before you run, work out
the best success rate any program can reach at each ε, and the success rate
of a program that always returns 0. A sample is not a proof: compare the
numbers with your own calculation.

## What is in the kit

- `run_game.py`: plays the games and prints the results.
- `starters/adversary.py`: the page's starter.
- `solutions/threshold.py`: the page's worked solution.
- `oracle.py` and `labkit/game.py`: the game, with the same rules and the same
  messages as the page.
- `labkit/helpers.py`: the helpers that the page also puts in scope: `hex`,
  `xor`, `blocks`, `concat`, `equal`, `complement` and `fill`. This game does
  not need them.
- `fixtures/`: public test values and the list of answers that the page and
  the kit must decide alike.
- `tests/test_kit.py`: run `python -m unittest discover -s tests` to check
  the kit.

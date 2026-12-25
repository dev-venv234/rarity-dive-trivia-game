# Rarity Dive

A single-file, fully offline trivia game. Every prompt ("Name a river", "Name a Porsche model") has dozens to hundreds of valid answers, and the rarer your answer, the more it scores and the deeper you sink. Open `index.html` in any browser, no install, no network.

## Play
Open `index.html`. Modes: **Daily Dive** (7 seeded prompts, one attempt per day) and **Unlimited** (category filter, no repeats until the bank runs dry). Stats and streaks are saved in `localStorage` (the game still runs if storage is blocked).

## Scoring
- Tier base: Obvious 10, Common 25, Uncommon 45, Rare 65, Very Rare 85, One in a Million 100.
- Speed bonus: up to +20% of base for answering fast (20 s timer).
- Deep streak: +5 per consecutive Uncommon-or-rarer answer after the first, max +20.
- Autocorrect tax: -10% of base if the answer needed autocorrecting.
- A miss scores 0 and breaks the streak.

## Matching
Normalization, aliases, typo tolerance (transpositions, short words, missing spaces, swapped word order) and a live "Did you mean...?" chip (Tab to accept, capped per prompt so it can't leak the list). Numbers must match exactly, and ties resolve to the more common answer so typos can't farm rarity.

## Layout
```
index.html          built game (generated, commit it)
src/build.js        merges the bank + assembles index.html
src/parts/q*.js     base question bank (40 prompts)
src/extras/*.txt    extra answers and new prompts (compact text format, see header of each file)
src/engine/         page shell + CSS (head2.html), matching/state engine (engine1.js), UI/game (engine2.js)
tests/              Playwright smoke tests (needs `playwright` installed)
docs/               original v2 brief
```

## Build and test
```bash
node src/build.js          # regenerates src/bank.js (gitignored) and index.html
node tests/full-run.js     # validator, scoring math, matcher cases, full Daily run, phone width, blocked storage
```

## Adding content
In `src/extras/*.txt`: `@@id|category|Prompt` starts a new prompt (optional `drop: word, word` line), `@existing-id` extends one. Lines are `TIER: Name|alias|alias ; Name2 ; ...` with tier 1-6, or `=Existing Answer|alias` to add aliases. `node src/build.js -v` lists skipped duplicates. The in-browser validator logs problems to the console on load.

Tier placement is an estimate of how often a typical person would say the answer. If a correct answer is rejected, it's missing from the list rather than wrong.

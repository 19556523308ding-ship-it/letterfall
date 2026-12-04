# LETTERFALL

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/19556523308ding-ship-it/letterfall/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/19556523308ding-ship-it/letterfall/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

An original word game that plays offline in a desktop browser from its own files. Letters rain down in columns — slide the gold rack along the ground to catch them, spell words from the letters you catch, and bank each word before a letter hits the floor. The twist: the letters fall, you build the words. A banked word scores its letter values × its length, fast banks build a streak, and ink bombs (✕) wipe your rack if you catch one, so let them fall.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network, no assets — the game is plain HTML, CSS and canvas JavaScript under `game/`, and its word book holds 2,567 common words.

## How to play

| | |
| --- | --- |
| Move the rack | ← → / A D / mouse |
| Bank a word | Enter (banks the longest word your rack can spell, 3 letters or more) |
| Drop a letter | Backspace |
| Pause | P / Esc |
| Restart | R (instant, from anywhere) |

## The rules

| | |
| --- | --- |
| Catch | A letter caught by the rack lands on it, up to 7 letters |
| Bank | Enter banks the longest word the rack can spell; leftover letters stay |
| Score | Letter values added up × word length, plus a streak bonus for fast banks |
| Lives | A letter that hits the floor costs a life; three lives, then the rain wins |
| Bombs | An ink bomb (✕) caught wipes the whole rack; one that hits the floor is harmless |
| Levels | Every 20 seconds the rain falls faster and more often, up to level 10 |

Three lives, a 2,567-word book, live hints showing what your rack can spell, and a results table of your best words at the end of every game.

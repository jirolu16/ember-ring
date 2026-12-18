# ember-ring

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/jirolu16/ember-ring/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/jirolu16/ember-ring/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**EMBER RING** — card duels on a rotating ring of runes. 144 cards across 6 elements, 24 campaign rivals, 5 modes (Campaign, Quick Duel, Draft, 12 lethal-in-one Puzzles, Daily Seed) and 14 keywords. Eight rune slots circle a glowing table: cards on their own rune gain +1/+1, neighbouring allies Bond for +1 attack, every card strikes the slot directly across the ring — and after both duelists act, **the ring turns**, shifting every card one slot so runes, bonds and open lanes all change. Keyboard and mouse, synthesized WebAudio sound, animated ember particles, and a codex of all 144 cards. Plays fully offline in desktop Chrome with no network requests and no build step.

Verify the content and balance yourself:

```sh
node tools/counts.mjs    # 144 cards, 24 rivals, 14 keywords, 12 puzzles, 5 modes
node tools/puzzles.mjs   # exhaustive proof every puzzle is lethal in one
node tools/sim.mjs 600   # AI-vs-AI balance simulation on the shipped engine
```

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in desktop Chrome
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=jirolu16&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>

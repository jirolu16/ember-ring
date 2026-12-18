// Balance simulation: AI vs AI on the shipped engine, mirrored decks,
// alternating first player. Run: node tools/sim.mjs [games]
import { Duel, buildDeck, makeRng } from '../game/src/engine.js';
import { aiTakeTurn } from '../game/src/ai.js';
import { ELEMENTS } from '../game/src/data.js';

const GAMES = Number(process.argv[2] || 600);
let youWins = 0, foeWins = 0, totalRounds = 0, longest = 0;

for (let g = 0; g < GAMES; g++) {
  const rng = makeRng(1000 + g * 7919);
  const themeA = ELEMENTS[g % 6].id;
  const themeB = ELEMENTS[(g + 3) % 6].id;
  const duel = new Duel({
    seed: 5000 + g,
    youDeck: buildDeck(rng, themeA, 0.55),
    foeDeck: buildDeck(rng, themeB, 0.55),
    youLife: 30, foeLife: 30,
    first: g % 2 === 0 ? 'you' : 'foe',
  });
  let guard = 0;
  while (!duel.winner && guard++ < 120) {
    aiTakeTurn(duel, duel.active, 0.85, rng);
    if (!duel.winner) duel.endTurn();
  }
  if (duel.winner === 'you') youWins++; else foeWins++;
  totalRounds += duel.turn;
  longest = Math.max(longest, duel.turn);
}

const pct = n => (100 * n / GAMES).toFixed(1) + '%';
console.log(`games=${GAMES} first-seat(you)=${youWins} (${pct(youWins)}) second-seat(foe)=${foeWins} (${pct(foeWins)})`);
console.log(`avg rounds=${(totalRounds / GAMES).toFixed(1)} longest=${longest}`);
const balanced = youWins / GAMES <= 0.65 && foeWins / GAMES <= 0.65;
console.log(balanced ? 'BALANCE OK (neither side over 65%)' : 'BALANCE FAIL');
if (!balanced) process.exitCode = 1;

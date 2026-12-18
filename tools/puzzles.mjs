// Proves every puzzle is winnable this turn by exhaustive search over
// play/attack sequences on the shipped engine (state cloned via JSON).
import { Duel } from '../game/src/engine.js';
import { PUZZLES } from '../game/src/data.js';

function clone(duel) {
  const d = new Duel({ seed: 1, youDeck: [], foeDeck: [] });
  const snap = JSON.parse(JSON.stringify({
    slots: duel.slots, sides: duel.sides, active: duel.active,
    winner: duel.winner, turn: duel.turn, log: [], stats: duel.stats,
  }));
  Object.assign(d, snap);
  return d;
}

function solvable(duel, depth = 0) {
  if (duel.winner === 'you') return [];
  if (depth > 14) return null;
  // Try every attack.
  for (let slot = 0; slot < 8; slot++) {
    if (!duel.canAttack(slot)) continue;
    const d = clone(duel);
    const name = d.slots[slot].name;
    d.attack(slot);
    const rest = solvable(d, depth + 1);
    if (rest) return [`attack ${name}`, ...rest];
  }
  // Try every play.
  const hand = duel.sides.you.hand;
  for (let h = 0; h < hand.length; h++) {
    for (let slot = 0; slot < 8; slot++) {
      if (!duel.canPlay('you', h, slot)) continue;
      const d = clone(duel);
      const card = d.play('you', h, slot);
      const rest = solvable(d, depth + 1);
      if (rest) return [`play ${card.name} -> slot ${slot}`, ...rest];
    }
  }
  return null;
}

let allOk = true;
for (const p of PUZZLES) {
  const duel = new Duel({ seed: 7, youDeck: [], foeDeck: [] });
  duel.setupPuzzle(p);
  const line = solvable(duel);
  console.log(`${line ? 'OK  ' : 'FAIL'} ${p.name}: ${line ? line.join(' ; ') : 'no lethal found'}`);
  if (!line) allOk = false;
}
console.log(allOk ? 'ALL PUZZLES SOLVABLE' : 'SOME PUZZLES UNSOLVABLE');
if (!allOk) process.exitCode = 1;

// EMBER RING AI: evaluates plays and attacks on the shared ring.
// Difficulty changes how greedy/accurate the evaluation is, not the rules.
import { CARD_BY_ID, RUNES } from './data.js';

function slotScore(duel, side, def, slot) {
  let score = def.atk * 1.15 + def.hp;
  if (RUNES[slot] === def.element) score += 2.2;                 // attunement +1/+1
  for (const n of [(slot + 7) % 8, (slot + 1) % 8]) {
    const nb = duel.slots[n];
    if (nb && nb.owner === side) score += 1.4;                    // Bond both ways
    if (nb && nb.owner !== side) score -= 0.4;
  }
  const opp = duel.slots[(slot + 4) % 8];
  if (!opp || opp.owner === side) score += def.atk * 0.55;       // open lane to face
  else if (def.atk >= duel.hpOf((slot + 4) % 8)) score += 2.5;   // kills its opposite
  if (def.keyword === 'Echo') {
    let allies = 0;
    for (const n of [(slot + 7) % 8, (slot + 1) % 8]) {
      const nb = duel.slots[n];
      if (nb && nb.owner === side) allies++;
    }
    score += allies * 2;
  }
  if (def.keyword === 'Freeze' && opp && opp.owner !== side) score += 2;
  if (def.keyword === 'Guard') score += 1.5;
  if (def.keyword === 'Rush') score += 1.2;
  return score;
}

// One AI action at a time, so the UI can animate each play and attack.
// state = { phase: 'play' | 'attack', attackers: [...] } carried between calls.
// Returns an action descriptor, or null when the turn is finished.
export function aiStep(duel, side, skill = 0.8, rng = Math.random, state = { phase: 'play' }) {
  if (duel.winner || duel.active !== side) return null;

  if (state.phase === 'play') {
    const hand = duel.sides[side].hand;
    let best = null;
    for (let h = 0; h < hand.length; h++) {
      const def = CARD_BY_ID[hand[h]];
      if (def.cost > duel.sides[side].energy) continue;
      for (let slot = 0; slot < 8; slot++) {
        if (duel.slots[slot]) continue;
        let score = slotScore(duel, side, def, slot) - def.cost * 0.85;
        score += (1 - skill) * rng() * 9; // blunders at low skill
        if (!best || score > best.score) best = { h, slot, score, def };
      }
    }
    if (!best || (skill < 0.45 && rng() < 0.25)) {
      state.phase = 'attack';
      state.attackers = [];
      for (let i = 0; i < 8; i++) if (duel.canAttack(i)) state.attackers.push(i);
      state.attackers.sort((a, b) => duel.atkOf(b) - duel.atkOf(a));
      return aiStep(duel, side, skill, rng, state);
    }
    const card = duel.play(side, best.h, best.slot);
    if (!card) { state.phase = 'attack'; state.attackers = []; return aiStep(duel, side, skill, rng, state); }
    return { type: 'play', slot: best.slot, name: card.name };
  }

  while (state.attackers && state.attackers.length) {
    const slot = state.attackers.shift();
    if (duel.winner) return null;
    if (!duel.canAttack(slot)) continue;
    const card = duel.slots[slot];
    const target = duel.attackTarget(slot);
    const atk = duel.atkOf(slot);
    let want = true;
    if (target !== 'face') {
      const kills = atk >= duel.hpOf(target) || card.keyword === 'Venom';
      const survives = duel.atkOf(target) < duel.hpOf(slot) || card.shieldUp;
      const threat = duel.atkOf(target);
      want = kills && (survives || threat >= 4 || duel.sides[duel.other(side)].life <= atk + 4);
      if (skill < 0.45 && rng() < 0.4) want = rng() < 0.5;
    }
    if (!want) continue;
    const ev = duel.attack(slot);
    if (ev) return { type: 'attack', slot, target: ev.target, atk: ev.atk, name: card.name };
  }
  return null;
}

// One full AI turn (used by the balance simulator).
export function aiTakeTurn(duel, side, skill = 0.8, rng = Math.random) {
  const actions = [];
  const state = { phase: 'play' };
  let guard = 0;
  let action;
  while ((action = aiStep(duel, side, skill, rng, state)) && guard++ < 30) actions.push(action);
  return actions;
}

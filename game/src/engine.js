// EMBER RING engine: pure duel logic, no DOM. The browser UI and the Node
// balance simulator both drive this same code, so what is tested is what ships.
//
// The ring: 8 slots in a circle, each carved with an element rune. A card on
// its own rune gains +1/+1. Neighbouring allies Bond for +1 attack. A card
// attacks the slot directly across the ring (i+4): the enemy card there, or
// the rival's life if that slot is empty or holds your own card. After both
// duelists have taken a turn, THE RING TURNS: every card shifts one slot
// clockwise, so runes, bonds and lanes all change under your feet.
import { CARDS, CARD_BY_ID, RUNES } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Build a 30-card deck: themed element weighted, curve-aware, seeded.
export function buildDeck(rng, theme = null, power = 0.5) {
  const pool = CARDS.filter(c => c.cost <= 3 + Math.round(power * 7));
  const weighted = [];
  for (const c of pool) {
    let w = 1;
    if (theme && c.element === theme) w = 4;
    if (c.cost >= 2 && c.cost <= 6) w += 1;
    for (let k = 0; k < w; k++) weighted.push(c.id);
  }
  const deck = [];
  const counts = {};
  let guard = 0;
  while (deck.length < 30 && guard++ < 4000) {
    const id = weighted[Math.floor(rng() * weighted.length)];
    if ((counts[id] || 0) >= 2) continue;
    counts[id] = (counts[id] || 0) + 1;
    deck.push(id);
  }
  return shuffle(deck, rng);
}

let uid = 1;
export function instantiate(cardId, owner) {
  const def = CARD_BY_ID[cardId];
  return {
    uid: uid++, cardId, owner,
    name: def.name, element: def.element, cost: def.cost,
    baseAtk: def.atk, baseHp: def.hp, keyword: def.keyword,
    dmg: 0, bonusAtk: 0, bonusHp: 0,
    shieldUp: def.keyword === 'Shield',
    frozen: false, skipAttack: false, sick: def.keyword !== 'Rush', attacked: false,
  };
}

export class Duel {
  constructor({ seed = 1, youDeck, foeDeck, youLife = 30, foeLife = 30, first = 'you' } = {}) {
    this.rng = makeRng(seed);
    this.slots = new Array(8).fill(null);
    this.turn = 0;             // full rounds completed
    this.active = first;
    this.winner = null;
    this.log = [];
    this.stats = { you: { played: 0, damage: 0 }, foe: { played: 0, damage: 0 } };
    this.sides = {
      you: { life: youLife, maxLife: youLife, energy: 0, maxEnergy: 2, deck: [...youDeck], hand: [], fatigue: 0 },
      foe: { life: foeLife, maxLife: foeLife, energy: 0, maxEnergy: 2, deck: [...foeDeck], hand: [], fatigue: 0 },
    };
    for (let i = 0; i < 5; i++) { this.draw('you', true); this.draw('foe', true); }
    this.beginTurn(first, true);
  }

  other(side) { return side === 'you' ? 'foe' : 'you'; }
  say(msg) { this.log.push(msg); if (this.log.length > 60) this.log.shift(); }

  draw(side, silent = false) {
    const s = this.sides[side];
    if (s.deck.length === 0) {
      s.fatigue += 1;
      s.life -= s.fatigue;
      this.say(`${side === 'you' ? 'You take' : 'Rival takes'} ${s.fatigue} fatigue damage.`);
      this.checkWin();
      return null;
    }
    const id = s.deck.pop();
    if (s.hand.length < 9) s.hand.push(id);
    if (!silent) this.say(`${side === 'you' ? 'You draw' : 'Rival draws'} a card.`);
    return id;
  }

  // Effective stats with rune attunement and Bond aura.
  atkOf(slot) {
    const c = this.slots[slot]; if (!c) return 0;
    let atk = c.baseAtk + c.bonusAtk;
    if (RUNES[slot] === c.element) atk += 1;
    for (const n of [(slot + 7) % 8, (slot + 1) % 8]) {
      const nb = this.slots[n];
      if (nb && nb.owner === c.owner) atk += 1; // Bond
    }
    return atk;
  }
  maxHpOf(slot) {
    const c = this.slots[slot]; if (!c) return 0;
    return c.baseHp + c.bonusHp + (RUNES[slot] === c.element ? 1 : 0);
  }
  hpOf(slot) { const c = this.slots[slot]; return c ? this.maxHpOf(slot) - c.dmg : 0; }
  attuned(slot) { const c = this.slots[slot]; return !!c && RUNES[slot] === c.element; }

  beginTurn(side, firstTurn = false) {
    this.active = side;
    const s = this.sides[side];
    s.maxEnergy = Math.min(10, s.maxEnergy + 1);
    s.energy = s.maxEnergy;
    for (let i = 0; i < 8; i++) {
      const c = this.slots[i];
      if (!c || c.owner !== side) continue;
      c.attacked = false;
      c.skipAttack = c.frozen; // frozen last turn: cannot attack this turn
      c.frozen = false;
      if (c.sick) c.sick = false;
      if (c.keyword === 'Grow') { c.bonusAtk += 1; c.bonusHp += 1; this.say(`${c.name} grows to ${this.atkOf(i)}/${this.maxHpOf(i)}.`); }
    }
    if (!firstTurn) this.draw(side);
  }

  endTurn() {
    if (this.winner) return;
    const next = this.other(this.active);
    if (next === 'you') { // both have acted: the ring turns
      this.turn += 1;
      this.rotate();
    }
    // Frozen cards of the side that just finished thaw for their next turn.
    this.beginTurn(next);
  }

  rotate() {
    const old = this.slots;
    this.slots = old.map((_, i) => old[(i + 7) % 8]);
    this.say('⟳ The ring turns! Every card shifts one slot.');
    this.cleanup();
  }

  canPlay(side, handIdx, slot) {
    if (this.winner || this.active !== side) return false;
    const s = this.sides[side];
    const id = s.hand[handIdx];
    if (!id || this.slots[slot]) return false;
    return CARD_BY_ID[id].cost <= s.energy;
  }

  play(side, handIdx, slot) {
    if (!this.canPlay(side, handIdx, slot)) return null;
    const s = this.sides[side];
    const id = s.hand.splice(handIdx, 1)[0];
    const def = CARD_BY_ID[id];
    s.energy -= def.cost;
    const card = instantiate(id, side);
    this.slots[slot] = card;
    this.stats[side].played += 1;
    this.say(`${side === 'you' ? 'You play' : 'Rival plays'} ${def.name} (${def.cost}⚡ ${this.atkOf(slot)}/${this.maxHpOf(slot)})${this.attuned(slot) ? ' — attuned to its rune!' : ''}`);
    this.onPlay(side, slot);
    this.cleanup();
    this.checkWin();
    return card;
  }

  onPlay(side, slot) {
    const card = this.slots[slot];
    const foe = this.other(side);
    switch (card.keyword) {
      case 'Draw': this.draw(side); break;
      case 'Heal': this.heal(side, 3); this.say(`${card.name} restores 3 life.`); break;
      case 'Spark': this.damageLife(foe, 2, side); this.say(`${card.name} sparks the rival for 2.`); break;
      case 'Freeze': {
        const opp = (slot + 4) % 8;
        const target = this.slots[opp];
        if (target && target.owner === foe) { target.frozen = true; this.say(`${card.name} freezes ${target.name}!`); }
        break;
      }
      case 'Echo': {
        let n = 0;
        for (const nb of [(slot + 7) % 8, (slot + 1) % 8]) {
          const c = this.slots[nb];
          if (c && c.owner === side) n += 1;
        }
        if (n) { card.bonusAtk += n; card.bonusHp += n; this.say(`${card.name} echoes its neighbours: +${n}/+${n}.`); }
        break;
      }
      default: break;
    }
  }

  heal(side, amount) {
    const s = this.sides[side];
    s.life = Math.min(s.maxLife, s.life + amount);
  }

  damageLife(side, amount, fromSide) {
    if (amount <= 0) return;
    this.sides[side].life -= amount;
    if (fromSide) this.stats[fromSide].damage += amount;
    this.checkWin();
  }

  // Where an attack from `slot` lands, after Guard redirection.
  attackTarget(slot) {
    const card = this.slots[slot];
    const foe = this.other(card.owner);
    const opp = (slot + 4) % 8;
    const oppCard = this.slots[opp];
    let target = (oppCard && oppCard.owner === foe) ? opp : 'face';
    // Guard: an enemy Guard beside the intended target (or anywhere, vs face)
    // steps in front of the blow.
    for (let i = 0; i < 8; i++) {
      const g = this.slots[i];
      if (!g || g.owner !== foe || g.keyword !== 'Guard') continue;
      if (target === 'face') return i;
      const dist = Math.min((i - target + 8) % 8, (target - i + 8) % 8);
      if (dist === 1) return i;
    }
    return target;
  }

  canAttack(slot) {
    const c = this.slots[slot];
    return !!c && !this.winner && c.owner === this.active && !c.sick && !c.attacked && !c.skipAttack;
  }

  attack(slot) {
    if (!this.canAttack(slot)) return null;
    const card = this.slots[slot];
    const foe = this.other(card.owner);
    const atk = this.atkOf(slot);
    const target = this.attackTarget(slot);
    card.attacked = true;
    const events = { attacker: slot, target, atk };
    if (target === 'face') {
      this.say(`${card.name} strikes the ${foe === 'foe' ? 'rival' : 'you'} directly for ${atk}!`);
      this.damageLife(foe, atk, card.owner);
      if (card.keyword === 'Drain') this.heal(card.owner, atk);
    } else {
      const defender = this.slots[target];
      const defAtk = this.atkOf(target);
      const defHpBefore = this.hpOf(target);
      this.say(`${card.name} (${atk}) attacks ${defender.name} (${defHpBefore}♥).`);
      this.dealDamage(target, atk, card);
      if (card.keyword === 'Drain') this.heal(card.owner, Math.min(atk, defHpBefore));
      if (card.keyword === 'Pierce' && atk > defHpBefore) {
        this.damageLife(foe, atk - defHpBefore, card.owner);
        this.say(`Pierce: ${atk - defHpBefore} spills through to the rival!`);
      }
      if (card.keyword === 'Splash') {
        for (const n of [(target + 7) % 8, (target + 1) % 8]) {
          const nb = this.slots[n];
          if (nb && nb.owner === foe) { this.dealDamage(n, 1, card); this.say(`Splash singes ${nb.name} for 1.`); }
        }
      }
      // Retaliation and Thorns.
      if (this.slots[slot] === card) {
        this.dealDamage(slot, defAtk, defender);
        if (defender.keyword === 'Thorns' && this.slots[slot] === card) {
          this.dealDamage(slot, 2, defender);
          this.say(`${defender.name}'s thorns reflect 2.`);
        }
      }
    }
    this.cleanup();
    this.checkWin();
    return events;
  }

  dealDamage(slot, amount, source) {
    const c = this.slots[slot];
    if (!c || amount <= 0) return;
    if (c.shieldUp) {
      c.shieldUp = false;
      this.say(`${c.name}'s shield shatters, blocking the blow!`);
      return;
    }
    c.dmg += amount;
    if (source && source.keyword === 'Venom' && c.dmg < this.maxHpOf(slot)) {
      c.dmg = this.maxHpOf(slot);
      this.say(`Venom! ${c.name} is destroyed outright.`);
    }
  }

  cleanup() {
    for (let i = 0; i < 8; i++) {
      const c = this.slots[i];
      if (c && this.hpOf(i) <= 0) {
        this.say(`${c.name} is shattered and leaves the ring.`);
        this.slots[i] = null;
      }
    }
  }

  checkWin() {
    if (this.winner) return;
    if (this.sides.foe.life <= 0 && this.sides.you.life > 0) this.winner = 'you';
    else if (this.sides.you.life <= 0 && this.sides.foe.life > 0) this.winner = 'foe';
    else if (this.sides.you.life <= 0 && this.sides.foe.life <= 0) this.winner = 'foe';
  }

  // Puzzle / demo setup: place cards directly, set hands and energy.
  setupPuzzle(p) {
    this.slots = new Array(8).fill(null);
    for (const [slot, id, owner] of p.slots) {
      const c = instantiate(id, owner);
      c.sick = false;
      this.slots[slot] = c;
    }
    this.sides.you.hand = [...p.hand];
    this.sides.foe.hand = [];
    this.sides.you.life = p.yourLife; this.sides.you.maxLife = p.yourLife;
    this.sides.foe.life = p.foeLife; this.sides.foe.maxLife = Math.max(p.foeLife, 30);
    this.sides.you.energy = p.energy; this.sides.you.maxEnergy = p.energy;
    this.sides.you.deck = []; this.sides.foe.deck = [];
    this.active = 'you'; this.winner = null; this.turn = 0;
    this.log = [`Puzzle: ${p.name} — win this turn!`, p.hint];
  }
}

// EMBER RING app: screens, duel flow, draft/campaign/puzzle/codex modes.
// All rules live in engine.js; this file only renders state and forwards input.
import { CARDS, CARD_BY_ID, RIVALS, PUZZLES, MODES, ELEMENTS, ELEMENT_BY_ID, RUNES } from './data.js';
import { Duel, buildDeck, makeRng, shuffle, instantiate } from './engine.js';
import { aiStep } from './ai.js';
import { cardElement, cardBackElement } from './cards.js';
import { sfx, setMuted, isMuted } from './audio.js';

const $ = sel => document.querySelector(sel);
const stage = $('#stage');

// Fit the fixed 1280x720 stage into any window.
function fit() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fit); fit();

// ---- ember particle background -------------------------------------------
const bg = $('#bg').getContext('2d');
const embers = Array.from({ length: 90 }, () => ({
  x: Math.random() * 1280, y: Math.random() * 720,
  r: 0.8 + Math.random() * 2.6, v: 0.25 + Math.random() * 0.9,
  sway: Math.random() * Math.PI * 2, hue: 18 + Math.random() * 34,
}));
function drawBg(t) {
  bg.clearRect(0, 0, 1280, 720);
  for (const p of embers) {
    p.y -= p.v; p.sway += 0.012; p.x += Math.sin(p.sway) * 0.45;
    if (p.y < -6) { p.y = 726; p.x = Math.random() * 1280; }
    const flicker = 0.55 + 0.45 * Math.sin(t / 300 + p.sway * 3);
    bg.beginPath();
    bg.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    bg.fillStyle = `hsla(${p.hue}, 100%, 62%, ${0.5 * flicker})`;
    bg.shadowColor = 'rgba(255,130,20,.9)'; bg.shadowBlur = 9;
    bg.fill();
  }
  bg.shadowBlur = 0;
  requestAnimationFrame(drawBg);
}
requestAnimationFrame(drawBg);

// ---- persistent progress ---------------------------------------------------
const store = {
  get unlocked() { return Number(localStorage.getItem('ember-ring-unlocked') || 0); },
  set unlocked(v) { localStorage.setItem('ember-ring-unlocked', String(v)); },
  get puzzlesDone() { try { return JSON.parse(localStorage.getItem('ember-ring-puzzles') || '[]'); } catch { return []; } },
  set puzzlesDone(v) { localStorage.setItem('ember-ring-puzzles', JSON.stringify(v)); },
};

// ---- screen navigation -----------------------------------------------------
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
}
document.querySelectorAll('[data-back]').forEach(b =>
  b.addEventListener('click', () => { sfx.click(); renderTitle(); show('screen-title'); }));

function updateMuteButtons() {
  const label = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
  $('#btn-mute').textContent = label;
  $('#btn-duel-mute').textContent = isMuted() ? '🔇' : '🔊';
}
function toggleMute() { setMuted(!isMuted()); updateMuteButtons(); if (!isMuted()) sfx.click(); }
$('#btn-mute').addEventListener('click', toggleMute);
$('#btn-duel-mute').addEventListener('click', toggleMute);
$('#btn-help').addEventListener('click', () => { sfx.click(); $('#overlay-help').classList.add('on'); });
$('#btn-duel-help').addEventListener('click', () => { sfx.click(); $('#overlay-help').classList.add('on'); });
$('#btn-help-close').addEventListener('click', () => { sfx.click(); $('#overlay-help').classList.remove('on'); });
$('#btn-codex').addEventListener('click', () => { sfx.click(); renderCodex('all'); show('screen-codex'); });
$('#btn-quit').addEventListener('click', () => { sfx.click(); cancelAi(); renderTitle(); show('screen-title'); });

// ---- title -----------------------------------------------------------------
function renderTitle() {
  const grid = $('#mode-grid');
  grid.innerHTML = '';
  const icons = { campaign: '⚔', quick: '🎲', draft: '🃏', puzzle: '🧩', daily: '📅' };
  for (const mode of MODES) {
    const btn = document.createElement('button');
    btn.className = 'btn mode-btn';
    btn.innerHTML = `<span class="mode-name">${icons[mode.id]} ${mode.name}</span><span class="mode-desc">${mode.desc}</span>`;
    btn.addEventListener('click', () => { sfx.click(); startMode(mode.id); });
    grid.appendChild(btn);
  }
  const done = store.puzzlesDone.length;
  $('#progress-note').textContent =
    `Campaign: rival ${Math.min(store.unlocked + 1, 24)}/24 · Puzzles solved ${done}/12`;
}

function startMode(id) {
  if (id === 'campaign') { renderCampaign(); show('screen-campaign'); }
  else if (id === 'puzzle') { renderPuzzles(); show('screen-puzzles'); }
  else if (id === 'draft') startDraft();
  else if (id === 'quick') startQuick();
  else if (id === 'daily') startDaily();
}

// ---- campaign --------------------------------------------------------------
function renderCampaign() {
  const grid = $('#rival-grid');
  grid.innerHTML = '';
  RIVALS.forEach((rival, i) => {
    const el = ELEMENT_BY_ID[rival.element];
    const btn = document.createElement('button');
    btn.className = 'rival-tile';
    btn.style.setProperty('--deep', el.deep);
    btn.style.setProperty('--mid', el.mid);
    btn.style.setProperty('--bright', el.bright);
    const locked = i > store.unlocked;
    btn.disabled = locked;
    btn.innerHTML = `
      <div class="rt-glyph">${locked ? '🔒' : rival.glyph}</div>
      <div class="rt-name">${i + 1}. ${rival.name}</div>
      <div class="rt-meta">${el.glyph} ${el.name} · ♥ ${rival.life} · ${rival.title}
      ${i < store.unlocked ? '<span class="rt-done">✓ beaten</span>' : ''}</div>`;
    btn.title = rival.line;
    btn.addEventListener('click', () => { sfx.click(); startCampaignDuel(i); });
    grid.appendChild(btn);
  });
}

function startCampaignDuel(i) {
  const rival = RIVALS[i];
  const seed = (Date.now() % 100000) + i * 131;
  const rng = makeRng(seed);
  startDuel({
    rival, seed,
    youDeck: buildDeck(rng, null, 0.5),
    foeDeck: buildDeck(rng, rival.element, 0.25 + rival.tier / 24 * 0.7),
    youLife: 30, foeLife: rival.life,
    skill: 0.35 + rival.tier / 24 * 0.6,
    modeLabel: `Campaign ${i + 1}/24`,
    onWin: () => { if (i >= store.unlocked) store.unlocked = Math.min(23, i + 1); },
    nextLabel: i < 23 ? `Next: ${RIVALS[i + 1].name} →` : null,
    onNext: i < 23 ? () => startCampaignDuel(i + 1) : null,
    onRematch: () => startCampaignDuel(i),
  });
}

// ---- quick / daily ---------------------------------------------------------
function startQuick() {
  // Difficulty picker reuses the puzzle screen grid area via a small overlay-free flow:
  renderPuzzles(); // placeholder replaced below
  const grid = $('#puzzle-grid');
  document.querySelector('#screen-puzzles h2').textContent = '🎲 Quick Duel — pick difficulty';
  document.querySelector('#screen-puzzles .list-sub').textContent =
    'A random rival, a fresh deck each. Hard rivals play sharper with stronger decks.';
  grid.innerHTML = '';
  const levels = [
    { name: '🌱 Easy', skill: 0.25, power: 0.3, life: 26, desc: 'Learning the ring. Rival life 26.' },
    { name: '🔥 Normal', skill: 0.7, power: 0.55, life: 30, desc: 'A fair fight on the burning ring.' },
    { name: '💀 Hard', skill: 0.97, power: 0.85, life: 34, desc: 'Sharp plays, brutal deck, rival life 34.' },
  ];
  for (const lv of levels) {
    const btn = document.createElement('button');
    btn.className = 'btn puzzle-tile';
    btn.innerHTML = `<span class="pz-name">${lv.name}</span><span class="pz-hint">${lv.desc}</span>`;
    btn.addEventListener('click', () => {
      sfx.click();
      const seed = Date.now() % 1000000;
      const rng = makeRng(seed);
      const rival = RIVALS[Math.floor(rng() * 24)];
      startDuel({
        rival, seed,
        youDeck: buildDeck(rng, null, 0.55),
        foeDeck: buildDeck(rng, rival.element, lv.power),
        youLife: 30, foeLife: lv.life, skill: lv.skill,
        modeLabel: `Quick Duel · ${lv.name}`,
        onRematch: startQuick,
      });
    });
    grid.appendChild(btn);
  }
  show('screen-puzzles');
}

function startDaily() {
  const now = new Date();
  const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const rng = makeRng(seed);
  const rival = RIVALS[seed % 24];
  startDuel({
    rival, seed,
    youDeck: buildDeck(rng, null, 0.55),
    foeDeck: buildDeck(rng, rival.element, 0.6),
    youLife: 30, foeLife: 32, skill: 0.8,
    modeLabel: `Daily Seed ${now.toISOString().slice(0, 10)}`,
    onRematch: startDaily,
  });
}

// ---- puzzles ---------------------------------------------------------------
function renderPuzzles() {
  document.querySelector('#screen-puzzles h2').textContent = '🧩 Puzzles — lethal in one';
  document.querySelector('#screen-puzzles .list-sub').textContent =
    'Twelve boards, one turn each. Find the exact lethal line.';
  const grid = $('#puzzle-grid');
  grid.innerHTML = '';
  const done = store.puzzlesDone;
  PUZZLES.forEach((p, i) => {
    const btn = document.createElement('button');
    btn.className = 'btn puzzle-tile';
    btn.innerHTML = `<span class="pz-name">${i + 1}. ${p.name} ${done.includes(i) ? '✓' : ''}</span>
      <span class="pz-hint">${p.hint}<br>Rival ♥ ${p.foeLife} · ⚡ ${p.energy}</span>`;
    btn.addEventListener('click', () => { sfx.click(); startPuzzle(i); });
    grid.appendChild(btn);
  });
}

function startPuzzle(i) {
  const p = PUZZLES[i];
  startDuel({
    rival: { name: `Puzzle: ${p.name}`, glyph: '🧩', element: 'star', title: 'Lethal in one', line: p.hint },
    seed: 7, youDeck: [], foeDeck: [], youLife: p.yourLife, foeLife: p.foeLife,
    skill: 0, modeLabel: `Puzzle ${i + 1}/12`, puzzle: p,
    onWin: () => { const d = store.puzzlesDone; if (!d.includes(i)) { d.push(i); store.puzzlesDone = d; } },
    nextLabel: i < 11 ? `Next puzzle →` : null,
    onNext: i < 11 ? () => startPuzzle(i + 1) : null,
    onRematch: () => startPuzzle(i),
  });
}

// ---- codex -----------------------------------------------------------------
function renderCodex(filter) {
  const filters = $('#codex-filters');
  filters.innerHTML = '';
  const mk = (id, label) => {
    const b = document.createElement('button');
    b.className = 'btn small' + (filter === id ? ' primary' : ' ghost');
    b.textContent = label;
    b.addEventListener('click', () => { sfx.click(); renderCodex(id); });
    filters.appendChild(b);
  };
  mk('all', `All 144`);
  for (const el of ELEMENTS) mk(el.id, `${el.glyph} ${el.name} 24`);
  const grid = $('#codex-grid');
  grid.innerHTML = '';
  for (const def of CARDS) {
    if (filter !== 'all' && def.element !== filter) continue;
    grid.appendChild(cardElement(def, { mini: true }));
  }
}

// ---- draft -----------------------------------------------------------------
let draft = null;
function startDraft(seed = Date.now() % 1000000) {
  draft = { rng: makeRng(seed), picks: [], offer: [] };
  show('screen-draft');
  nextDraftOffer();
}
function nextDraftOffer() {
  const { rng, picks } = draft;
  $('#draft-title').textContent = `🃏 Draft — pick ${picks.length + 1} of 15`;
  // Offer one cheap, one mid, one splashy card for real choices.
  const byCost = (lo, hi) => CARDS.filter(c => c.cost >= lo && c.cost <= hi);
  draft.offer = [byCost(1, 3), byCost(3, 5), byCost(5, 10)]
    .map(pool => pool[Math.floor(rng() * pool.length)]);
  const wrap = $('#draft-picks');
  wrap.innerHTML = '';
  for (const def of draft.offer) {
    const node = cardElement(def);
    node.addEventListener('click', () => {
      sfx.play();
      draft.picks.push(def.id);
      if (draft.picks.length >= 15) finishDraft();
      else nextDraftOffer();
    });
    wrap.appendChild(node);
  }
  $('#draft-deck').innerHTML = picks.length
    ? `<b>Your deck so far (${picks.length}/15):</b> ` + picks.map(id => CARD_BY_ID[id].name).join(' · ')
    : 'Your picks will appear here. Aim for a curve: some cheap cards, some finishers, one element to attune.';
}
function finishDraft() {
  const seed = Date.now() % 1000000;
  const rng = makeRng(seed);
  const deck = shuffle([...draft.picks, ...draft.picks], rng);
  startDuel({
    rival: { name: 'The Draft Warden', glyph: '🃏', element: 'void', title: 'Keeper of picked cards', line: 'You chose them. Now defend them.' },
    seed, youDeck: deck,
    foeDeck: buildDeck(rng, 'void', 0.6),
    youLife: 30, foeLife: 32, skill: 0.8,
    modeLabel: 'Draft Duel',
    onRematch: () => startDraft(),
  });
}

// ---- duel ------------------------------------------------------------------
let duel = null;
let duelCfg = null;
let selectedHand = -1;
let aiTimer = null;
let busy = false; // AI animating or result showing

const SLOT_POS = Array.from({ length: 8 }, (_, i) => {
  const angle = -Math.PI / 2 + i * Math.PI / 4;
  return { x: 226 + Math.cos(angle) * 168, y: 226 + Math.sin(angle) * 168 };
});

function startDuel(cfg) {
  cancelAi();
  duelCfg = cfg;
  duel = new Duel({
    seed: cfg.seed, youDeck: cfg.youDeck, foeDeck: cfg.foeDeck,
    youLife: cfg.youLife, foeLife: cfg.foeLife,
  });
  if (cfg.puzzle) duel.setupPuzzle(cfg.puzzle);
  selectedHand = -1; busy = false;
  $('#overlay-result').classList.remove('on');
  buildSlots();
  show('screen-duel');
  if (!cfg.quiet) banner(cfg.modeLabel, 1300);
  renderDuel();
  if (cfg.rival?.line) setHint(`<span class="dialogue">“${cfg.rival.line}”</span>`);
}

function buildSlots() {
  const wrap = $('#slots');
  wrap.innerHTML = '';
  SLOT_POS.forEach((pos, i) => {
    const el = ELEMENT_BY_ID[RUNES[i]];
    const node = document.createElement('div');
    node.className = 'rune-slot';
    node.style.left = pos.x + 'px'; node.style.top = pos.y + 'px';
    node.style.color = el.bright;
    node.dataset.slot = i;
    node.innerHTML = `<span class="rune-glyph">${el.glyph}</span><span class="rune-name">${el.name}</span>`;
    node.title = `Slot ${i + 1}: ${el.name} rune — ${el.name} cards here gain +1/+1`;
    node.addEventListener('click', () => onSlotClick(i));
    wrap.appendChild(node);
  });
}

function setHint(html) { $('#hint').innerHTML = html; }
let bannerTimer = null;
function banner(text, ms = 1100) {
  const b = $('#banner');
  b.textContent = text;
  b.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove('show'), ms);
}
function floater(x, y, text, color) {
  const f = document.createElement('div');
  f.className = 'floater';
  f.textContent = text;
  f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.color = color;
  stage.appendChild(f);
  setTimeout(() => f.remove(), 1200);
}

function plateHtml(who, glyph, elementId, name, title, life, deckCount, handCount) {
  const el = ELEMENT_BY_ID[elementId] || ELEMENTS[0];
  return `
    <div class="portrait" style="--deep:${el.deep};--mid:${el.mid}">${glyph}</div>
    <div class="who">
      <div class="who-name">${name}</div>
      <div class="who-title">${title} · deck ${deckCount}${handCount != null ? ` · hand ${handCount}` : ''}</div>
    </div>
    <div class="life-badge"><div class="life-num">♥ ${life}</div><div class="life-label">${who} LIFE</div></div>`;
}

const boardNodes = new Map(); // uid -> element, for smooth ring rotation
function renderDuel(animateUids = new Set()) {
  if (!duel) return;
  const rival = duelCfg.rival;
  $('#rival-plate').innerHTML = plateHtml('RIVAL', rival.glyph, rival.element, rival.name,
    rival.title || '', duel.sides.foe.life, duel.sides.foe.deck.length, duel.sides.foe.hand.length);
  $('#your-plate').innerHTML = plateHtml('YOUR', '☀', 'ember', 'You', duelCfg.modeLabel,
    duel.sides.you.life, duel.sides.you.deck.length, null);
  $('#round-badge').textContent = `⟳ Round ${duel.turn + 1}`;
  $('#turn-label').textContent = duel.winner ? 'DUEL OVER'
    : duel.active === 'you' ? 'YOUR TURN' : 'RIVAL TURN';
  $('#turn-sub').textContent = duelCfg.puzzle ? 'win this turn!'
    : `energy ⚡ ${duel.sides[duel.active].energy}`;

  // Rival hand as card backs.
  const foeHand = $('#foe-hand');
  foeHand.innerHTML = '';
  for (let i = 0; i < duel.sides.foe.hand.length; i++) foeHand.appendChild(cardBackElement());
  const count = document.createElement('span');
  count.className = 'hand-count';
  count.textContent = `🂠 ${duel.sides.foe.hand.length}`;
  foeHand.appendChild(count);

  // Energy pips.
  const pips = $('#energy-pips');
  pips.innerHTML = '';
  for (let i = 0; i < duel.sides.you.maxEnergy; i++) {
    const pip = document.createElement('span');
    pip.className = 'pip' + (i < duel.sides.you.energy ? ' full' : '');
    pips.appendChild(pip);
  }

  // Ring slots: highlight playable targets.
  document.querySelectorAll('.rune-slot').forEach((node, i) => {
    const targetable = selectedHand >= 0 && duel.canPlay('you', selectedHand, i);
    node.classList.toggle('targetable', targetable);
  });

  // Board cards (persistent nodes so rotation animates).
  const board = $('#board');
  const alive = new Set();
  duel.slots.forEach((card, slot) => {
    if (!card) return;
    alive.add(card.uid);
    let node = boardNodes.get(card.uid);
    if (!node) {
      node = document.createElement('div');
      node.className = 'board-card';
      boardNodes.set(card.uid, node);
      board.appendChild(node);
      node.addEventListener('click', () => onBoardCardClick(node));
    }
    node.dataset.slot = slot;
    node.style.left = SLOT_POS[slot].x + 'px';
    node.style.top = SLOT_POS[slot].y + 'px';
    const ready = duel.canAttack(slot) && card.owner === 'you';
    node.className = 'board-card' + (ready ? ' ready' : '')
      + (card.owner === 'you' && !ready && duel.active === 'you' ? ' spent' : '')
      + (duel.attuned(slot) ? ' attuned' : '')
      + (animateUids.has(card.uid) ? ' pop' : '');
    const def = CARD_BY_ID[card.cardId];
    node.innerHTML = '';
    node.appendChild(cardElement(def, {
      mini: true, atk: duel.atkOf(slot), hp: duel.hpOf(slot),
      hurt: card.dmg > 0, shield: card.shieldUp, frozen: card.frozen || card.skipAttack,
    }));
    const tag = document.createElement('span');
    tag.className = 'owner-tag ' + card.owner;
    tag.textContent = card.owner === 'you' ? '▲ YOURS' : '▼ RIVAL';
    node.appendChild(tag);
  });
  for (const [uid, node] of boardNodes) {
    if (!alive.has(uid)) { node.remove(); boardNodes.delete(uid); }
  }

  // Your hand, fanned.
  const hand = $('#hand');
  hand.innerHTML = '';
  const cards = duel.sides.you.hand;
  cards.forEach((id, i) => {
    const def = CARD_BY_ID[id];
    const playable = duel.active === 'you' && !busy && def.cost <= duel.sides.you.energy
      && duel.slots.some(s => !s);
    const node = cardElement(def, { cls: (playable ? 'playable' : 'unaffordable') + (i === selectedHand ? ' selected' : '') });
    const mid = (cards.length - 1) / 2;
    node.style.transform = `rotate(${(i - mid) * 4.5}deg) translateY(${Math.abs(i - mid) * 5}px)`;
    node.style.zIndex = i;
    node.addEventListener('click', () => onHandClick(i));
    hand.appendChild(node);
  });

  // Combat log.
  const log = $('#combat-log');
  log.innerHTML = duel.log.map(line =>
    `<div class="${line.includes('ring turns') || line.startsWith('Puzzle') ? 'turn-line' : ''}">${line}</div>`).join('');
  log.scrollTop = log.scrollHeight;

  $('#end-turn').disabled = busy || duel.active !== 'you' || !!duel.winner;
  $('#end-turn').textContent = duelCfg.puzzle ? 'Give up turn ⏎' : 'End Turn ⏎';
}

function onHandClick(i) {
  if (busy || !duel || duel.active !== 'you' || duel.winner) return;
  const def = CARD_BY_ID[duel.sides.you.hand[i]];
  if (def.cost > duel.sides.you.energy) {
    sfx.hurt();
    setHint(`<b>${def.name}</b> costs ⚡${def.cost} — you have ⚡${duel.sides.you.energy}. Pick a cheaper card or end the turn.`);
    return;
  }
  selectedHand = selectedHand === i ? -1 : i;
  sfx.click();
  if (selectedHand >= 0) {
    setHint(`Placing <b>${def.name}</b> (${def.atk}/${def.hp}${def.keyword ? ', ' + def.keyword : ''}).
      Click a glowing slot — its own <b>${ELEMENT_BY_ID[def.element].name} rune</b> grants +1/+1,
      neighbours Bond for +1 attack, and the lane across the ring is what it will strike.`);
  }
  renderDuel();
}

function onSlotClick(slot) {
  if (busy || !duel || selectedHand < 0) return;
  if (!duel.canPlay('you', selectedHand, slot)) return;
  const card = duel.play('you', selectedHand, slot);
  selectedHand = -1;
  sfx.play();
  renderDuel(new Set([card.uid]));
  setHint(duel.canAttack(slot)
    ? `<b>${card.name}</b> has Rush — click it to attack now!`
    : `<b>${card.name}</b> joins the ring${duel.attuned(slot) ? ', attuned to its rune (+1/+1)' : ''}. Play more, attack with glowing cards, or end the turn.`);
  afterPlayerAction();
}

function onBoardCardClick(node) {
  if (busy || !duel || duel.winner) return;
  const slot = Number(node.dataset.slot);
  const card = duel.slots[slot];
  if (!card) return;
  if (card.owner !== 'you') {
    setHint(`<b>${card.name}</b> — ${duel.atkOf(slot)}/${duel.hpOf(slot)}${card.keyword ? ', ' + card.keyword : ''}. Your cards strike the slot directly across the ring from them.`);
    return;
  }
  if (!duel.canAttack(slot)) {
    setHint(card.sick ? `<b>${card.name}</b> just arrived — it can attack next turn (Rush cards attack at once).`
      : card.skipAttack ? `<b>${card.name}</b> is frozen solid this turn.`
      : `<b>${card.name}</b> has already attacked this turn.`);
    return;
  }
  doAttack(slot);
}

function doAttack(slot) {
  const before = { you: duel.sides.you.life, foe: duel.sides.foe.life };
  const node = boardNodes.get(duel.slots[slot].uid);
  if (node) { node.classList.add('lunge'); setTimeout(() => node.classList.remove('lunge'), 480); }
  const ev = duel.attack(slot);
  if (!ev) return;
  sfx.attack();
  setTimeout(() => renderDuel(), 180);
  const ringRect = { x: 640 - 226, y: 304 - 226 };
  if (ev.target === 'face') {
    floater(150, 96, `-${ev.atk} ♥`, '#ff8f8f');
    sfx.hurt();
  } else {
    const pos = SLOT_POS[ev.target];
    floater(ringRect.x + pos.x - 20, ringRect.y + pos.y - 70, `-${ev.atk}`, '#ffd9a0');
  }
  if (duel.sides.you.life < before.you) floater(1080, 150, `${duel.sides.you.life - before.you} ♥`, '#ff8f8f');
  afterPlayerAction();
}

function afterPlayerAction() {
  if (duel.winner) setTimeout(showResult, 650);
}

$('#end-turn').addEventListener('click', endPlayerTurn);
function endPlayerTurn() {
  if (busy || !duel || duel.active !== 'you' || duel.winner) return;
  selectedHand = -1;
  sfx.click();
  if (duelCfg.puzzle) { showResult(true); return; }
  duel.endTurn(); // foe to act; ring turns when it comes back to you
  renderDuel();
  runAiTurn();
}

function cancelAi() { if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; } busy = false; }

function runAiTurn() {
  busy = true;
  renderDuel();
  banner('RIVAL TURN', 800);
  const state = { phase: 'play' };
  const rng = makeRng((Date.now() % 100000) + duel.turn * 17);
  const step = () => {
    if (!duel || duel.winner) { busy = false; renderDuel(); if (duel?.winner) setTimeout(showResult, 500); return; }
    const action = aiStep(duel, 'foe', duelCfg.skill ?? 0.7, rng, state);
    if (action) {
      if (action.type === 'play') sfx.play(); else { sfx.attack(); }
      renderDuel();
      aiTimer = setTimeout(step, action.type === 'play' ? 620 : 720);
      return;
    }
    // AI done: back to player, and the ring turns.
    duel.endTurn();
    busy = false;
    sfx.rotate();
    banner('⟳ THE RING TURNS', 1150);
    renderDuel();
    setHint('The ring turned — every card shifted one slot. Check new runes, bonds and open lanes, then strike!');
    if (duel.winner) setTimeout(showResult, 600);
  };
  aiTimer = setTimeout(step, 750);
}

function showResult(puzzleFailed = false) {
  if (!duel) return;
  const won = duel.winner === 'you' && !puzzleFailed;
  const overlay = $('#overlay-result');
  overlay.classList.toggle('defeat', !won);
  $('#result-title').textContent = won ? '🏆 VICTORY!' : duelCfg.puzzle ? '🧩 NOT YET…' : '💀 DEFEAT';
  const stats = duel.stats;
  $('#result-text').innerHTML = won
    ? `${duelCfg.modeLabel} conquered in ${duel.turn + 1} rounds. You played ${stats.you.played} cards
       and dealt ${stats.you.damage} damage to the rival. The ring bows to you.`
    : duelCfg.puzzle
      ? `The lethal line is still hiding in this board. Hint: ${duelCfg.puzzle.hint}`
      : `${duelCfg.rival.name} holds the ring this time. <span class="dialogue">“${duelCfg.rival.line || ''}”</span>
         Rematch, or climb back stronger.`;
  const row = $('#result-buttons');
  row.innerHTML = '';
  const add = (label, fn, primary = false) => {
    const b = document.createElement('button');
    b.className = 'btn' + (primary ? ' primary' : '');
    b.textContent = label;
    b.addEventListener('click', () => { sfx.click(); overlay.classList.remove('on'); fn(); });
    row.appendChild(b);
  };
  if (won && duelCfg.onWin) duelCfg.onWin();
  if (won && duelCfg.nextLabel && duelCfg.onNext) add(duelCfg.nextLabel, duelCfg.onNext, true);
  if (duelCfg.onRematch) add(duelCfg.puzzle ? '↻ Retry puzzle' : '↻ Rematch', duelCfg.onRematch, !won);
  add('☰ Menu', () => { renderTitle(); show('screen-title'); });
  overlay.classList.add('on');
  if (won) sfx.win(); else sfx.lose();
}

// ---- keyboard --------------------------------------------------------------
document.addEventListener('keydown', e => {
  if (e.key === 'm' || e.key === 'M') { toggleMute(); return; }
  if (e.key === 'Escape') {
    $('#overlay-help').classList.remove('on');
    if (selectedHand >= 0) { selectedHand = -1; renderDuel(); }
    return;
  }
  if (!$('#screen-duel').classList.contains('on') || busy) return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); endPlayerTurn(); return; }
  const num = Number(e.key);
  if (num >= 1 && num <= 9 && duel && num <= duel.sides.you.hand.length) { onHandClick(num - 1); return; }
  const slotKeys = 'qwertyui';
  const idx = slotKeys.indexOf(e.key.toLowerCase());
  if (idx >= 0) {
    if (selectedHand >= 0) onSlotClick(idx);
    else if (duel?.slots[idx]?.owner === 'you' && duel.canAttack(idx)) doAttack(idx);
  }
});

// ---- demo states for screenshots (real game code, deterministic) ----------
function demoState(name) {
  const seed = 20261218;
  const rng = makeRng(seed);
  if (name === 'title') { renderTitle(); show('screen-title'); return; }
  if (name === 'codex') { renderCodex('all'); show('screen-codex'); return; }
  if (name === 'campaign') { store.unlocked = Math.max(store.unlocked, 9); renderCampaign(); show('screen-campaign'); return; }
  if (name === 'draft') { startDraft(seed); return; }
  if (name === 'duel' || name === 'victory') {
    const rival = RIVALS[16];
    startDuel({
      rival, seed,
      youDeck: buildDeck(rng, 'ember', 0.6),
      foeDeck: buildDeck(rng, rival.element, 0.65),
      youLife: 24, foeLife: name === 'victory' ? 0 : 19,
      skill: 0.85, modeLabel: 'Campaign 17/24', quiet: true,
      onRematch: () => demoState(name),
    });
    // A rich mid-duel board: six cards on the ring, both hands full.
    const place = (slot, id, owner) => {
      const c = instantiate(id, owner);
      c.sick = false;
      duel.slots[slot] = c;
      return c;
    };
    place(0, 'ember-16', 'you');            // Cinder Queen on ember rune
    place(1, 'storm-13', 'you');            // Storm Titan, bonded
    place(2, 'thorn-14', 'you');            // Sapling Whelp on thorn rune
    place(4, 'void-15', 'foe');             // Eclipse Ram opposite the queen
    place(5, 'frost-16', 'foe');            // Snow Queen with shield
    place(6, 'void-12', 'foe');             // Void Witch on ember rune
    duel.slots[4].dmg = 2;
    duel.sides.you.hand = ['ember-12', 'frost-13', 'storm-10', 'star-14', 'void-9', 'thorn-12'];
    duel.sides.foe.hand = ['void-17', 'frost-15', 'ember-9', 'storm-12', 'star-9'];
    duel.sides.you.energy = 7; duel.sides.you.maxEnergy = 8;
    duel.turn = 5;
    duel.log = [
      'Rival plays Eclipse Ram (5⚡ 6/6).',
      'You play Cinder Queen (5⚡ 8/7) — attuned to its rune!',
      'Cinder Queen (9) attacks Eclipse Ram (6♥).',
      '⟳ The ring turns! Every card shifts one slot.',
      'You play Storm Titan (4⚡ 7/4).',
      'Rival plays Snow Queen (5⚡ 6/7).',
      'Sapling Whelp strikes the rival directly for 6!',
    ];
    if (name === 'victory') {
      duel.winner = 'you';
      duel.stats.you = { played: 14, damage: 32 };
      renderDuel();
      showResult();
    } else {
      setHint('Your move: <b>Cinder Queen</b> is attuned and bonded for <b>9 attack</b>. Click a glowing card to strike across the ring!');
      renderDuel();
    }
    return;
  }
  renderTitle(); show('screen-title');
}
const params = new URLSearchParams(location.search);
if (params.has('demo')) demoState(params.get('demo'));
else { renderTitle(); show('screen-title'); }
updateMuteButtons();

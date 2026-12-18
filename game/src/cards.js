// Card DOM rendering: framed procedural art per element (layered gradients,
// a big glyph, a pattern), readable cost / attack / health, rarity gem.
import { ELEMENT_BY_ID } from './data.js';

const RARITY_COLOR = { Common: '#b8c4d4', Uncommon: '#57d977', Rare: '#4da3ff', Epic: '#c77dff', Legendary: '#ffb347' };

const MINI_TEXT = {
  Shield: 'Blocks first hit', Venom: 'Kills what it bites', Splash: 'Splashes neighbours',
  Draw: 'Draw on play', Freeze: 'Freezes opposite', Heal: 'Heal 3 on play',
  Pierce: 'Excess hits rival', Grow: 'Grows each turn', Echo: 'Echoes neighbours',
  Guard: 'Guards you', Rush: 'Attacks at once', Drain: 'Drains life',
  Thorns: 'Reflects 2', Spark: 'Spark 2 on play',
};
function miniText(def) {
  return def.keyword ? `<b>${def.keyword}</b> — ${MINI_TEXT[def.keyword]}` : 'Spirit of the ring';
}

export function cardElement(def, opts = {}) {
  const el = ELEMENT_BY_ID[def.element];
  const atk = opts.atk ?? def.atk;
  const hp = opts.hp ?? def.hp;
  const node = document.createElement('div');
  node.className = 'card' + (opts.mini ? ' mini' : '') + (opts.cls ? ' ' + opts.cls : '');
  node.style.setProperty('--deep', el.deep);
  node.style.setProperty('--mid', el.mid);
  node.style.setProperty('--bright', el.bright);
  node.style.setProperty('--ink', el.ink);
  node.title = `${def.name} — ${def.text}`;
  node.innerHTML = `
    <div class="card-frame">
      <div class="card-top">
        <span class="cost" title="Energy cost">${def.cost}</span>
        <span class="card-name">${def.name}</span>
        <span class="rarity" style="background:${RARITY_COLOR[def.rarity]}" title="${def.rarity}"></span>
      </div>
      <div class="card-art">
        <span class="art-glyph">${def.glyph}</span>
        <span class="art-element">${el.glyph} ${el.name}</span>
        ${opts.shield ? '<span class="shield-badge" title="Shield up">⛨</span>' : ''}
        ${opts.frozen ? '<span class="frozen-badge" title="Frozen">❄</span>' : ''}
      </div>
      <div class="card-text">${opts.mini ? miniText(def) : (def.keyword ? `<b>${def.keyword}.</b> ` + def.text.split(': ').slice(1).join(': ') : def.text)}</div>
      <div class="card-stats">
        <span class="atk" title="Attack">ATK ${atk}</span>
        <span class="hp ${opts.hurt ? 'hurt' : ''}" title="Health">♥ ${hp}</span>
      </div>
    </div>`;
  return node;
}

export function cardBackElement() {
  const node = document.createElement('div');
  node.className = 'card-back';
  node.innerHTML = '<span class="back-ring">⟳</span><span class="back-name">EMBER<br>RING</span>';
  return node;
}

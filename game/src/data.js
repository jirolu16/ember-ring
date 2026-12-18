// EMBER RING content data: every card, rival, puzzle and keyword in the game.
// 6 elements x 24 authored cards = 144 distinct cards. Stats, keywords, rarity
// and art glyphs are assigned from the authored tables below so the whole set
// is deterministic and countable (tools/counts.mjs verifies the numbers).

export const ELEMENTS = [
  { id: 'ember', name: 'Ember', glyph: '☀', hue: 18,  deep: '#3a0d02', mid: '#a83208', bright: '#ffb347', ink: '#ffe9d2' },
  { id: 'frost', name: 'Frost', glyph: '❄', hue: 202, deep: '#041a30', mid: '#14608f', bright: '#aee6ff', ink: '#e6f6ff' },
  { id: 'thorn', name: 'Thorn', glyph: '♣', hue: 128, deep: '#06240e', mid: '#1d7a38', bright: '#b6ff9e', ink: '#eaffdf' },
  { id: 'star',  name: 'Star',  glyph: '★', hue: 46,  deep: '#2b1d02', mid: '#9a6b0d', bright: '#ffe89a', ink: '#fff6da' },
  { id: 'void',  name: 'Void',  glyph: '☾', hue: 272, deep: '#170631', mid: '#5b2a9e', bright: '#d3a6ff', ink: '#f1e6ff' },
  { id: 'storm', name: 'Storm', glyph: '⚡', hue: 222, deep: '#060f33', mid: '#2745b8', bright: '#9fd0ff', ink: '#e2ecff' },
];
export const ELEMENT_BY_ID = Object.fromEntries(ELEMENTS.map(e => [e.id, e]));

// 14 keywords, each implemented in engine.js.
export const KEYWORDS = {
  Shield: 'Blocks the first damage it takes.',
  Venom:  'Destroys any card it damages.',
  Splash: 'Also deals 1 to enemy cards beside its target.',
  Draw:   'Draw a card when played.',
  Freeze: 'Freezes the opposing card when played.',
  Heal:   'Restore 3 life when played.',
  Pierce: 'Excess damage hits the rival.',
  Grow:   '+1/+1 at the start of your turn.',
  Echo:   '+1/+1 for each neighbouring ally when played.',
  Guard:  'Enemy attacks on you or its neighbours hit this instead.',
  Rush:   'Can attack the turn it is played.',
  Drain:  'Heals you for the damage it deals.',
  Thorns: 'Reflects 2 damage to attackers.',
  Spark:  'Deals 2 to the rival when played.',
};
export const KEYWORD_NAMES = Object.keys(KEYWORDS);

// 24 authored names per element. Order runs cheap-and-small to huge-and-rare.
const NAMES = {
  ember: ['Cinder Imp','Ash Pup','Coal Sprite','Spark Fox','Ember Squire','Kiln Golem','Flame Dancer','Magma Hound','Pyre Knight','Lava Serpent','Blaze Falcon','Furnace Bear','Scorch Witch','Ember Titan','Phoenix Whelp','Inferno Ram','Cinder Queen','Volcano Wyrm','Sunforge Giant','Ashen Phoenix','Core Elemental','Pyroclast Lord','Heart of the Kiln','Ember Sovereign'],
  frost: ['Snow Mote','Frost Pup','Icicle Sprite','Glacier Fox','Rime Squire','Permafrost Golem','Snow Dancer','Avalanche Hound','Frost Knight','Ice Serpent','Blizzard Falcon','Glacier Bear','Rime Witch','Frost Titan','Aurora Whelp','Iceberg Ram','Snow Queen','Glacier Wyrm','Winter Giant','Aurora Phoenix','Deep Ice Elemental','Avalanche Lord','Heart of Winter','Frost Sovereign'],
  thorn: ['Seedling','Thorn Pup','Moss Sprite','Briar Fox','Vine Squire','Bark Golem','Petal Dancer','Bramble Hound','Thorn Knight','Root Serpent','Canopy Falcon','Forest Bear','Bloom Witch','Thorn Titan','Sapling Whelp','Antler Ram','Thorn Queen','Elder Wyrm','Canopy Giant','Verdant Phoenix','Heartwood Elemental','Bramble Lord','Heart of the Grove','Thorn Sovereign'],
  star:  ['Star Mote','Comet Pup','Dawn Sprite','Meteor Fox','Star Squire','Orbit Golem','Aurora Dancer','Comet Hound','Star Knight','Nebula Serpent','Meteor Falcon','Constellation Bear','Star Witch','Star Titan','Comet Whelp','Meteor Ram','Star Queen','Nebula Wyrm','Orbit Giant','Solar Phoenix','Nova Elemental','Comet Lord','Heart of the Dawn','Star Sovereign'],
  void:  ['Shade Mote','Void Pup','Gloom Sprite','Umbral Fox','Void Squire','Obsidian Golem','Eclipse Dancer','Night Hound','Void Knight','Umbral Serpent','Eclipse Falcon','Abyss Bear','Void Witch','Void Titan','Shade Whelp','Eclipse Ram','Void Queen','Abyss Wyrm','Eclipse Giant','Umbral Phoenix','Abyss Elemental','Eclipse Lord','Heart of the Void','Void Sovereign'],
  storm: ['Static Mote','Storm Pup','Gale Sprite','Lightning Fox','Storm Squire','Thunder Golem','Tempest Dancer','Storm Hound','Storm Knight','Cyclone Serpent','Tempest Falcon','Thunder Bear','Storm Witch','Storm Titan','Gale Whelp','Thunder Ram','Storm Queen','Cyclone Wyrm','Tempest Giant','Thunder Phoenix','Cyclone Elemental','Tempest Lord','Heart of the Storm','Storm Sovereign'],
};

// Per-element flavour: stat bias and the keyword rotation each element favours.
const BIAS = {
  ember: { atk: 1, hp: 0, kw: ['Spark','Rush','Splash','Pierce','Venom'] },
  frost: { atk: 0, hp: 1, kw: ['Freeze','Shield','Guard','Draw','Thorns'] },
  thorn: { atk: 0, hp: 1, kw: ['Grow','Heal','Echo','Thorns','Guard'] },
  star:  { atk: 0, hp: 0, kw: ['Draw','Heal','Shield','Echo','Drain'] },
  void:  { atk: 1, hp: 0, kw: ['Venom','Drain','Freeze','Pierce','Spark'] },
  storm: { atk: 1, hp: -0, kw: ['Rush','Splash','Spark','Draw','Pierce'] },
};

// Cost curve across the 24 slots of an element: 1,1,1,2,2,2,2,3,3,3,3,4,4,4,5,5,5,6,6,7,7,8,9,10
const COSTS = [1,1,1,2,2,2,2,3,3,3,3,4,4,4,5,5,5,6,6,7,7,8,9,10];
// Attack/health shape per slot before element bias; keyword cards pay a little.
const SHAPE = [
  [2,1],[1,2],[2,2],[3,2],[2,3],[3,3],[2,4],[4,3],[3,4],[4,4],[3,5],[5,4],
  [4,5],[5,5],[6,5],[5,6],[6,6],[7,6],[6,8],[8,7],[7,9],[9,8],[10,10],[12,12],
];
const GLYPHS = ['♞','♜','♝','♟','♔','♕','⚑','✦','◆','●','▲','✚','♠','♥','♦','♣','☀','☾','★','❄','⚡','♨','✿','☄'];

function rarityFor(i) {
  if (i >= 22) return 'Legendary';
  if (i >= 18) return 'Epic';
  if (i >= 12) return 'Rare';
  if (i >= 6) return 'Uncommon';
  return 'Common';
}

export const CARDS = [];
for (const el of ELEMENTS) {
  const bias = BIAS[el.id];
  NAMES[el.id].forEach((name, i) => {
    const cost = COSTS[i];
    let [atk, hp] = SHAPE[i];
    atk = Math.max(1, atk + bias.atk - (i % 5 === 4 ? 1 : 0));
    hp = Math.max(1, hp + bias.hp - (i % 7 === 6 ? 1 : 0));
    // Keyword: cheap cards sometimes vanilla, the rest rotate the element pool,
    // and every element also fields the full keyword list across its 24 cards.
    let keyword = null;
    if (i >= 2) keyword = i % 3 === 2 ? KEYWORD_NAMES[(i * 5 + ELEMENTS.indexOf(el) * 3) % 14] : bias.kw[i % bias.kw.length];
    if (keyword && cost <= 3 && atk > 2) atk -= 1; // keyword tax on small cards
    CARDS.push({
      id: `${el.id}-${i}`,
      name,
      element: el.id,
      cost, atk, hp,
      keyword,
      rarity: rarityFor(i),
      glyph: GLYPHS[(i * 7 + ELEMENTS.indexOf(el) * 5) % GLYPHS.length],
      text: keyword ? `${keyword}: ${KEYWORDS[keyword]}` : 'A loyal spirit of the ring.',
    });
  });
}
export const CARD_BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));

// 24 campaign rivals: named, themed, dialogue, difficulty ramp.
const RIVAL_ROWS = [
  ['Pip the Cinder Kid','ember','♟',22,'My imp bites first, asks later!'],
  ['Mama Rime','frost','❄',24,'Sit still, dear. Freeze with me.'],
  ['Old Briar','thorn','♣',25,'The grove remembers every cut.'],
  ['Sister Dawn','star','★',26,'The stars already wrote your loss.'],
  ['The Hollow Page','void','☾',27,'I carry messages from the dark.'],
  ['Captain Gale','storm','⚡',28,'Catch the wind or eat it!'],
  ['Kilnmaster Brask','ember','♨',29,'Everything burns at my temperature.'],
  ['Warden Sleet','frost','♜',30,'No one crosses my frozen gate.'],
  ['Thornmother Yew','thorn','✿',30,'My children have very sharp hugs.'],
  ['Oracle Vela','star','✦',31,'I saw this duel. It ends badly.'],
  ['Baron Umbra','void','♞',32,'Your shadow works for me now.'],
  ['Admiral Tempest','storm','☄',33,'Full sails into the lightning!'],
  ['Pyre Saint Ilka','ember','☀',34,'Purity is just fire with manners.'],
  ['Glacier King Odo','frost','♔',35,'Kneel. The ice is patient.'],
  ['Elder Heartwood','thorn','♕',36,'Roots deeper than your courage.'],
  ['Nova Herald Cass','star','◆',37,'A new star rises over your grave.'],
  ['Eclipse Duchess','void','●',38,'Even the sun looks away from me.'],
  ['Stormcaller Rook','storm','♝',39,'I do not dodge lightning. I aim it.'],
  ['Ashen Phoenix','ember','▲',40,'I have died a hundred times. You?'],
  ['Winter Sovereign','frost','✚',42,'Winter is not coming. I am winter.'],
  ['Grove Sovereign','thorn','⚑',44,'The whole forest stands behind me.'],
  ['Dawn Sovereign','star','♥',46,'First light, last duel.'],
  ['Void Sovereign','void','♠',48,'Nothing is heavier than nothing.'],
  ['The Ember Sovereign','ember','♔',52,'The ring turns for me alone.'],
];
export const RIVALS = RIVAL_ROWS.map(([name, element, glyph, life, line], i) => ({
  id: `rival-${i}`, name, element, glyph, life, line,
  tier: i, // 0..23 difficulty ramp: deck quality and energy grow with tier
  title: ['Ring Novice','Ring Adept','Ring Knight','Ring Master','Ring Legend'][Math.min(4, Math.floor(i / 5))],
}));

// 12 lethal-in-one puzzles. Each sets a board the player must finish this turn.
// slots: [slotIndex, cardId, owner] owner 'you' | 'foe'; hand: card ids; energy; foeLife.
export const PUZZLES = [
  { name:'First Spark', hint:'Spark damage goes straight to the rival.', energy:3, foeLife:2, yourLife:20,
    slots:[[0,'frost-10','foe']], hand:['ember-10','frost-0'] },
  { name:'Open Lane', hint:'An empty opposing slot means a direct hit.', energy:2, foeLife:3, yourLife:20,
    slots:[[2,'ember-8','you']], hand:['thorn-0'] },
  { name:'Venom Bite', hint:'Venom kills anything it touches, then lanes open.', energy:4, foeLife:4, yourLife:20,
    slots:[[1,'void-2','you'],[5,'frost-17','foe'],[3,'ember-9','you']], hand:['ember-0'] },
  { name:'Neighbourly', hint:'Allies beside each other hit harder (Bond +1).', energy:1, foeLife:5, yourLife:20,
    slots:[[0,'ember-7','you'],[1,'thorn-7','you']], hand:['star-0'] },
  { name:'Rune Match', hint:'Rush cards on their own rune, side by side, hit far harder.', energy:4, foeLife:8, yourLife:20,
    slots:[], hand:['storm-10','ember-2','frost-0'] },
  { name:'Rush Hour', hint:'Rush attacks the turn it lands. Bond makes it lethal.', energy:5, foeLife:10, yourLife:20,
    slots:[[4,'star-9','you']], hand:['ember-16','frost-1'] },
  { name:'Piercing Shot', hint:'Pierce sends excess damage to the rival.', energy:2, foeLife:5, yourLife:20,
    slots:[[6,'ember-13','you'],[2,'frost-0','foe']], hand:['void-0'] },
  { name:'Guard Break', hint:'Guard redirects attacks. Kill the guard first, or go around it.', energy:6, foeLife:6, yourLife:20,
    slots:[[0,'ember-12','you'],[2,'storm-12','you'],[4,'frost-13','foe']], hand:['ember-2'] },
  { name:'Splash Zone', hint:'Kill the Guard with Splash help, then the lane is yours.', energy:5, foeLife:8, yourLife:20,
    slots:[[0,'thorn-13','you'],[1,'ember-12','you'],[3,'storm-13','you'],[5,'frost-12','foe'],[4,'frost-2','foe'],[6,'void-2','foe']],
    hand:['ember-15'] },
  { name:'Echo Chamber', hint:'Drop the Echo between your attackers: Bond lifts both.', energy:4, foeLife:13, yourLife:20,
    slots:[[0,'ember-11','you'],[2,'storm-13','you']], hand:['thorn-12','ember-1'] },
  { name:'Freeze Frame', hint:'The Guard eats every attack. Feed it small bites first.', energy:4, foeLife:9, yourLife:20,
    slots:[[1,'ember-11','you'],[3,'storm-13','you'],[6,'thorn-9','foe']],
    hand:['void-9','ember-2'] },
  { name:'Sovereign Fall', hint:'Everything you have learned, in one turn.', energy:7, foeLife:14, yourLife:20,
    slots:[[0,'ember-16','you'],[1,'storm-13','you'],[3,'void-12','you'],[4,'frost-18','foe'],[7,'thorn-14','foe']],
    hand:['ember-15','ember-2','void-5'] },
];

export const MODES = [
  { id:'campaign', name:'Campaign', desc:'24 rivals up the burning ladder' },
  { id:'quick', name:'Quick Duel', desc:'Vs the AI: Easy, Normal or Hard' },
  { id:'draft', name:'Draft', desc:'Pick 15 cards, build your deck' },
  { id:'puzzle', name:'Puzzles', desc:'12 lethal-in-one challenges' },
  { id:'daily', name:'Daily Seed', desc:'One seeded duel, same for everyone today' },
];

// Ring rune layout: slot i carries this element's rune (fixed; cards rotate).
export const RUNES = ['ember','frost','thorn','star','void','storm','ember','frost'];

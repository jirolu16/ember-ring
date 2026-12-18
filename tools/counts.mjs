// Counts the real content in the shipped data and fails if a title claim
// would be a lie. Run: node tools/counts.mjs
import { CARDS, RIVALS, PUZZLES, MODES, KEYWORDS, ELEMENTS } from '../game/src/data.js';

const names = new Set(CARDS.map(c => c.name));
const tuples = new Set(CARDS.map(c => [c.element, c.cost, c.atk, c.hp, c.keyword].join('|')));
const kwUsed = new Set(CARDS.map(c => c.keyword).filter(Boolean));
const perElement = Object.fromEntries(ELEMENTS.map(e => [e.id, CARDS.filter(c => c.element === e.id).length]));

const report = {
  cards: CARDS.length,
  distinctNames: names.size,
  distinctStatTuples: tuples.size,
  elements: ELEMENTS.length,
  perElement,
  keywordsDefined: Object.keys(KEYWORDS).length,
  keywordsOnCards: kwUsed.size,
  rivals: RIVALS.length,
  distinctRivals: new Set(RIVALS.map(r => r.name)).size,
  puzzles: PUZZLES.length,
  modes: MODES.length,
};
console.log(JSON.stringify(report, null, 2));

const assert = (cond, msg) => { if (!cond) { console.error('FAIL:', msg); process.exitCode = 1; } };
assert(report.cards === 144, 'expected 144 cards');
assert(report.distinctNames === 144, 'card names must all be distinct');
assert(report.keywordsDefined >= 12 && report.keywordsOnCards >= 12, 'need 12+ keywords in use');
assert(report.rivals === 24 && report.distinctRivals === 24, 'expected 24 distinct rivals');
assert(report.puzzles >= 12, 'need 12+ puzzles');
assert(report.modes === 5, 'expected 5 modes');
for (const c of CARDS) assert(c.cost >= 1 && c.atk >= 1 && c.hp >= 1 && c.text, `bad card ${c.id}`);
console.log(process.exitCode ? 'COUNTS FAILED' : 'COUNTS OK');

// -----------------------------------------------------------------------
// Phrasle AI — core game logic (pure functions, no DOM access).
//
// The game: a hidden daily phrase is revealed letter by letter as the
// player guesses. MAX_LIVES wrong guesses ends the game.
// -----------------------------------------------------------------------

import { PHRASES } from './phrases.js';

export const MAX_LIVES = 6;

// ---------------------------------------------------------------------
// Deterministic daily phrase selection
//
// A fixed-seed shuffle of the whole phrase bank is computed once. The
// day index since EPOCH picks a position in that shuffled order, so:
//  - every player worldwide (on a given local calendar date) sees the
//    same phrase, with no server involved.
//  - the full bank is cycled through before any phrase repeats.
//  - adding new phrases to the bank doesn't reshuffle past days' history
//    in a confusing way (index arithmetic is stable per bank length).
// ---------------------------------------------------------------------

const SEED = 0x50485253; // 'PHRS'
const EPOCH = new Date('2026-01-01T00:00:00');

function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, seed) {
  const rand = mulberry32(seed);
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const DAILY_ORDER = seededShuffle(PHRASES, SEED);

function dayIndexFor(date) {
  const midnight = new Date(date);
  midnight.setHours(0, 0, 0, 0);
  const epoch = new Date(EPOCH);
  epoch.setHours(0, 0, 0, 0);
  return Math.round((midnight - epoch) / 86400000);
}

/** YYYY-MM-DD in the player's local timezone — used as the save-state key. */
export function dateKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function difficultyTier(phrase) {
  const unique = new Set(phrase.replace(/[^A-Z]/g, ''));
  if (unique.size <= 8) return 'Easy';
  if (unique.size <= 11) return 'Medium';
  return 'Hard';
}

/** The phrase (with category + difficulty tier) assigned to a given date. */
export function getPhraseForDate(date = new Date()) {
  const idx = dayIndexFor(date);
  const n = DAILY_ORDER.length;
  const wrapped = ((idx % n) + n) % n;
  const entry = DAILY_ORDER[wrapped];
  return { ...entry, tier: difficultyTier(entry.phrase), dayIndex: idx };
}

// ---------------------------------------------------------------------
// Guessing
// ---------------------------------------------------------------------

/** Set of unique A-Z letters that appear in the phrase. */
export function letterSet(phrase) {
  return new Set([...phrase.toUpperCase()].filter((c) => c >= 'A' && c <= 'Z'));
}

export function isLetterInPhrase(letter, phrase) {
  return phrase.toUpperCase().includes(letter.toUpperCase());
}

export function isWin(guessedLetters, phrase) {
  return [...letterSet(phrase)].every((l) => guessedLetters.has(l));
}

export function createInitialState() {
  return {
    guessedLetters: new Set(),
    guessOrder: [],
    wrongCount: 0,
    won: false,
    gameOver: false,
  };
}

/** Apply a guess, returning a new state (does not mutate the input). */
export function applyGuess(state, letter, phrase) {
  const l = letter.toUpperCase();
  if (state.gameOver || state.guessedLetters.has(l)) return state;

  const guessedLetters = new Set(state.guessedLetters);
  guessedLetters.add(l);
  const guessOrder = [...state.guessOrder, l];

  const correct = isLetterInPhrase(l, phrase);
  const wrongCount = correct ? state.wrongCount : state.wrongCount + 1;
  const won = isWin(guessedLetters, phrase);
  const gameOver = won || wrongCount >= MAX_LIVES;

  return { ...state, guessedLetters, guessOrder, wrongCount, won, gameOver, correct };
}

export function livesRemaining(state) {
  return MAX_LIVES - state.wrongCount;
}

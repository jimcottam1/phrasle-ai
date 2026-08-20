// -----------------------------------------------------------------------
// Phrasle AI — share text, Wordle-style emoji summary of guess order.
// -----------------------------------------------------------------------

import { MAX_LIVES } from './game.js';

const GAME_URL = 'https://jimcottam1.github.io/phrasle-ai/';

/**
 * A row of squares, one per guess in the order it was made:
 * 🟩 = correct letter, ⬛ = wrong letter. Doesn't reveal which letters
 * they were — just the shape of the game, like a Wordle grid.
 */
export function buildEmojiGrid(guessOrder, phrase) {
  return guessOrder
    .map((letter) => (phrase.toUpperCase().includes(letter) ? '🟩' : '⬛'))
    .join('');
}

export function buildShareText({ phrase, category, tier, guessOrder, won, wrongCount, dayIndex }) {
  const grid = buildEmojiGrid(guessOrder, phrase);
  const result = won
    ? `Solved with ${MAX_LIVES - wrongCount}/${MAX_LIVES} lives left`
    : `Not solved (${wrongCount}/${MAX_LIVES} wrong)`;
  const outcome = won ? '🎉' : '💀';

  return [
    `Phrasle AI #${dayIndex} — ${category} (${tier})`,
    `${outcome} ${result}`,
    grid,
    GAME_URL,
  ].join('\n');
}

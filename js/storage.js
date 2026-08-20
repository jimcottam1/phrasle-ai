// -----------------------------------------------------------------------
// Phrasle AI — local persistence.
//
// Everything lives in localStorage on the player's own device. There is
// no backend, no account, and no shared leaderboard — see README.md for
// why (short version: reusing the original app's Supabase project would
// risk mixing/corrupting its data, and provisioning a fresh backend for
// this rewrite wasn't in scope).
// -----------------------------------------------------------------------

import { MAX_LIVES, dateKey } from './game.js';

const STATE_KEY = 'phrasle_ai_state_v1';
const STATS_KEY = 'phrasle_ai_stats_v1';
const THEME_KEY = 'phrasle_ai_theme';

// --- Today's in-progress / finished game -------------------------------

export function loadTodayState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.date !== dateKey()) return null;
    return { ...parsed, guessedLetters: new Set(parsed.guessedLetters ?? []) };
  } catch {
    return null;
  }
}

export function saveTodayState(state, phrase) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify({
      ...state,
      guessedLetters: [...state.guessedLetters],
      phrase,
      date: dateKey(),
    }));
  } catch {
    // Storage unavailable (private browsing quota, etc.) — game still
    // works for the session, it just won't resume after a refresh.
  }
}

// --- Stats / streaks -----------------------------------------------------

function defaultStats() {
  return {
    played: 0,
    won: 0,
    currentStreak: 0,
    maxStreak: 0,
    lastWinDateKey: null,
    // Index i = number of times a win happened with exactly i wrong guesses.
    guessDistribution: new Array(MAX_LIVES).fill(0),
  };
}

export function loadStats() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATS_KEY) ?? 'null');
    if (!raw) return defaultStats();
    return { ...defaultStats(), ...raw };
  } catch {
    return defaultStats();
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

/** Record the outcome of today's finished game. Idempotent per calendar day. */
export function recordResult(won, wrongCount, forDateKey = dateKey()) {
  const stats = loadStats();

  // Guard against double-counting (e.g. a stray extra call on state restore).
  if (stats.lastResultDateKey === forDateKey) return stats;

  stats.played += 1;
  if (won) {
    stats.won += 1;
    stats.currentStreak += 1;
    stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
    stats.guessDistribution[Math.min(wrongCount, MAX_LIVES - 1)] += 1;
  } else {
    stats.currentStreak = 0;
  }
  stats.lastResultDateKey = forDateKey;

  saveStats(stats);
  return stats;
}

// --- Theme ---------------------------------------------------------------

export function loadThemePreference() {
  try {
    return localStorage.getItem(THEME_KEY); // 'light' | 'dark' | null
  } catch {
    return null;
  }
}

export function saveThemePreference(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

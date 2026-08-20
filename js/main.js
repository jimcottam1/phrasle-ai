// -----------------------------------------------------------------------
// Phrasle AI — DOM orchestration. Wires the pure game logic (game.js) to
// the page, restores today's saved progress, and drives all UI feedback
// (tile reveal animations, keyboard state, modals, toasts, share text).
// -----------------------------------------------------------------------

import { MAX_LIVES, getPhraseForDate, createInitialState, applyGuess, isLetterInPhrase } from './game.js';
import { loadTodayState, saveTodayState, loadStats, recordResult, loadThemePreference, saveThemePreference } from './storage.js';
import { buildShareText } from './share.js';

const KEYBOARD_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

const today = getPhraseForDate();
const phrase = today.phrase;

let state = createInitialState();

// --- Restore saved progress for today, if any ---------------------------

const saved = loadTodayState();
if (saved && saved.phrase === phrase) {
  state = saved;
}

// --- Theme ----------------------------------------------------------------

function applyTheme(theme) {
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.setAttribute('data-theme', theme);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effectiveDark = theme === 'dark' || (theme !== 'light' && systemDark);
  document.getElementById('theme-icon').textContent = effectiveDark ? '☀️' : '🌙';
}

let currentTheme = loadThemePreference();
applyTheme(currentTheme);

document.getElementById('btn-theme').addEventListener('click', () => {
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const effectiveDark = currentTheme === 'dark' || (currentTheme !== 'light' && systemDark);
  currentTheme = effectiveDark ? 'light' : 'dark';
  saveThemePreference(currentTheme);
  applyTheme(currentTheme);
});

// --- Static header info ----------------------------------------------------

document.getElementById('hint-category').textContent = today.category;
document.getElementById('hint-tier').textContent = today.tier;
document.getElementById('hint-date').textContent = new Date().toLocaleDateString(undefined, {
  weekday: 'long', day: 'numeric', month: 'long',
});

// --- Rendering --------------------------------------------------------------

function renderLives() {
  const row = document.getElementById('lives-row');
  row.innerHTML = '';
  for (let i = 0; i < MAX_LIVES; i++) {
    const pip = document.createElement('span');
    const lost = i < state.wrongCount;
    pip.className = 'life-pip' + (lost ? ' life-pip--lost' : '');
    pip.textContent = lost ? '🖤' : '❤️';
    pip.setAttribute('aria-hidden', 'true');
    row.appendChild(pip);
  }
  row.setAttribute('aria-label', `${MAX_LIVES - state.wrongCount} of ${MAX_LIVES} lives remaining`);
}

// tile elements, in phrase order, alongside the letter each represents.
// Built once and mutated in place afterwards so only genuinely
// newly-revealed tiles get the flip animation (a full rebuild would
// replay it on every already-revealed tile too).
let tiles = [];

function buildPhraseBoard() {
  const board = document.getElementById('phrase-board');
  board.innerHTML = '';
  tiles = [];

  phrase.split(' ').forEach((word) => {
    const wordEl = document.createElement('div');
    wordEl.className = 'phrase-word';

    [...word].forEach((char) => {
      const tile = document.createElement('div');
      tile.className = 'phrase-tile';
      tile.setAttribute('aria-label', 'blank letter');
      wordEl.appendChild(tile);
      tiles.push({ el: tile, char, upper: char.toUpperCase() });
    });

    board.appendChild(wordEl);
  });
}

function renderPhrase() {
  tiles.forEach(({ el, char, upper }) => {
    const alreadyRevealed = el.classList.contains('phrase-tile--revealed');
    const shouldReveal = state.guessedLetters.has(upper) || state.gameOver;
    if (!shouldReveal) return;

    el.textContent = char;
    el.removeAttribute('aria-label');
    el.classList.add('phrase-tile--revealed');
    if (!alreadyRevealed) {
      // Trigger the flip only for tiles revealed by this render pass.
      el.style.animation = 'none';
      // eslint-disable-next-line no-unused-expressions
      el.offsetHeight; // force reflow so the animation restarts
      el.style.animation = '';
    }
    if (state.gameOver && !state.won && !state.guessedLetters.has(upper)) {
      el.classList.add('phrase-tile--loss');
    }
  });
}

function renderKeyboard() {
  const container = document.getElementById('keyboard');
  container.innerHTML = '';

  KEYBOARD_ROWS.forEach((row) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'key-row';

    [...row].forEach((letter) => {
      const key = document.createElement('button');
      key.type = 'button';
      key.className = 'key';
      key.textContent = letter;
      key.dataset.letter = letter;
      key.setAttribute('aria-label', `Guess letter ${letter}`);

      if (state.guessedLetters.has(letter)) {
        key.classList.add(isLetterInPhrase(letter, phrase) ? 'key--correct' : 'key--wrong');
        key.disabled = true;
      }
      if (state.gameOver) key.disabled = true;

      key.addEventListener('click', () => handleGuess(letter));
      rowEl.appendChild(key);
    });

    container.appendChild(rowEl);
  });
}

function renderAll() {
  renderPhrase();
  renderLives();
  renderKeyboard();
}

function setStatus(msg) {
  document.getElementById('status-line').textContent = msg;
}

// --- Guessing ---------------------------------------------------------------

function handleGuess(letter) {
  if (state.gameOver || state.guessedLetters.has(letter)) return;

  const next = applyGuess(state, letter, phrase);
  const correct = next.correct;
  state = next;

  if (correct) {
    renderPhrase();
    setStatus(`"${letter}" is in the phrase!`);
  } else {
    flashKey(letter);
    setStatus(`"${letter}" is not in the phrase.`);
  }
  renderLives();
  updateKeyState(letter, correct);

  if (state.gameOver) {
    endGame();
  } else {
    saveTodayState(state, phrase);
  }
}

function flashKey(letter) {
  const key = document.querySelector(`.key[data-letter="${letter}"]`);
  if (!key) return;
  key.classList.add('key--shake');
  setTimeout(() => key.classList.remove('key--shake'), 400);
}

function updateKeyState(letter, correct) {
  const key = document.querySelector(`.key[data-letter="${letter}"]`);
  if (!key) return;
  key.classList.add(correct ? 'key--correct' : 'key--wrong');
  key.disabled = true;
}

document.addEventListener('keydown', (e) => {
  if (state.gameOver) return;
  if (!document.getElementById('modal-how').hidden) return;
  if (!document.getElementById('modal-stats').hidden) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const letter = e.key.toUpperCase();
  if (letter.length === 1 && letter >= 'A' && letter <= 'Z') {
    handleGuess(letter);
  }
});

// --- End of game --------------------------------------------------------

let shareText = '';

function endGame() {
  renderPhrase();

  const stats = recordResult(state.won, state.wrongCount);

  shareText = buildShareText({
    phrase,
    category: today.category,
    tier: today.tier,
    guessOrder: state.guessOrder,
    won: state.won,
    wrongCount: state.wrongCount,
    dayIndex: today.dayIndex,
  });

  saveTodayState(state, phrase);

  document.getElementById('end-title').textContent = state.won
    ? `You solved it! 🎉`
    : `Out of lives 💀`;
  document.getElementById('end-sub').innerHTML = state.won
    ? `${MAX_LIVES - state.wrongCount} of ${MAX_LIVES} lives left.`
    : `The phrase was <strong>${phrase}</strong>.`;
  document.getElementById('end-next').textContent = `Come back tomorrow for a new phrase. Current streak: ${stats.currentStreak}.`;

  document.getElementById('end-panel').hidden = false;
  setStatus(state.won ? 'Solved! Nice work.' : 'Better luck tomorrow.');
}

// --- If restoring a finished game, re-run the end panel without re-recording ---

if (state.gameOver) {
  shareText = buildShareText({
    phrase,
    category: today.category,
    tier: today.tier,
    guessOrder: state.guessOrder,
    won: state.won,
    wrongCount: state.wrongCount,
    dayIndex: today.dayIndex,
  });
  const stats = loadStats();
  document.getElementById('end-title').textContent = state.won ? `You solved it! 🎉` : `Out of lives 💀`;
  document.getElementById('end-sub').innerHTML = state.won
    ? `${MAX_LIVES - state.wrongCount} of ${MAX_LIVES} lives left.`
    : `The phrase was <strong>${phrase}</strong>.`;
  document.getElementById('end-next').textContent = `You've already played today. Current streak: ${stats.currentStreak}.`;
  document.getElementById('end-panel').hidden = false;
  setStatus('Already played today — come back tomorrow.');
}

buildPhraseBoard();
renderAll();

// --- Share -----------------------------------------------------------------

const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

document.getElementById('btn-share').addEventListener('click', async () => {
  if (navigator.share && isMobile) {
    try {
      await navigator.share({ text: shareText });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      // fall through to clipboard/toast
    }
  }
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('Result copied to clipboard!');
      return;
    } catch {
      // fall through
    }
  }
  showToast(shareText, 5000);
});

// --- Modals ------------------------------------------------------------

function openModal(id) {
  document.getElementById(id).hidden = false;
}
function closeModal(id) {
  document.getElementById(id).hidden = true;
}

document.getElementById('btn-how').addEventListener('click', () => openModal('modal-how'));
document.getElementById('close-how').addEventListener('click', () => closeModal('modal-how'));
document.getElementById('btn-got-it').addEventListener('click', () => closeModal('modal-how'));

document.getElementById('btn-stats').addEventListener('click', openStats);
document.getElementById('btn-stats-end').addEventListener('click', openStats);
document.getElementById('close-stats').addEventListener('click', () => closeModal('modal-stats'));

['modal-how', 'modal-stats'].forEach((id) => {
  document.getElementById(id).addEventListener('click', (e) => {
    if (e.target.id === id) closeModal(id);
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  ['modal-how', 'modal-stats'].forEach((id) => {
    if (!document.getElementById(id).hidden) closeModal(id);
  });
});

function openStats() {
  const s = loadStats();
  const pct = s.played > 0 ? Math.round((s.won / s.played) * 100) : 0;
  const maxDist = Math.max(1, ...s.guessDistribution);

  const distRows = s.guessDistribution
    .map((count, wrongCount) => {
      const isToday = state.gameOver && state.won && state.wrongCount === wrongCount;
      const width = Math.max(8, Math.round((count / maxDist) * 100));
      return `
        <div class="dist-row">
          <span class="dist-label">${wrongCount}</span>
          <div class="dist-bar-track">
            <div class="dist-bar${isToday ? ' dist-bar--today' : ''}" style="width:${count > 0 ? width : 6}%">${count > 0 ? count : ''}</div>
          </div>
        </div>`;
    })
    .join('');

  document.getElementById('stats-content').innerHTML = `
    <div class="stats-grid">
      <div class="stat"><div class="stat-num">${s.played}</div><div class="stat-lbl">Played</div></div>
      <div class="stat"><div class="stat-num">${pct}%</div><div class="stat-lbl">Win %</div></div>
      <div class="stat"><div class="stat-num">${s.currentStreak}</div><div class="stat-lbl">Streak</div></div>
      <div class="stat"><div class="stat-num">${s.maxStreak}</div><div class="stat-lbl">Best</div></div>
    </div>
    <p class="dist-title">Wrong guesses on wins</p>
    ${distRows}
  `;
  openModal('modal-stats');
}

// --- First-run: show How to Play automatically ---------------------------

if (loadStats().played === 0 && !saved) {
  openModal('modal-how');
}

// --- Toast -------------------------------------------------------------

function showToast(message, duration = 2500) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('toast--visible');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove('toast--visible'), duration);
}

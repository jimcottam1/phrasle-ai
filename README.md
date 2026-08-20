# Phrasle AI

A daily word-phrase guessing game — guess the hidden phrase one letter at a
time, with 6 lives and a category hint. This is an **autonomous AI-driven
redesign** of [jimcottam1/phrasle](https://github.com/jimcottam1/phrasle),
built and shipped end-to-end by Claude.

**Play it: https://jimcottam1.github.io/phrasle-ai/**

## How it differs from the original `phrasle`

The original app and this one share the same core mechanic (a Hangman-style
daily phrase guess with lives and a category hint) but this is a full
rewrite, not a fork — different code, different architecture, expanded
content, and one deliberate feature removal:

| | Original (`phrasle`) | This project (`phrasle-ai`) |
|---|---|---|
| Backend | Supabase (shared daily/weekly leaderboard) | **None** — fully static |
| Leaderboard | Global, server-side | **Removed** — see below |
| Stats | Server + local | Local only (`localStorage`) |
| Phrase bank | ~250 phrases | ~220 phrases, re-curated, 12 categories |
| Daily selection | Difficulty-tiered 5-day pattern | Deterministic seeded shuffle, full-cycle coverage |
| Theme | Dark only | Light/dark, follows system + manual toggle |
| Share | Plain text | Wordle-style emoji grid + text |
| Build | Custom obfuscation build script | None — plain ES modules, no build step |

### Why no leaderboard?

The original ships a Supabase-backed shared leaderboard. Reusing that same
Supabase project here would risk mixing this app's traffic and test data
with the live app's real leaderboard — not acceptable. Standing up a
*separate* backend for this rewrite was out of scope (no credentials, and
a throwaway backend isn't worth the operational cost for a redesign
exercise). So instead of a shared leaderboard, this version tracks
everything **locally**: current streak, best streak, games played, win
percentage, and a wrong-guess distribution chart — all in your browser's
`localStorage`, nothing ever leaves your device. No accounts, no network
calls, no secrets, no server.

## What's improved

- **Zero backend, zero build-time secrets.** Plain HTML/CSS/ES modules,
  deployable as a static site with nothing but `actions/upload-pages-artifact`.
- **Light & dark themes**, following the OS preference by default with a
  manual override persisted per-device.
- **Wordle-style share card** — an emoji grid (🟩/⬛) of your guess order
  plus a summary, copied to the clipboard (or the native share sheet on
  mobile).
- **Local stats & streaks** — played, win %, current streak, best streak,
  and a guess-distribution bar chart, all client-side.
- **Deterministic daily phrase** via a seeded shuffle of the whole bank,
  so the entire phrase bank cycles through before anything repeats, with
  no server needed to keep everyone in sync.
- **Accessibility**: semantic landmarks, `aria-live` status updates,
  keyboard play (physical keyboard + on-screen), focus-manageable modals,
  `prefers-reduced-motion` support.
- **Animations**: tile flip on reveal, key shake on a wrong guess, life
  pips breaking — all skipped under `prefers-reduced-motion`.
- **Responsive** down to small phones, larger tap targets, no build
  tooling required to run it.
- **Curated, expanded phrase bank** (~220 phrases across 12 categories:
  Idiom, Proverb, Movie Quote, TV Quote, Shakespeare, Famous Saying,
  Sports, Advert Slogan, Nursery Rhyme, Song Lyric, Science, Geography).

## Running locally

No build step, no dependencies — it's plain static files. Any static file
server works, e.g.:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open the printed local URL in your browser.

## Project structure

```
index.html         Page shell / modals
css/style.css       All styling (theme tokens, layout, animations)
js/phrases.js       The phrase bank (phrase + category)
js/game.js          Pure game logic: daily selection, guess/win rules
js/storage.js       localStorage persistence (today's state, stats, theme)
js/share.js         Share text + emoji grid builder
js/main.js          DOM orchestration wiring it all together
.github/workflows/deploy.yml   GitHub Pages deploy on push to main
```

## Credit

Designed and implemented autonomously by [Claude](https://claude.com/claude-code)
(Anthropic), including all UI/UX, architecture, and content-curation
decisions, at the direction of the repo owner.

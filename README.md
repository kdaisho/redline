# REDLINE

**Play it: https://kdaisho.github.io/redline/**

[![The REDLINE board: rows of code-like text in red and blue on an amber terminal screen](public/og.png)](https://kdaisho.github.io/redline/)

REDLINE is a browser game played on the keyboard alone. The screen is a harsh
amber terminal full of code-like text in two colours. **Red is the enemy: delete
it. Blue is a friend: keep it.** Clear every red to reach the next stage. Each
stage has a time limit, two mistakes end the run, and bigger, cleaner deletes
score more. There are 50 stages. Nothing to install, no account, no mouse.

It needs a physical keyboard, so it does not work on a phone.

## Two ways to play

| Mode | Keys |
|---|---|
| **Standard** | The editing keys of an ordinary Mac text editor: arrows, `⌥` and `⌘` to move by word and line, `⇧` to select, `⌫` to delete. |
| **Vim** | The keys of the Vim editor, with LazyVim's bindings: `h j k l`, `w b e`, `x`, `dw`, `dd`, counts, text objects, Visual mode, search, flash jumps. Delete-only: there is no Insert mode. |

Pick the mode on the title screen with `1`, `2` or `Tab`. Each mode keeps its own
best score.

## New to Vim?

A first visit opens on a welcome screen. Choose **NEW TO VIM? START HERE** and the
game teaches the keys from zero: five tiny lessons, one idea each, with no clock.
After them it offers the real game, and 14 more lessons cover the faster
techniques. Stuck in a lesson? Press `?` and watch it solved.

Training (`T` on the title screen) also has free practice on any stage, with undo
and no time limit.

## Run it locally

You need [Node.js](https://nodejs.org/) 24 or newer and [pnpm](https://pnpm.io/).

```sh
pnpm install
pnpm dev        # the game, on http://localhost:5173
```

Other commands:

```sh
pnpm test       # the test suite (vitest)
pnpm typecheck  # TypeScript, no output
pnpm build      # a production build in dist/
node scripts/measure-stages.ts --check   # the stage balance checks
```

The game is TypeScript on an HTML canvas, built with Vite. All sound is
synthesised in the browser; there are no audio files. `REDLINE-spec.md` is the
full design: rules, controls, scoring, stages, rendering and audio.

Every push to `main` is deployed to GitHub Pages by
`.github/workflows/deploy.yml`.

/**
 * From lessons to the run (#60): the last from-zero lesson offers the game, the
 * first stages can be played with nothing but the keys those lessons taught, and
 * a newcomer's first game over points back to the lessons.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { type FieldState, countColor, redsRemaining, isMistake } from './state.ts';
import { loadStage, stageBudgetMs } from './stages.ts';
import { Vim } from './vim.ts';
import { LESSONS, startLessonCount } from './training.ts';
import { startGame, type Harness } from './testing/harness.ts';

const START = LESSONS.vim.filter((l) => l.section === 'start');
/** Every key a from-zero lesson teaches: h l x · j k · u · d Esc · the digits of a count. */
const TAUGHT = new Set(START.flatMap((l) => l.teaches ?? []));

describe('stages 1 to 3 with only the START HERE keys (#60)', () => {
  /** The next red run in reading order. */
  function firstRed(f: FieldState): { row: number; col: number; len: number } | null {
    for (let r = 0; r < f.lines.length; r++) {
      const ln = f.lines[r];
      const col = ln.findIndex((b) => b.color === 'red');
      if (col < 0) continue;
      let len = 0;
      while (ln[col + len]?.color === 'red') len++;
      return { row: r, col, len };
    }
    return null;
  }

  /** `3j`, or just `j` for one step, or nothing. */
  const move = (n: number, fwd: string, back: string): string[] => {
    if (n === 0) return [];
    const key = n > 0 ? fwd : back;
    const count = Math.abs(n);
    return count === 1 ? [key] : [...String(count), key];
  };

  /**
   * A beginner's bot: walk to each red run with counted h j k l and delete
   * exactly it with a counted x. Returns what it took to clear the stage.
   */
  function clear(stage: number, counted: boolean) {
    const f = loadStage(stage, 0);
    const vim = new Vim();
    const blues = countColor(f, 'blue');
    let presses = 0; // physical presses: a counted command is its digits + the key; a held move is one
    let deletes = 0;
    for (let red = firstRed(f), guard = 0; red; red = firstRed(f)) {
      if (++guard > 500) throw new Error(`stage ${stage + 1}: the bot is stuck`);
      const down = red.row - f.caret.line;
      const right = red.col - f.caret.col;
      const keys = counted
        ? [...move(down, 'j', 'k'), ...move(right, 'l', 'h'), ...move(red.len, 'x', 'x')]
        : [
            ...Array<string>(Math.abs(down)).fill(down > 0 ? 'j' : 'k'),
            ...Array<string>(Math.abs(right)).fill(right > 0 ? 'l' : 'h'),
            ...Array<string>(red.len).fill('x'),
          ];
      // moves can be held (one press per direction); every x is its own press
      presses += counted ? keys.length : (down !== 0 ? 1 : 0) + (right !== 0 ? 1 : 0) + red.len;
      expect(keys[0], 'a bare 0 is the row-start key, which no lesson has taught').not.toBe('0');
      for (const k of keys) {
        expect(TAUGHT.has(k), `stage ${stage + 1} needs ${k}`).toBe(true);
        const out = vim.key(f, k);
        if (out.deleted) {
          deletes++;
          expect(isMistake(out.deleted), `stage ${stage + 1}: ${keys.join('')}`).toBe(false);
        }
      }
    }
    expect(redsRemaining(f)).toBe(0);
    expect(countColor(f, 'blue')).toBe(blues);
    return { presses, deletes, budgetMs: stageBudgetMs(loadStage(stage, 0).lines) };
  }

  it('the lessons taught the keys the bot plays with', () => {
    for (const k of ['h', 'j', 'k', 'l', 'x', '3', '9']) expect(TAUGHT.has(k), k).toBe(true);
    for (const k of ['w', 'G', '$', 'D', 'v']) expect(TAUGHT.has(k), k).toBe(false);
  });

  for (const stage of [0, 1, 2]) {
    it(`stage ${stage + 1}: cleared with counted moves and a counted x, never touching blue`, () => {
      const r = clear(stage, true);
      expect(r.deletes).toBeGreaterThan(0);
    });

    it(`stage ${stage + 1}: cleared one x at a time too, inside the clock at under 3 presses a second`, () => {
      const r = clear(stage, false);
      expect(r.presses / (r.budgetMs / 1000)).toBeLessThan(3);
    });

    it(`stage ${stage + 1}: one x too many is never a strike -- no red run touches blue`, () => {
      const f = loadStage(stage, 0);
      for (const ln of f.lines)
        for (let c = 0; c < ln.length - 1; c++) {
          if (ln[c].color === 'red') expect(ln[c + 1].color, `row ${ln.map((b) => b.ch).join('')}`).not.toBe('blue');
          if (ln[c].color === 'blue') expect(ln[c + 1].color).not.toBe('red');
        }
    });
  }
});

describe('the offer after the last from-zero lesson (#60)', () => {
  let h: Harness;
  afterEach(() => h?.stop());
  const domKey = (k: string): string => (k === '<Esc>' ? 'Escape' : k === '<CR>' ? 'Enter' : k);

  /** Open Vim lesson `index` and clear it with its own solution. */
  function clearLesson(index: number, stored: Record<string, string> = {}): void {
    h = startGame({ 'redline.mode': 'vim', ...stored });
    h.press('t', 'ArrowDown', 'ArrowDown', 'Enter');
    for (let i = 0; i < index; i++) h.press('ArrowDown');
    h.press('Enter');
    h.press(...LESSONS.vim[index].solution.map(domKey));
    expect(h.scene().phase).toBe('cleared');
  }
  const last = startLessonCount('vim') - 1;

  it('is made on the last START HERE lesson only', () => {
    clearLesson(last);
    expect(h.scene().practice?.lesson?.offerRun).toBe(true);
    h.stop();
    clearLesson(last - 1);
    expect(h.scene().practice?.lesson?.offerRun).toBe(false);
    h.stop();
    clearLesson(last + 1);
    expect(h.scene().practice?.lesson?.offerRun).toBe(false);
  });

  it('Enter plays the game: stage 1 of a run, in Vim mode', () => {
    clearLesson(last);
    h.press('Enter');
    const s = h.scene();
    expect(s.phase).toBe('countdown');
    expect(s.practice).toBeNull(); // a real run, not practice
    expect(s.mode).toBe('vim');
    expect(s.hud.stage).toBe(1);
    expect(s.hud.score).toBe(0);
    expect(s.hud.stageLimitMs).toBeGreaterThan(0);
    h.run(2500);
    expect(h.scene().phase).toBe('playing');
    expect(h.rows()[0]).toBe('debugger;');
  });

  it('L keeps learning: the next lesson', () => {
    clearLesson(last);
    h.press('l');
    expect(h.scene().phase).toBe('playing');
    expect(h.scene().practice?.title).toBe('LESSON 06/19');
  });

  it('R and Esc still retry and go to the list', () => {
    clearLesson(last);
    h.press('r');
    expect(h.scene().practice?.title).toBe('LESSON 05/19');
    expect(h.scene().phase).toBe('playing');
    h.stop();
    clearLesson(last);
    h.press('Escape');
    expect(h.scene().phase).toBe('training');
  });

  it('on any other lesson Enter is the next lesson, and L does nothing', () => {
    clearLesson(last - 1);
    h.press('l');
    expect(h.scene().phase).toBe('cleared');
    h.press('Enter');
    expect(h.scene().practice?.title).toBe('LESSON 05/19');
  });
});

describe('the first game over points back to the lessons (#60)', () => {
  let h: Harness;
  afterEach(() => h?.stop());

  /** Start a run and lose it on stage 1: two x on the blue word of row 2. */
  function loseARun(): void {
    h.press('Enter');
    h.run(2500);
    expect(h.scene().phase).toBe('playing');
    h.press('j', '$', 'x', 'x');
    expect(h.scene().phase).toBe('over');
  }

  it('for a player who came in through START HERE: a line, and T opens the lessons', () => {
    h = startGame({ 'redline.mode': 'vim', 'redline.welcome': 'start' });
    loseARun();
    expect(h.scene().lessonsHint).toBe(true);
    h.press('t');
    expect(h.scene().phase).toBe('training');
    expect(h.scene().menu?.title).toBe('LESSONS');
  });

  it('only the first time', () => {
    h = startGame({ 'redline.mode': 'vim', 'redline.welcome': 'start' });
    loseARun();
    expect(h.scene().lessonsHint).toBe(true);
    loseARun(); // Enter restarts
    expect(h.scene().lessonsHint).toBe(false);
    h.press('t');
    expect(h.scene().phase).toBe('over');
    const stored = Object.fromEntries(h.store);
    h.stop();
    h = startGame(stored); // nor on a later visit
    loseARun();
    expect(h.scene().lessonsHint).toBe(false);
  });

  it('not for a player who said they know their keys, or who never saw the welcome', () => {
    for (const stored of [{ 'redline.welcome': 'keys' }, {}] as Record<string, string>[]) {
      h = startGame({ 'redline.mode': 'vim', ...stored });
      loseARun();
      expect(h.scene().lessonsHint).toBe(false);
      h.press('t');
      expect(h.scene().phase).toBe('over');
      h.stop();
    }
  });

  it('the whole beginner path: welcome, five lessons, the offer, a run', () => {
    h = startGame();
    h.press('Enter'); // START HERE
    const domKey = (k: string): string => (k === '<Esc>' ? 'Escape' : k);
    for (let i = 0; i < START.length; i++) {
      expect(h.scene().practice?.lesson?.title).toBe(START[i].title);
      h.press(...START[i].solution.map(domKey));
      expect(h.scene().phase).toBe('cleared');
      expect(h.scene().practice?.lesson?.star).toBe(true);
      h.press('Enter');
    }
    expect(h.scene().phase).toBe('countdown'); // the fifth Enter took the offer
    h.run(2500);
    h.press('9', 'x', 'j', '7', 'x'); // stage 1 with what lesson 5 taught
    expect(h.scene().phase).toBe('cleared');
    expect(h.scene().hud.strikes).toBe(0);
  });
});

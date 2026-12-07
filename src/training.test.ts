import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { startGame, type Harness } from './testing/harness.ts';
import { createField, redsRemaining, isMistake, applyMove, applySelect, standardDelete, moveRows, type FieldState } from './state.ts';
import { Vim } from './vim.ts';
import { createStandardKeymap } from './keymaps/standard.ts';
import {
  LESSONS,
  lessonBoard,
  parseRow,
  keys,
  chords,
  chordEvent,
  loadProgress,
  recordLesson,
  startLessonCount,
  type Lesson,
} from './training.ts';

function field(lesson: Lesson): FieldState {
  const f = createField(lessonBoard(lesson));
  if (lesson.caret) f.caret = { ...lesson.caret };
  return f;
}

/** Play a Vim lesson's solution: the deletes it took, any mistakes, and what is left. */
function playVim(lesson: Lesson) {
  const f = field(lesson);
  const vim = new Vim();
  let deletes = 0;
  let mistakes = 0;
  const trace: string[] = [];
  for (const k of lesson.solution) {
    if (k === '<Esc>') {
      // the game's rule (game.ts onVimKey): Esc with nothing to cancel opens the pause menu
      const st = vim.status();
      if (st.mode === 'normal' && st.pending === '' && !st.operator && st.prompt === null && st.flash === null)
        throw new Error(`${lesson.id}: <Esc> here would open the menu, not reach Vim`);
    }
    const out = vim.key(f, k);
    if (out.deleted && (out.deleted.red > 0 || out.deleted.blue > 0)) {
      deletes++;
      if (isMistake(out.deleted)) mistakes++;
      trace.push(`${k}: -${out.deleted.red}r -${out.deleted.blue}b`);
    }
  }
  const rows = f.lines.map((ln) => ln.map((b) => b.ch).join(''));
  return { deletes, mistakes, reds: redsRemaining(f), rows, trace };
}

/** Play a Standard lesson's chords through the real keymap and the same field actions as the game. */
function playStandard(lesson: Lesson) {
  const f = field(lesson);
  let goal = f.caret.col;
  let deletes = 0;
  let mistakes = 0;
  const trace: string[] = [];
  const keymap = createStandardKeymap({
    move: (a) => (goal = applyMove(f, goal, a)),
    select: (a) => (goal = applySelect(f, goal, a)),
    delete: (a) => {
      const r = standardDelete(f, a);
      goal = f.caret.col;
      if (r.red > 0 || r.blue > 0) {
        deletes++;
        if (isMistake(r)) mistakes++;
        trace.push(`${a}: -${r.red}r -${r.blue}b`);
      }
    },
    moveRow: (d) => {
      if (moveRows(f, d)) goal = f.caret.col;
    },
    undo: () => {},
  });
  for (const c of lesson.solution) {
    const action = keymap.resolve(chordEvent(c) as KeyboardEvent);
    if (!action) throw new Error(`${lesson.id}: ${c} does nothing`);
    action.fire();
  }
  const rows = f.lines.map((ln) => ln.map((b) => b.ch).join(''));
  return { deletes, mistakes, reds: redsRemaining(f), rows, trace };
}

describe('lesson markup', () => {
  it('reads red text, «blue» text and spaces', () => {
    const row = parseRow('ab «c d»e');
    expect(row.map((b) => b.color)).toEqual(['red', 'red', null, 'blue', null, 'blue', 'red']);
    expect(row.map((b) => b.ch).join('')).toBe('ab c de');
  });

  it('expands Standard chords', () => {
    expect(chords('→×3 ⇧⌘→ ⌫')).toEqual(['→', '→', '→', '⇧⌘→', '⌫']);
    expect(chordEvent('⇧⌥←')).toMatchObject({ key: 'ArrowLeft', shiftKey: true, altKey: true, metaKey: false });
  });

  it('splits engine key names', () => {
    expect(keys('d/foo<CR><C-v>j')).toEqual(['d', '/', 'f', 'o', 'o', '<CR>', '<C-v>', 'j']);
  });
});

describe('Vim lessons (#44)', () => {
  const lessons = LESSONS.vim;

  it('has unique ids and a board with red on it', () => {
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length);
    for (const l of lessons) expect(redsRemaining(field(l)), l.id).toBeGreaterThan(0);
  });

  for (const lesson of LESSONS.vim) {
    it(`${lesson.id}: the intended keys clear it on target, with no mistake`, () => {
      const r = playVim(lesson);
      const info = JSON.stringify(r);
      expect(r.mistakes, info).toBe(0);
      expect(r.reds, info).toBe(0);
      expect(r.deletes, info).toBeLessThanOrEqual(lesson.target);
    });

    it(`${lesson.id}: the target is not met by accident (it takes a delete per target)`, () => {
      // the target equals what the intended solution needs — not a loose upper bound
      expect(playVim(lesson).deletes).toBe(lesson.target);
    });
  }
});

describe('lessons from zero (#58)', () => {
  const lessons = LESSONS.vim;
  const start = lessons.filter((l) => l.section === 'start');

  it('five of them, first in the list, followed by the x and hjkl recap', () => {
    expect(start.map((l) => l.id)).toEqual([
      'vim-start-cursor',
      'vim-start-updown',
      'vim-start-delete',
      'vim-start-normal',
      'vim-start-counts',
    ]);
    expect(lessons.slice(0, start.length)).toEqual(start);
    expect(startLessonCount('vim')).toBe(5);
    expect(lessons[start.length].id).toBe('vim-x');
    expect(startLessonCount('standard')).toBe(0);
  });

  it('the 14 technique lessons keep their ids and order (progress is stored by id)', () => {
    expect(lessons.slice(start.length).map((l) => l.id)).toEqual([
      'vim-x', 'vim-words', 'vim-iw', 'vim-rows', 'vim-counts', 'vim-find', 'vim-percent',
      'vim-brackets', 'vim-miniai', 'vim-visual', 'vim-block', 'vim-search', 'vim-flash', 'vim-repeat',
    ]);
  });

  it('a lesson never needs a key that it or an earlier lesson has not taught', () => {
    const taught = new Set<string>();
    for (const l of start) {
      for (const k of l.teaches ?? []) taught.add(k);
      for (const k of l.solution) expect(taught.has(k), `${l.id} needs ${k}`).toBe(true);
    }
    // …and the recap after them needs nothing new either
    for (const k of lessons[start.length].solution) expect(taught.has(k), `vim-x needs ${k}`).toBe(true);
  });

  it('each one teaches something, and fits the panel: at most three lines of 96 characters', () => {
    for (const l of start) {
      expect(l.teaches?.length, l.id).toBeGreaterThan(0);
      expect(l.explain.length, l.id).toBeLessThanOrEqual(3);
      for (const line of l.explain) expect(line.length, `${l.id}: ${line}`).toBeLessThanOrEqual(96);
    }
  });

  it('DELETE is the first place a mistake is possible: one x too many takes blue', () => {
    const l = start.find((x) => x.id === 'vim-start-delete')!;
    expect(playVim({ ...l, solution: keys('llllllllxxx') }).mistakes).toBe(1);
    // the two lessons before it need x on a single red character
    for (const id of ['vim-start-cursor', 'vim-start-updown']) expect(playVim(start.find((x) => x.id === id)!).deletes).toBeLessThanOrEqual(2);
  });

  it('NORMAL MODE: the half-typed d is cancelled by Esc, and d without it is recoverable', () => {
    const l = start.find((x) => x.id === 'vim-start-normal')!;
    expect(l.solution.slice(0, 2)).toEqual(['d', '<Esc>']);
    // forgetting Esc: `dj` takes both rows — a mistake, which the lesson lets you undo
    expect(playVim({ ...l, solution: keys('dj') }).mistakes).toBe(1);
  });
});

describe('the lesson list (#58)', () => {
  let h: Harness;
  afterEach(() => h?.stop());
  const open = (mode: string): void => {
    h = startGame({ 'redline.mode': mode });
    h.press('t', 'ArrowDown', 'ArrowDown', 'Enter'); // training → LESSONS
  };
  const labels = () => h.scene().menu!.items.map((i) => (i.id === 'heading' ? `[${i.label}]` : i.label));
  const selected = () => h.scene().menu!.items[h.scene().menu!.index];

  it('Vim: START HERE over the five new lessons, TECHNIQUES over the 14 old ones', () => {
    open('vim');
    const rows = labels();
    expect(rows[0]).toBe('[START HERE]');
    expect(rows[1]).toBe('01  THE CURSOR');
    expect(rows[5]).toBe('05  HOLD NOTHING');
    expect(rows[6]).toBe('[TECHNIQUES]');
    expect(rows[7]).toBe('06  ONE CHARACTER');
    expect(rows.at(-2)).toBe('19  REPEAT AND MOVE ROWS');
    expect(rows.at(-1)).toBe('BACK');
  });

  it('the cursor steps over the headings and wraps through BACK', () => {
    open('vim');
    expect(selected().label).toBe('01  THE CURSOR');
    h.press('j', 'j', 'j', 'j');
    expect(selected().label).toBe('05  HOLD NOTHING');
    h.press('j');
    expect(selected().label).toBe('06  ONE CHARACTER'); // not the heading
    h.press('k');
    expect(selected().label).toBe('05  HOLD NOTHING');
    h.press('k', 'k', 'k', 'k', 'k');
    expect(selected().label).toBe('BACK');
  });

  it('Enter starts the lesson under the cursor', () => {
    open('vim');
    h.press('j', 'j', 'j', 'j', 'j', 'Enter');
    expect(h.scene().practice?.title).toBe('LESSON 06/19');
    expect(h.scene().practice?.lesson?.title).toBe('ONE CHARACTER');
  });

  it('stored progress from before the new lessons still shows, and the list opens on the first lesson without a ★', () => {
    h = startGame({ 'redline.mode': 'vim', 'redline.training.vim': JSON.stringify({ 'vim-x': 'star', 'vim-words': 'pass' }) });
    h.press('t');
    expect(h.scene().menu!.items.find((i) => i.id === 'lessons')?.value).toBe('★ 1 / 19');
    h.press('ArrowDown', 'ArrowDown', 'Enter');
    const items = h.scene().menu!.items;
    expect(items.find((i) => i.label === '06  ONE CHARACTER')?.value).toBe('★');
    expect(items.find((i) => i.label === '07  WORDS')?.value).toBe('DONE');
    expect(selected().label).toBe('01  THE CURSOR');
  });

  it('Standard has no headings', () => {
    open('standard');
    expect(labels().some((l) => l.startsWith('['))).toBe(false);
    expect(labels()).toHaveLength(LESSONS.standard.length + 1);
  });
});

describe('Standard lessons (#45)', () => {
  const lessons = LESSONS.standard;

  it('has unique ids and a board with red on it', () => {
    expect(lessons.length).toBeGreaterThan(0);
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length);
    for (const l of lessons) expect(redsRemaining(field(l)), l.id).toBeGreaterThan(0);
  });

  for (const lesson of LESSONS.standard) {
    it(`${lesson.id}: the intended chords clear it on exactly its target, with no mistake`, () => {
      const r = playStandard(lesson);
      const info = JSON.stringify(r);
      expect(r.mistakes, info).toBe(0);
      expect(r.reds, info).toBe(0);
      expect(r.deletes, info).toBe(lesson.target);
    });
  }

  it('the glued lesson really is a trap for the word chord', () => {
    const glued = lessons.find((l) => l.id === 'std-glued')!;
    const r = playStandard({ ...glued, solution: chords('⌘→ ⌥⌫') });
    expect(r.mistakes).toBe(1);
  });
});

describe('lesson progress', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });

  it('records passes and stars per mode, and never downgrades a star', () => {
    recordLesson('vim', 'vim-x', false);
    expect(loadProgress('vim')).toEqual({ 'vim-x': 'pass' });
    recordLesson('vim', 'vim-x', true);
    recordLesson('vim', 'vim-x', false);
    expect(loadProgress('vim')).toEqual({ 'vim-x': 'star' });
    expect(loadProgress('standard')).toEqual({});
  });
});

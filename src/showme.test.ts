/**
 * Show me (#59): `?` in a lesson plays its intended solution on the board, then
 * hands a fresh board back. Played on the real Game through the key controller.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { redsRemaining } from './state.ts';
import { type Mode } from './modes.ts';
import { LESSONS, capLabel, keys } from './training.ts';
import { startGame, type Harness } from './testing/harness.ts';

let h: Harness;
afterEach(() => h?.stop());

/** Open lesson `index` of `mode` from the title: training → LESSONS → the row → Enter. */
function openLesson(mode: Mode, index: number): void {
  h = startGame({ 'redline.mode': mode });
  h.press('t', 'ArrowDown', 'ArrowDown', 'Enter');
  for (let i = 0; i < index; i++) h.press('ArrowDown');
  h.press('Enter');
  expect(h.scene().practice?.lesson?.title).toBe(LESSONS[mode][index].title);
}

const lessonView = () => h.scene().practice!.lesson!;
const replaying = () => lessonView().replay !== null;
/** A Vim engine key name as the keydown that produces it. */
const domKey = (k: string): string => (k === '<Esc>' ? 'Escape' : k === '<CR>' ? 'Enter' : k);
const indexOf = (mode: Mode, id: string) => LESSONS[mode].findIndex((l) => l.id === id);

describe('Show me (#59)', () => {
  for (const mode of ['vim', 'standard'] as const) {
    it(`${mode}: every lesson's replay solves the board, then resets it and records nothing`, () => {
      LESSONS[mode].forEach((lesson, index) => {
        openLesson(mode, index);
        const fresh = h.rows();
        const caret = { ...h.scene().field.caret };
        h.press('?');
        expect(replaying(), lesson.id).toBe(true);
        expect(h.rows(), lesson.id).toEqual(fresh);

        // run until every key has been pressed: the board is solved, the replay still up
        let guard = 0;
        while (replaying() && lessonView().replay!.keys.length < lesson.solution.length) {
          h.run(100);
          if (++guard > 1000) throw new Error(`${lesson.id}: the replay is stuck`);
        }
        expect(lessonView().replay!.keys, lesson.id).toEqual(lesson.solution.map(capLabel));
        expect(redsRemaining(h.scene().field), lesson.id).toBe(0);
        expect(h.scene().phase, lesson.id).toBe('playing'); // not a clear
        expect(h.scene().practice!.mistakes, lesson.id).toBe(0);

        h.run(3000); // the hold on the solved board, then the reset
        expect(replaying(), lesson.id).toBe(false);
        expect(h.scene().phase, lesson.id).toBe('playing');
        expect(h.rows(), lesson.id).toEqual(fresh);
        expect(h.scene().field.caret, lesson.id).toEqual(caret);
        expect(lessonView().deletes, lesson.id).toBe(0);
        expect(h.scene().hud.score, lesson.id).toBe(0); // what the replay deleted is not the player's score
        expect(h.store.has(`redline.training.${mode}`), lesson.id).toBe(false);
        h.stop();
      });
    });
  }

  it('keys appear one at a time, at one pace', () => {
    openLesson('vim', 0);
    h.press('?');
    expect(lessonView().replay!.keys).toEqual([]);
    h.run(1000);
    expect(lessonView().replay!.keys).toEqual(['l']);
    h.run(600);
    expect(lessonView().replay!.keys).toEqual(['l', 'l']);
    h.run(600);
    expect(lessonView().replay!.keys).toHaveLength(3);
  });

  it('Esc stops it and resets the board, without opening the menu', () => {
    openLesson('vim', indexOf('vim', 'vim-rows'));
    const fresh = h.rows();
    h.press('?');
    h.run(2000); // into the solution: the first row is gone
    expect(h.rows()).not.toEqual(fresh);
    h.press('Escape');
    expect(replaying()).toBe(false);
    expect(h.rows()).toEqual(fresh);
    expect(h.scene().menu).toBeNull();
    expect(h.scene().phase).toBe('playing');
    h.run(5000); // and it stays stopped
    expect(h.rows()).toEqual(fresh);
  });

  it('keys pressed by the player during the replay do nothing', () => {
    for (const mode of ['vim', 'standard'] as const) {
      openLesson(mode, 0);
      h.press('?');
      h.run(1000);
      const before = { rows: h.rows(), caret: { ...h.scene().field.caret }, keys: lessonView().replay!.keys.length };
      h.press('x', 'l', 'j', 'd', 'd', 'u', '?', 'Enter', ' ', 'ArrowRight', 'Backspace', 'Delete', 'r', 't', 'm');
      expect(h.rows()).toEqual(before.rows);
      expect(h.scene().field.caret).toEqual(before.caret);
      expect(lessonView().replay!.keys).toHaveLength(before.keys);
      expect(h.scene().vim?.pending ?? '').toBe('');
      expect(h.scene().phase).toBe('playing');
      h.stop();
    }
  });

  it('a lesson cleared after Show me still passes and still earns its star', () => {
    const index = indexOf('vim', 'vim-start-counts');
    openLesson('vim', index);
    h.press('?');
    h.run(20000);
    expect(replaying()).toBe(false);
    h.press(...LESSONS.vim[index].solution.map(domKey));
    expect(h.scene().phase).toBe('cleared');
    expect(lessonView().star).toBe(true);
    expect(JSON.parse(h.store.get('redline.training.vim')!)).toEqual({ 'vim-start-counts': 'star' });
  });

  it('the Esc menu has a SHOW ME entry that starts it', () => {
    openLesson('standard', 0);
    h.press('Escape');
    const items = h.scene().menu!.items;
    const at = items.findIndex((i) => i.id === 'showme');
    expect(at).toBeGreaterThan(0);
    for (let i = 0; i < at; i++) h.press('ArrowDown');
    h.press('Enter');
    expect(h.scene().menu).toBeNull();
    expect(replaying()).toBe(true);
  });

  it('the menu and the help screen hold the replay; it goes on when they close', () => {
    openLesson('vim', 0);
    h.press('?');
    h.run(1000);
    expect(lessonView().replay!.keys).toHaveLength(1);
    h.press('F1');
    h.run(5000);
    expect(lessonView().replay!.keys).toHaveLength(1);
    h.press('F1');
    h.run(700);
    expect(lessonView().replay!.keys).toHaveLength(2);
  });

  it('Vim: ? is still Vim\'s own inside a command — d? searches backward', () => {
    openLesson('vim', indexOf('vim', 'vim-search'));
    h.press('d', '?');
    expect(replaying()).toBe(false);
    expect(h.scene().vim?.prompt).toBe('?');
    h.press('Escape');
    h.press('/', '?'); // a character of the search text
    expect(replaying()).toBe(false);
    expect(h.scene().vim?.prompt).toBe('/?');
  });

  it('? is only Show me in a lesson: free practice keeps Vim\'s backward search', () => {
    h = startGame({ 'redline.mode': 'vim' });
    h.press('t', 'Enter'); // PRACTICE on stage 1
    expect(h.scene().practice?.lesson).toBeNull();
    h.press('?');
    expect(h.scene().vim?.prompt).toBe('?');
  });

  it('no solution uses a bare ? or u, which the lesson screen claims', () => {
    for (const l of LESSONS.vim) {
      expect(l.solution.includes('?'), l.id).toBe(false);
    }
    expect(keys('d<Esc>').map(capLabel)).toEqual(['d', 'Esc']);
    expect(['<CR>', '<C-v>', '<A-j>', ' ', 'x', '⇧⌘→'].map(capLabel)).toEqual(['Enter', 'Ctrl-v', 'Alt-j', 'Space', 'x', '⇧⌘→']);
  });
});

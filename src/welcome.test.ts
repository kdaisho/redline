import { describe, it, expect, afterEach } from 'vitest';
import { isFirstVisit, WELCOME_ITEMS } from './welcome.ts';
import { LESSONS } from './training.ts';
import { startGame, type Harness } from './testing/harness.ts';

const keyList = (...keys: string[]) => ({ length: keys.length, key: (i: number) => keys[i] ?? null });

describe('first visit (#57)', () => {
  it('is a visit that has left no REDLINE key behind', () => {
    expect(isFirstVisit(keyList())).toBe(true);
    expect(isFirstVisit(keyList('theme', 'other.app'))).toBe(true);
    expect(isFirstVisit(null)).toBe(true); // storage blocked
  });

  it('any REDLINE key makes it a return visit', () => {
    for (const key of ['redline.mode', 'redline.welcome', 'redline.best', 'redline.best.vim', 'redline.muted', 'redline.training.vim'])
      expect(isFirstVisit(keyList('theme', key)), key).toBe(false);
  });
});

describe('welcome screen (#57)', () => {
  let h: Harness;
  afterEach(() => h.stop());

  it('a first visit opens on the welcome screen, START HERE selected', () => {
    h = startGame();
    expect(h.scene().phase).toBe('welcome');
    expect(WELCOME_ITEMS[h.scene().welcome!.index].id).toBe('start');
    expect(h.store.size).toBe(0); // looking at it stores nothing
  });

  it('a returning visit opens on the title screen', () => {
    const visits: Record<string, string>[] = [{ 'redline.mode': 'standard' }, { 'redline.welcome': 'keys' }, { 'redline.best': '{"score":10}' }];
    for (const stored of visits) {
      h = startGame(stored);
      expect(h.scene().phase, JSON.stringify(stored)).toBe('start');
      expect(h.scene().welcome).toBeNull();
      h.stop();
    }
    h = startGame({ 'redline.sfx.volume': '5' });
    expect(h.scene().phase).toBe('start');
  });

  it('START HERE: Vim mode and the first lesson, with no screen in between', () => {
    h = startGame();
    h.press('Enter');
    const s = h.scene();
    expect(s.phase).toBe('playing');
    expect(s.mode).toBe('vim');
    expect(s.practice?.lesson?.title).toBe(LESSONS.vim[0].title);
    expect(s.practice?.title).toMatch(/^LESSON 01\//);
    expect(h.store.get('redline.welcome')).toBe('start');
    expect(h.store.get('redline.mode')).toBe('vim');
  });

  it('I KNOW MY KEYS: the title screen as it always was', () => {
    h = startGame();
    h.press('j');
    expect(WELCOME_ITEMS[h.scene().welcome!.index].id).toBe('keys');
    h.press('Enter');
    const s = h.scene();
    expect(s.phase).toBe('start');
    expect(s.mode).toBe('standard');
    expect(h.store.get('redline.welcome')).toBe('keys');
    expect(h.store.has('redline.mode')).toBe(false);
  });

  it('the rows move with the arrows and j / k, and wrap', () => {
    h = startGame();
    const at = () => h.scene().welcome!.index;
    h.press('ArrowDown');
    expect(at()).toBe(1);
    h.press('ArrowUp');
    expect(at()).toBe(0);
    h.press('k');
    expect(at()).toBe(1);
    h.press('j');
    expect(at()).toBe(0);
  });

  it('Esc is a no-thanks: the title, and the screen does not come back', () => {
    h = startGame();
    h.press('Escape');
    expect(h.scene().phase).toBe('start');
    expect(h.scene().menu).toBeNull(); // not the options menu
    const stored = Object.fromEntries(h.store);
    h.stop();
    h = startGame(stored);
    expect(h.scene().phase).toBe('start');
  });

  it('shows once: the visit after a choice starts on the title', () => {
    h = startGame();
    h.press('Enter');
    const stored = Object.fromEntries(h.store);
    h.stop();
    h = startGame(stored);
    expect(h.scene().phase).toBe('start');
    expect(h.scene().mode).toBe('vim');
  });

  it('game keys do nothing on it: no run starts, no mode switch, no training', () => {
    h = startGame();
    h.press('2', 't', 's', 'x', 'F1');
    expect(h.scene().phase).toBe('welcome');
    expect(h.scene().mode).toBe('standard');
    expect(h.scene().helpOpen).toBe(false);
  });

  it('the title menu has a WELCOME entry that shows it again', () => {
    h = startGame({ 'redline.welcome': 'keys', 'redline.mode': 'standard' });
    h.press('Escape');
    const menu = h.scene().menu!;
    const at = menu.items.findIndex((i) => i.id === 'welcome');
    expect(at).toBeGreaterThan(0);
    for (let i = 0; i < at; i++) h.press('ArrowDown');
    h.press('Enter');
    expect(h.scene().phase).toBe('welcome');
    expect(h.scene().menu).toBeNull();
    h.press('Enter'); // START HERE works from there too
    expect(h.scene().phase).toBe('playing');
    expect(h.scene().mode).toBe('vim');
  });
});

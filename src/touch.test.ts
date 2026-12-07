import { describe, it, expect } from 'vitest';
import { isTouchOnly, gateOnKeyboard } from './touch.ts';

/** A matchMedia that answers from a list of the queries that match. */
const media = (...matching: string[]) => (q: string) => ({ matches: matching.includes(q) });

describe('touch-only devices (#61)', () => {
  it('a phone: no fine pointer, nothing that hovers', () => {
    expect(isTouchOnly(media())).toBe(true);
  });

  it('a computer with a mouse or trackpad is not touch-only', () => {
    expect(isTouchOnly(media('(any-pointer: fine)', '(any-hover: hover)'))).toBe(false);
  });

  it('a touch-screen laptop still has a trackpad; a tablet with a mouse has a fine pointer', () => {
    expect(isTouchOnly(media('(any-pointer: fine)'))).toBe(false);
    expect(isTouchOnly(media('(any-hover: hover)'))).toBe(false);
  });

  it('when the browser cannot say, the game is shown', () => {
    expect(isTouchOnly(undefined)).toBe(false);
    expect(
      isTouchOnly(() => {
        throw new Error('no media queries');
      }),
    ).toBe(false);
  });
});

describe('the keyboard notice (#61)', () => {
  const el = () => ({ hidden: false }) as HTMLElement;

  it('replaces the game until any key is pressed, then starts it once', () => {
    const target = new EventTarget();
    const notice = el();
    const game = el();
    notice.hidden = true;
    let starts = 0;
    gateOnKeyboard(notice, game, () => starts++, target as unknown as Window);
    expect(notice.hidden).toBe(false);
    expect(game.hidden).toBe(true);
    expect(starts).toBe(0);

    target.dispatchEvent(new Event('keydown'));
    expect(notice.hidden).toBe(true);
    expect(game.hidden).toBe(false);
    expect(starts).toBe(1);

    target.dispatchEvent(new Event('keydown')); // later keys are the game's
    expect(starts).toBe(1);
  });

  it('a touch does not start it', () => {
    const target = new EventTarget();
    const notice = el();
    let starts = 0;
    gateOnKeyboard(notice, el(), () => starts++, target as unknown as Window);
    target.dispatchEvent(new Event('pointerdown'));
    target.dispatchEvent(new Event('touchstart'));
    expect(starts).toBe(0);
    expect(notice.hidden).toBe(false);
  });
});

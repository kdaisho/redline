/**
 * A headless Game for tests: the real Game, key controller, keymaps and Vim
 * engine, with the browser around them stubbed (a window that only dispatches
 * events, a Map for localStorage, no animation frames, no audio). Keys go in as
 * keydown events; frames are stepped by hand.
 */
import { vi } from 'vitest';
import { Game } from '../game.ts';
import { type Scene } from '../render.ts';

export interface Harness {
  game: Game;
  store: Map<string, string>;
  /** Press and release keys, one after another. Names are `KeyboardEvent.key` values. */
  press(...keys: string[]): void;
  /** Type printable characters one by one. */
  type(text: string): void;
  /** Advance the game by `ms`, in frames of about 16 ms. */
  run(ms: number): void;
  scene(): Scene;
  /** The board as text, a row per entry. */
  rows(): string[];
  stop(): void;
}

function keyEvent(type: string, key: string) {
  return Object.assign(new Event(type, { cancelable: true }), {
    key,
    code: `Key:${key}`,
    getModifierState: () => false,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: key.length === 1 && key !== key.toLowerCase(),
    repeat: false,
  });
}

/** Start a game over `stored` (what localStorage holds on arrival). Call `stop()` when done. */
export function startGame(stored: Record<string, string> = {}): Harness {
  const store = new Map(Object.entries(stored));
  vi.stubGlobal('localStorage', {
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
  });
  const win = Object.assign(new EventTarget(), {
    setTimeout: (f: () => void, ms?: number) => setTimeout(f, ms),
    clearTimeout: (id: number) => clearTimeout(id),
    setInterval: (f: () => void, ms?: number) => setInterval(f, ms),
    clearInterval: (id: number) => clearInterval(id),
    location: { assign: () => {} },
  });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});

  const game = new Game({} as CanvasRenderingContext2D, 1500, 1100);
  game.start();
  let now = performance.now();
  let stopped = false;

  const press = (...keys: string[]): void => {
    for (const key of keys) {
      win.dispatchEvent(keyEvent('keydown', key));
      win.dispatchEvent(keyEvent('keyup', key));
    }
  };
  return {
    game,
    store,
    press,
    type: (text) => press(...text),
    run: (ms) => {
      for (const end = now + ms; now < end; ) {
        now = Math.min(end, now + 16);
        game.step(now);
      }
    },
    scene: () => game.scene(),
    rows: () => game.scene().field.lines.map((ln) => ln.map((b) => b.ch).join('')),
    stop: () => {
      if (stopped) return; // a test may stop its game before the shared teardown does
      stopped = true;
      game.stop();
      vi.unstubAllGlobals();
    },
  };
}

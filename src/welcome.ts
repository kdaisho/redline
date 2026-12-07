/**
 * The welcome screen (#57): what a first visit sees before the title screen. It
 * says what the game is and offers a way in for someone who has never used Vim.
 * This module holds the pure parts: who counts as a first visitor, the remembered
 * choice, and the screen's wording.
 */

/** The two ways off the welcome screen. */
export type WelcomeChoice = 'start' | 'keys';

export interface WelcomeItem {
  id: WelcomeChoice;
  label: string;
  /** What choosing it does, shown under the rows while it is selected. */
  note: string;
}

export const WELCOME_ITEMS: readonly WelcomeItem[] = [
  { id: 'start', label: 'NEW TO VIM? START HERE', note: 'SHORT LESSONS FROM ZERO, ONE KEY AT A TIME -- NO CLOCK' },
  { id: 'keys', label: 'I KNOW MY KEYS', note: 'STRAIGHT TO THE GAME' },
];

/** What the game is, in the fewest words. */
export const WELCOME_INTRO: readonly string[] = [
  'A GAME PLAYED ON THE KEYBOARD ALONE.',
  'DELETE THE RED TEXT. KEEP THE BLUE. BE QUICK.',
];

/** What Vim is, for someone who has never heard the word. */
export const WELCOME_VIM: readonly string[] = [
  'VIM IS A TEXT EDITOR DRIVEN FROM THE KEYBOARD ALONE: ONE KEY PER MOVE, NO MOUSE.',
  'THIS GAME PLAYS WITH ITS KEYS, AND TEACHES THEM.',
];

/** What `isFirstVisit` needs of localStorage. */
export interface KeyList {
  readonly length: number;
  key(index: number): string | null;
}

const PREFIX = 'redline.';
const WELCOME_KEY = 'redline.welcome';

function browserStore(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
}

/**
 * A first visit has left nothing behind: no REDLINE key of any kind (a mode, a
 * best, a volume, lesson progress, or the welcome choice itself). Storage that
 * cannot be read counts as a first visit too: a newcomer must not miss the way
 * in, and a regular is one Enter away from the title.
 */
export function isFirstVisit(store: KeyList | null = browserStore()): boolean {
  if (!store) return true;
  try {
    for (let i = 0; i < store.length; i++) {
      if (store.key(i)?.startsWith(PREFIX)) return false;
    }
  } catch {
    // unreadable — treat as empty
  }
  return true;
}

/** The choice made on the welcome screen, or null when it was never answered. */
export function loadWelcome(): WelcomeChoice | null {
  try {
    const raw = browserStore()?.getItem(WELCOME_KEY);
    return raw === 'start' || raw === 'keys' ? raw : null;
  } catch {
    return null;
  }
}

export function saveWelcome(choice: WelcomeChoice): void {
  try {
    browserStore()?.setItem(WELCOME_KEY, choice);
  } catch {
    // ignore persistence failures
  }
}

// ── the first game over (#60) ───────────────────────────────────────────────
const FIRST_OVER_KEY = 'redline.welcome.gameover';

/**
 * Whether this player's next game over is their first after coming in through
 * START HERE — the one that points back to the lessons.
 */
export function firstGameOverPending(): boolean {
  try {
    const store = browserStore();
    return store !== null && loadWelcome() === 'start' && store.getItem(FIRST_OVER_KEY) === null;
  } catch {
    return false;
  }
}

export function markFirstGameOver(): void {
  try {
    browserStore()?.setItem(FIRST_OVER_KEY, '1');
  } catch {
    // ignore persistence failures
  }
}

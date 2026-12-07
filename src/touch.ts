/**
 * Touch-only devices (#61). REDLINE is played on a physical keyboard; a phone or
 * a tablet has none, and a shared link is often opened on one. Such a device gets
 * a plain page saying so instead of a game it cannot use.
 */

/** What `isTouchOnly` needs of `window.matchMedia`. */
export type MediaQuery = (query: string) => { matches: boolean };

/**
 * No fine pointer and nothing that can hover, on any input the device has: a
 * touch screen and nothing else. A laptop with a touch screen still has its
 * trackpad, so it is not touch-only. Without `matchMedia` the answer is no: the
 * game is shown.
 */
export function isTouchOnly(matchMedia: MediaQuery | undefined = browserMatchMedia()): boolean {
  if (!matchMedia) return false;
  try {
    return !matchMedia('(any-pointer: fine)').matches && !matchMedia('(any-hover: hover)').matches;
  } catch {
    return false;
  }
}

function browserMatchMedia(): MediaQuery | undefined {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? (q) => window.matchMedia(q)
    : undefined;
}

/**
 * Show the notice instead of the game until a key is pressed. A key press means
 * there is a keyboard after all (a tablet with one attached): the notice goes
 * away and `start` runs. Returns a function that removes the listener.
 */
export function gateOnKeyboard(notice: HTMLElement, game: HTMLElement, start: () => void, target: Window = window): () => void {
  notice.hidden = false;
  game.hidden = true;
  const onKey = (): void => {
    target.removeEventListener('keydown', onKey);
    notice.hidden = true;
    game.hidden = false;
    start();
  };
  target.addEventListener('keydown', onKey);
  return () => target.removeEventListener('keydown', onKey);
}

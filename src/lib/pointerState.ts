export type PublicSectionId =
  | 'hero'
  | 'about'
  | 'services'
  | 'work'
  | 'skills'
  | 'testimonials'
  | 'contact'
  | 'footer'
  | 'menu';

export type CursorSectionId = PublicSectionId | 'admin' | 'auth';

export interface LivePointerState {
  x: number;
  y: number;
  active: boolean;
  lastMovedAt: number;
}

/**
 * Shared mutable pointer state read inside requestAnimationFrame loops
 * without triggering React re-renders.
 */
export const liveUserPointer: LivePointerState = {
  x: -9999,
  y: -9999,
  active: false,
  lastMovedAt: 0,
};

export interface GlobalCursorContextState {
  section: CursorSectionId;
  transitioning: boolean;
}

let currentCursorContext: GlobalCursorContextState = {
  section: 'hero',
  transitioning: false,
};

const cursorContextListeners = new Set<(state: GlobalCursorContextState) => void>();

export function setGlobalCursorContext(
  section: CursorSectionId,
  transitioning = false
): void {
  if (
    currentCursorContext.section === section &&
    currentCursorContext.transitioning === transitioning
  ) {
    return;
  }
  currentCursorContext = { section, transitioning };
  cursorContextListeners.forEach((listener) => listener(currentCursorContext));
}

export function getGlobalCursorContext(): GlobalCursorContextState {
  return currentCursorContext;
}

export function subscribeGlobalCursorContext(
  listener: (state: GlobalCursorContextState) => void
): () => void {
  cursorContextListeners.add(listener);
  listener(currentCursorContext);
  return () => {
    cursorContextListeners.delete(listener);
  };
}

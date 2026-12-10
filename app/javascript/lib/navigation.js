// Remembers which page Turbo advanced from, so finished workflows can step
// back through history rather than stacking a fresh entry on top of themselves.
export function createNavigationTracker() {
  let current = null;
  let previous = null;
  let pendingAction = null;

  return {
    visited(action) {
      pendingAction = action;
    },
    loaded(href) {
      // Replace visits keep the entry before them; restorations and full page
      // loads leave us unsure what precedes the current entry.
      if (pendingAction === "advance") previous = current;
      else if (pendingAction !== "replace") previous = null;
      pendingAction = null;
      current = href;
    },
    // True when the history entry immediately before this one is `href`.
    cameFrom(href) {
      if (!previous) return false;
      const from = new URL(previous);
      const to = new URL(href, previous);
      return from.origin === to.origin && from.pathname === to.pathname;
    },
  };
}

const tracker = createNavigationTracker();

export function trackNavigation(target = document) {
  target.addEventListener("turbo:visit", (event) =>
    tracker.visited(event.detail.action),
  );
  target.addEventListener("turbo:load", () =>
    tracker.loaded(window.location.href),
  );
}

export const cameFrom = (href) => tracker.cameFrom(href);

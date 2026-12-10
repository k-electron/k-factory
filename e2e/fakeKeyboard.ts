/**
 * A stand-in for the visual viewport, which shrinks when a phone's on-screen keyboard opens.
 * Chromium has no on-screen keyboard, so the tests shrink it themselves with `__viewport`.
 */
export const FAKE_VIEWPORT = `(() => {
  const viewport = new EventTarget();
  // Until a test sets a size, the visible page is the whole page. Read late: at this point
  // the page's mobile viewport is not applied yet.
  const whole = { width: () => window.innerWidth, height: () => window.innerHeight, offsetTop: () => 0 };
  let size = {};
  for (const key of ["width", "height", "offsetTop"]) {
    Object.defineProperty(viewport, key, { get: () => size[key] ?? whole[key]() });
  }
  Object.defineProperty(window, "visualViewport", { get: () => viewport });
  window.__viewport = (next) => {
    size = { ...size, ...next };
    viewport.dispatchEvent(new Event("resize"));
  };
})()`;

/** How far a phone's on-screen keyboard shrinks the visible page. */
export const KEYBOARD = 300;

// expo-router swaps its imperative router for functions that throw ("unavailable before the
// first render has finished") whenever the navigation root isn't mounted: at launch, and for a
// moment when Android recreates the app. A tap in that window crashed the app. These stand-ins
// wait for the router to come back (up to a second) and then do what was asked; the checks
// (canGoBack, canDismiss) answer "no" meanwhile.

// eslint-disable-next-line @typescript-eslint/no-require-imports
const state = require('expo-router/build/global-state/router') as { router: Record<string, unknown>; unboundRouter: Record<string, unknown> };

const WAIT_MS = 50;
const TRIES = 20;

const later = (name: string) =>
  function retry(...args: unknown[]) {
    let tries = 0;
    const attempt = () => {
      const fn = state.router[name] as (...a: unknown[]) => unknown;
      // Still the stand-in: wait a frame or two more.
      if (fn === stand[name]) {
        if (++tries < TRIES) setTimeout(attempt, WAIT_MS);
        return;
      }
      fn(...args);
    };
    setTimeout(attempt, WAIT_MS);
  };

const stand: Record<string, unknown> = {};
for (const name of ['navigate', 'push', 'dismiss', 'dismissAll', 'dismissTo', 'replace', 'back', 'goBack', 'reload', 'prefetch', 'setParams', 'linkTo']) stand[name] = later(name);
stand.canGoBack = () => false;
stand.canDismiss = () => false;

if (state.unboundRouter) {
  const throwing = state.unboundRouter.push;
  Object.assign(state.unboundRouter, stand);
  // Before the first bind the exported router is still a copy of the throwing stand-ins.
  if (state.router.push === throwing) Object.assign(state.router, stand);
}

export {};

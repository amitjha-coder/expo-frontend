import { router } from "expo-router";

let lastNavTime = 0;
let lastNavTarget = "";

// Minimum interval (ms) between any two navigation pushes (prevents multi-finger simultaneous taps)
const GLOBAL_MIN_INTERVAL_MS = 400;

// Debounce interval (ms) when attempting to push the exact same route (prevents double/triple clicks)
const SAME_TARGET_DEBOUNCE_MS = 1000;

let isInstalled = false;

export function initGlobalNavigationProtection() {
  if (isInstalled || !router) return;
  isInstalled = true;

  // Protect router.push
  let _rawPush = router.push;
  Object.defineProperty(router, "push", {
    configurable: true,
    enumerable: true,
    get() {
      return function debouncedPush(href, options) {
        const now = Date.now();
        const targetStr = typeof href === "object" ? JSON.stringify(href) : String(href || "");

        // 1. Block duplicate push to the exact same destination within 1000ms
        if (targetStr && targetStr === lastNavTarget && now - lastNavTime < SAME_TARGET_DEBOUNCE_MS) {
          return;
        }

        // 2. Block rapid pushes to any destination within 400ms (multi-finger taps)
        if (now - lastNavTime < GLOBAL_MIN_INTERVAL_MS) {
          return;
        }

        lastNavTime = now;
        lastNavTarget = targetStr;

        if (typeof _rawPush === "function") {
          return _rawPush.call(router, href, options);
        }
      };
    },
    set(newPush) {
      _rawPush = newPush;
    },
  });

  // Protect router.navigate
  let _rawNavigate = router.navigate;
  Object.defineProperty(router, "navigate", {
    configurable: true,
    enumerable: true,
    get() {
      return function debouncedNavigate(href, options) {
        const now = Date.now();
        const targetStr = typeof href === "object" ? JSON.stringify(href) : String(href || "");

        if (targetStr && targetStr === lastNavTarget && now - lastNavTime < SAME_TARGET_DEBOUNCE_MS) {
          return;
        }

        if (now - lastNavTime < GLOBAL_MIN_INTERVAL_MS) {
          return;
        }

        lastNavTime = now;
        lastNavTarget = targetStr;

        if (typeof _rawNavigate === "function") {
          return _rawNavigate.call(router, href, options);
        }
      };
    },
    set(newNavigate) {
      _rawNavigate = newNavigate;
    },
  });
}

export function resetGlobalNavigationLock() {
  lastNavTime = 0;
  lastNavTarget = "";
}


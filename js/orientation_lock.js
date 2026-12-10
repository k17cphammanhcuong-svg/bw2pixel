(function (global) {
  "use strict";

  const MOBILE_PHONE_UA_RE = /iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry|Opera Mini|IEMobile/i;

  /**
   * Pure decision function: determines whether the viewport must display
   * the strict Landscape Lock Gate and pause gameplay simulation.
   */
  function shouldLockPortrait(input = {}) {
    const width = Number(input.width) || 0;
    const height = Number(input.height) || 0;
    if (width <= 0 || height <= 0) return false;
    if (width >= height) return false; // Already landscape or square

    const ua = typeof input.userAgent === "string" ? input.userAgent : "";
    const isPhoneUA = MOBILE_PHONE_UA_RE.test(ua);
    const isCoarsePointer = Boolean(input.isCoarsePointer);
    const isTouch = Boolean(input.isTouch);
    const shortSide = Math.min(width, height);
    const longSide = Math.max(width, height);

    // 1. Always lock phones (iPhone, Android phone, etc.) whenever in portrait
    if (isPhoneUA) return true;

    // 2. Touch / coarse-pointer mobile devices in phone-sized portrait
    if ((isCoarsePointer || isTouch) && shortSide <= 540) return true;

    // 3. Narrow phone-sized portrait viewports (e.g., iPhone emulation <= 500x960)
    if (shortSide <= 500 && longSide <= 960) return true;

    return false;
  }

  /**
   * Collects live browser metrics safely.
   */
  function readViewportMetrics(win) {
    const w = win || (typeof window !== "undefined" ? window : null);
    if (!w) {
      return { width: 1280, height: 720, isTouch: false, isCoarsePointer: false, userAgent: "" };
    }
    const vv = w.visualViewport;
    const width = Math.round((vv && vv.width) || w.innerWidth || document.documentElement.clientWidth || 0);
    const height = Math.round((vv && vv.height) || w.innerHeight || document.documentElement.clientHeight || 0);
    const nav = w.navigator || {};
    const isTouch = Boolean("ontouchstart" in w || (nav.maxTouchPoints && nav.maxTouchPoints > 0));
    let isCoarsePointer = false;
    try {
      isCoarsePointer = Boolean(w.matchMedia && w.matchMedia("(pointer: coarse)").matches);
    } catch (_err) {
      isCoarsePointer = false;
    }
    return {
      width,
      height,
      isTouch,
      isCoarsePointer,
      userAgent: typeof nav.userAgent === "string" ? nav.userAgent : "",
    };
  }

  /**
   * Best-effort Screen Orientation API lock (works on Android Chrome / fullscreen / PWA;
   * safely no-ops on iOS Safari where orientation.lock is unavailable or throws).
   */
  async function tryLockScreenLandscape() {
    if (typeof window === "undefined") return false;
    try {
      const orient = window.screen && window.screen.orientation;
      if (orient && typeof orient.lock === "function") {
        await orient.lock("landscape");
        return true;
      }
    } catch (_err) {
      // Expected on iOS Safari or non-fullscreen desktop browsers
    }
    return false;
  }

  const api = {
    MOBILE_PHONE_UA_RE,
    shouldLockPortrait,
    readViewportMetrics,
    tryLockScreenLandscape,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BW2OrientationLock = api;
  }
})(typeof window !== "undefined" ? window : globalThis);

// Remembers where the reader left off, so a refresh or a return visit resumes there.
import { useEffect, useLayoutEffect, useState } from "react";

const PREFIX = "elinity:resume:";
// Pages a returning reader can be sent back to
const PAGES = ["/dashboard", "/broadcast", "/preferences", "/how-trending-works"];
let enabled = true;

// The browser's own restore runs before data has loaded, so we handle it ourselves
if (typeof window !== "undefined" && "scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

export function readResume(key, fallback) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeResume(key, value) {
  if (!enabled) return;
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: the site still works, it just won't resume
  }
}

// Call on logout so the next person does not inherit this reader's place
export function clearResume() {
  enabled = false; // stays off until the page reloads
  try {
    Object.keys(window.localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // nothing to clear
  }
}

// Ties the saved place to one account: a different user starts fresh
export function claimResume(userId) {
  enabled = true;
  const owner = readResume("owner", null);
  if (owner && owner !== userId) {
    clearResume();
    enabled = true;
  }
  writeResume("owner", userId);
}

export function rememberPage(path) {
  if (PAGES.includes(path)) writeResume("route", path);
}

export function lastPage() {
  const path = readResume("route", "/dashboard");
  return PAGES.includes(path) ? path : "/dashboard";
}

// Same idea as useResumeScroll, for a panel that scrolls on its own (e.g. the article reader)
export function useResumeElementScroll(ref, key) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!key || !element) return undefined;
    const storageKey = `scroll:${key}`;
    element.scrollTop = readResume(storageKey, 0);
    const save = () => writeResume(storageKey, Math.round(element.scrollTop));
    element.addEventListener("scroll", save, { passive: true });
    return () => element.removeEventListener("scroll", save);
  }, [ref, key]);
}

// useState that survives a refresh
export function useResumeState(key, fallback) {
  const [value, setValue] = useState(() => readResume(key, fallback));
  useEffect(() => {
    writeResume(key, value);
  }, [key, value]);
  return [value, setValue];
}

// Saves the page scroll position under `key` and restores it once `ready` is true.
// Pass key = null to switch it off.
export function useResumeScroll(key, ready) {
  useLayoutEffect(() => {
    if (!key || !ready) return undefined;

    const storageKey = `scroll:${key}`;
    const target = readResume(storageKey, 0);
    const startedAt = Date.now();
    let restoring = true;
    let frame = 0;

    // Wait (up to 3 seconds) until the page is tall enough to scroll to the target
    const restore = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll >= target || Date.now() - startedAt > 3000) {
        window.scrollTo({ top: target, behavior: "instant" });
        restoring = false;
      } else {
        frame = window.requestAnimationFrame(restore);
      }
    };

    // If the reader starts scrolling first, leave them where they are
    const cancel = () => {
      restoring = false;
      window.cancelAnimationFrame(frame);
    };
    const save = () => {
      if (!restoring) writeResume(storageKey, Math.round(window.scrollY));
    };

    const userEvents = ["wheel", "touchstart", "keydown", "mousedown"];
    userEvents.forEach((name) => window.addEventListener(name, cancel, { passive: true }));
    window.addEventListener("scroll", save, { passive: true });
    frame = window.requestAnimationFrame(restore);

    return () => {
      window.cancelAnimationFrame(frame);
      userEvents.forEach((name) => window.removeEventListener(name, cancel));
      window.removeEventListener("scroll", save);
    };
  }, [key, ready]);
}

"use client";

type Listener = (hour: number | null) => void;

let override: number | null = null;
let current: number | null = null;
let timer: number | undefined;
let started = false;
const listeners = new Set<Listener>();

function readNow() {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

function emit() {
  const h = override ?? current;
  listeners.forEach((cb) => cb(h));
}

function init() {
  if (started || typeof window === "undefined") return;
  started = true;
  try {
    const q = new URLSearchParams(window.location.search).get("time");
    if (q !== null) {
      const v = parseFloat(q);
      if (!Number.isNaN(v)) override = ((v % 24) + 24) % 24;
    }
  } catch {
    // ignore bad query strings
  }
  current = readNow();
  timer = window.setInterval(() => {
    if (override === null) {
      current = readNow();
      emit();
    }
  }, 30_000);
  document.addEventListener("visibilitychange", onVisible);
}

function onVisible() {
  if (document.visibilityState === "visible" && override === null) {
    current = readNow();
    emit();
  }
}

function teardown() {
  if (!started) return;
  started = false;
  if (timer !== undefined) window.clearInterval(timer);
  timer = undefined;
  document.removeEventListener("visibilitychange", onVisible);
  current = null;
}

export function getLocalHour(): number | null {
  return override ?? current;
}

export function getTimeOverride(): number | null {
  return override;
}

export function setTimeOverride(v: number | null) {
  override = v;
  if (v === null) current = readNow();
  emit();
}

/** Subscribe to the local clock (and the debug override). Returns an unsubscribe fn. */
export function watchLocalTime(cb: Listener): () => void {
  init();
  listeners.add(cb);
  queueMicrotask(() => {
    if (listeners.has(cb)) cb(override ?? current);
  });
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) teardown();
  };
}

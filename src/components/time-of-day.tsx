"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type K = {
  t: number;
  bright: number;
  sat: number;
  sepia: number;
  hue: number;
  screen: [number, number, number, number];
  mul: [number, number, number, number];
  stars: number;
  moon: number;
};

const KEYS: K[] = [
  { t: 0, bright: 0.42, sat: 0.78, sepia: 0.05, hue: -10, screen: [80, 110, 180, 0], mul: [20, 34, 80, 0.62], stars: 1, moon: 1 },
  { t: 4.8, bright: 0.42, sat: 0.78, sepia: 0.05, hue: -10, screen: [80, 110, 180, 0], mul: [20, 34, 80, 0.62], stars: 1, moon: 1 },
  { t: 6.2, bright: 0.9, sat: 1.02, sepia: 0.08, hue: -4, screen: [255, 170, 120, 0.22], mul: [40, 50, 90, 0.16], stars: 0.3, moon: 0.32 },
  { t: 6.9, bright: 0.98, sat: 1.03, sepia: 0.05, hue: -2, screen: [255, 216, 164, 0.16], mul: [0, 0, 0, 0], stars: 0, moon: 0 },
  { t: 8.0, bright: 1.02, sat: 1.04, sepia: 0.03, hue: 0, screen: [255, 238, 196, 0.12], mul: [0, 0, 0, 0], stars: 0, moon: 0 },
  { t: 12.0, bright: 1.06, sat: 1.08, sepia: 0, hue: 0, screen: [255, 250, 232, 0.07], mul: [0, 0, 0, 0], stars: 0, moon: 0 },
  { t: 16.2, bright: 1.02, sat: 1.05, sepia: 0.06, hue: -3, screen: [255, 205, 130, 0.14], mul: [0, 0, 0, 0], stars: 0, moon: 0 },
  { t: 18.2, bright: 0.9, sat: 1.04, sepia: 0.14, hue: -8, screen: [255, 150, 100, 0.28], mul: [36, 34, 70, 0.18], stars: 0.5, moon: 0.55 },
  { t: 19.6, bright: 0.42, sat: 0.78, sepia: 0.05, hue: -10, screen: [80, 110, 180, 0], mul: [20, 34, 80, 0.62], stars: 1, moon: 1 },
  { t: 24, bright: 0.42, sat: 0.78, sepia: 0.05, hue: -10, screen: [80, 110, 180, 0], mul: [20, 34, 80, 0.62], stars: 1, moon: 1 },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rgba = (c: number[], a = 1) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${(c[3] * a).toFixed(3)})`;

function gradeAt(hour: number) {
  let a = KEYS[0];
  let b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (hour >= KEYS[i].t && hour <= KEYS[i + 1].t) {
      a = KEYS[i];
      b = KEYS[i + 1];
      break;
    }
  }
  const span = b.t - a.t || 1;
  const t = Math.max(0, Math.min(1, (hour - a.t) / span));
  const e = t * t * (3 - 2 * t);
  const n = (x: number, y: number) => lerp(x, y, e);
  const c = (x: number[], y: number[]) => [n(x[0], y[0]), n(x[1], y[1]), n(x[2], y[2]), n(x[3], y[3])];
  return {
    bright: n(a.bright, b.bright),
    sat: n(a.sat, b.sat),
    sepia: n(a.sepia, b.sepia),
    hue: n(a.hue, b.hue),
    screen: c(a.screen, b.screen),
    mul: c(a.mul, b.mul),
    stars: n(a.stars, b.stars),
    moon: n(a.moon, b.moon),
  };
}

const STARS = Array.from({ length: 64 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  top: (i * 17 + 3) % 56,
  size: ((i * 13) % 3) + 1,
  delay: ((i * 7) % 40) / 10,
}));

/** Local-time grade: morning warm, midday bright, dusk amber, night deep blue with moon + stars. */
export function TimeOfDay() {
  const [liveHour, setLiveHour] = useState<number | null>(null);
  const [override, setOverride] = useState<number | null>(null);
  const hour = override ?? liveHour;

  useEffect(() => {
    const read = () => {
      const d = new Date();
      setLiveHour(d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600);
    };
    const init = window.setTimeout(() => {
      read();
      // debug override via ?time=22.5 (works in production too)
      try {
        const q = new URLSearchParams(window.location.search).get("time");
        if (q !== null) {
          const v = parseFloat(q);
          if (!Number.isNaN(v)) setOverride(((v % 24) + 24) % 24);
        }
      } catch {
        // ignore
      }
    }, 0);
    const id = window.setInterval(read, 60_000);
    const onVis = () => {
      if (document.visibilityState === "visible") read();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearTimeout(init);
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (hour === null) return;
    const g = gradeAt(hour);
    const canvas = document.querySelector<HTMLElement>(".hero-2d-canvas");
    if (canvas) {
      canvas.style.filter = `brightness(${g.bright.toFixed(3)}) saturate(${g.sat.toFixed(3)}) sepia(${g.sepia.toFixed(3)}) hue-rotate(${g.hue.toFixed(1)}deg)`;
    }
  }, [hour]);

  if (hour === null) return null;
  const g = gradeAt(hour);
  const moonVis = Math.max(0, Math.min(1, g.moon));
  const starVis = Math.max(0, Math.min(1, g.stars));

  return (
    <div aria-hidden className="time-overlay pointer-events-none absolute inset-0 z-[3] overflow-hidden">
      <div
        className="time-tint absolute inset-0"
        style={{ background: rgba(g.screen), mixBlendMode: "screen" }}
      />
      <div
        className="time-tint absolute inset-0"
        style={{ background: rgba(g.mul), mixBlendMode: "multiply" }}
      />
      <div className="time-sky absolute inset-0" style={{ opacity: starVis }}>
        {STARS.map((s, i) => (
          <span
            key={i}
            className="time-star"
            style={{
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}s`,
            }}
          />
        ))}
      </div>
      <div
        className="time-moon absolute"
        style={{ opacity: moonVis, right: "14%", top: "9%" }}
      >
        <svg viewBox="0 0 100 100" className="h-full w-full">
          <defs>
            <mask id="moon-cut">
              <rect width="100" height="100" fill="white" />
              <circle cx="62" cy="42" r="30" fill="black" />
            </mask>
          </defs>
          <circle cx="46" cy="52" r="30" fill="#fff6d8" mask="url(#moon-cut)" />
        </svg>
      </div>
      {process.env.NODE_ENV !== "production" && typeof document !== "undefined"
        ? createPortal(
            <div className="time-debug pointer-events-auto fixed bottom-4 right-4 z-[100] flex items-center gap-3 border border-ink/20 bg-[#f4f1e8]/95 px-3 py-2 font-sans text-xs text-ink shadow-[0_12px_30px_-16px_rgba(8,20,15,0.6)] backdrop-blur">
              <span className="font-semibold uppercase tracking-[0.14em] text-ink/70">Time</span>
              <input
                type="range"
                min={0}
                max={23.75}
                step={0.25}
                value={hour ?? 12}
                aria-label="Debug local time"
                className="h-1 w-32 cursor-pointer accent-[#2c684c]"
                onChange={(e) => setOverride(parseFloat(e.target.value))}
              />
              <span className="w-10 tabular-nums">{fmt(hour ?? 12)}</span>
              {override !== null ? (
                <button
                  type="button"
                  onClick={() => setOverride(null)}
                  className="border border-ink/20 px-2 py-0.5 font-medium transition-colors hover:bg-ink hover:text-paper"
                >
                  Live
                </button>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function fmt(h: number) {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h % 1) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getTimeOverride, setTimeOverride, watchLocalTime } from "@/lib/local-time";
import { getHeroScene, subscribeHeroScene } from "@/lib/hero-scene";
import { heroTrackY } from "@/components/art/paint/hero";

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

const STARS = Array.from({ length: 128 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  top: (i * 17 + 3) % 56,
  size: ((i * 13) % 3) + 1,
  delay: ((i * 7) % 40) / 10,
}));

/** Local-time grade: morning warm, midday bright, dusk amber, night deep blue with moon + stars. */
function lightFactor(h: number) {
  if (h >= 18.2 && h < 19.4) return smooth(h, 18.2, 19.4);
  if (h >= 19.4 || h < 5.2) return 1;
  if (h >= 5.2 && h < 6.4) return 1 - smooth(h, 5.2, 6.4);
  return 0;
}

function smooth(x: number, a: number, b: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function TimeOfDay() {
  const [hour, setHour] = useState<number | null>(null);
  const [hasOverride, setHasOverride] = useState(false);
  const lightsRef = useRef<HTMLCanvasElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return watchLocalTime((h) => {
      setHour(h);
      setHasOverride(getTimeOverride() !== null);
    });
  }, []);

  useEffect(() => {
    if (hour === null) return;
    const g = gradeAt(hour);
    const canvas = document.querySelector<HTMLElement>(".hero-2d-canvas");
    if (canvas) {
      canvas.style.filter = `brightness(${g.bright.toFixed(3)}) saturate(${g.sat.toFixed(3)}) sepia(${g.sepia.toFixed(3)}) hue-rotate(${g.hue.toFixed(1)}deg)`;
    }
  }, [hour]);

  useEffect(() => {
    const cv = lightsRef.current;
    if (!cv || hour === null) return;
    const glow = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a: number) => {
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${col},${a.toFixed(3)})`);
      gr.addColorStop(0.35, `rgba(${col},${(a * 0.45).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = gr;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const draw = () => {
      const factor = lightFactor(hour);
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const scale = Math.max(w / 1600, h / 900);
      const portrait = w / h < 0.8;
      const ox = (w - 1600 * scale) * (portrait ? 0.82 : 0.9);
      const oy = (h - 900 * scale) * 0.5;
      ctx.setTransform(scale, 0, 0, scale, ox, oy);
      const { camX, trainX } = getHeroScene();
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      // ---- steam train: headlamp beam, glowing windows, tail lamp, ground spill ----
      const vTrain = trainX - camX;
      const ty = heroTrackY(trainX) - 1.6;
      const ang = Math.atan2(heroTrackY(trainX + 6) - heroTrackY(trainX - 6), 12);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const at = (lx: number, ly: number): [number, number] => [
        vTrain + lx * ca - ly * sa,
        ty + lx * sa + ly * ca,
      ];

      // soft warm spill on the track bed under the carriages and loco
      ctx.save();
      ctx.translate(vTrain, ty + 60);
      ctx.rotate(ang);
      ctx.scale(1, 0.26);
      glow(ctx, -70, 0, 250, "255, 198, 118", 0.2 * factor);
      glow(ctx, 140, 0, 180, "255, 205, 132", 0.18 * factor);
      ctx.restore();

      // warm carriage windows (sprite window centres relative to pivot 230,158)
      const windowLights: [number, number][] = [
        [-202, -53],
        [-158, -53],
        [-114, -53],
        [-64, -53],
        [-20, -53],
        [24, -53],
      ];
      for (const [lx, ly] of windowLights) {
        const [wx, wy] = at(lx, ly);
        ctx.save();
        ctx.translate(wx, wy);
        ctx.rotate(ang);
        ctx.scale(0.72, 1);
        glow(ctx, 0, 0, 27, "255, 203, 122", 0.28 * factor);
        glow(ctx, 0, 0, 12, "255, 239, 190", 0.42 * factor);
        ctx.restore();
      }

      // headlamp at the front of the locomotive (sprite 444,109) with a soft beam and pool ahead
      const [hx, hy] = at(444 - 230, 109 - 158);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(ang);
      const beam = ctx.createLinearGradient(18, 0, 130, 0);
      beam.addColorStop(0, `rgba(255, 238, 184, ${(0.3 * factor).toFixed(3)})`);
      beam.addColorStop(0.5, `rgba(255, 226, 158, ${(0.12 * factor).toFixed(3)})`);
      beam.addColorStop(1, "rgba(255, 226, 158, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.lineTo(126, -24);
      ctx.quadraticCurveTo(140, 0, 126, 24);
      ctx.lineTo(10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      glow(ctx, hx, hy, 24, "255, 208, 126", 0.45 * factor);
      glow(ctx, hx, hy, 8, "255, 246, 208", 0.85 * factor);
      const [px, py] = at(300, 24);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      ctx.scale(1, 0.26);
      glow(ctx, 0, 0, 140, "255, 216, 142", 0.24 * factor);
      ctx.restore();

      // red tail lamp on the last coach (sprite x0 - 1, 100)
      const [tx, tyTail] = at(7 - 230, 100 - 158);
      glow(ctx, tx, tyTail, 20, "255, 110, 78", 0.42 * factor);
      glow(ctx, tx, tyTail, 5, "255, 196, 164", 0.8 * factor);

      ctx.restore();
    };
    draw();
    // Anchor the star field to the sky world: it slides slowly as the camera rides east.
    const moveSky = () => {
      const el = skyRef.current;
      if (!el) return;
      const { camX } = getHeroScene();
      el.style.transform = `translate3d(${((-camX * 0.07 / 3200) * 100).toFixed(4)}%, 0, 0)`;
    };
    moveSky();
    const onScene = () => {
      draw();
      moveSky();
    };
    const unsub = subscribeHeroScene(onScene);
    const ro = new ResizeObserver(() => draw());
    ro.observe(cv);
    window.addEventListener("resize", draw);
    return () => {
      unsub();
      ro.disconnect();
      window.removeEventListener("resize", draw);
    };
  }, [hour]);

  if (hour === null) return null;
  const g = gradeAt(hour);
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
      <div ref={skyRef} className="time-sky" style={{ opacity: starVis }}>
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
      <canvas ref={lightsRef} className="time-lights absolute inset-0 h-full w-full" />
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
                onChange={(e) => setTimeOverride(parseFloat(e.target.value))}
              />
              <span className="w-10 tabular-nums">{fmt(hour ?? 12)}</span>
              {hasOverride ? (
                <button
                  type="button"
                  onClick={() => setTimeOverride(null)}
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

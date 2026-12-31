"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { HeroOverlay } from "@/components/art/hero-overlay";
import { dab, smooth } from "@/components/art/paint/engine";
import {
  HERO_H,
  HERO_W,
  STATION_DX,
  heroTrackAt,
  paintHeroClouds,
  paintHeroForegroundLayer,
  paintHeroGrade,
  paintHeroLand,
  paintHeroSky,
} from "@/components/art/paint/hero";
import {
  TRAIN_CHIMNEY,
  drawTrain,
  makeTrainSprite,
} from "@/components/art/paint/train";

/** Backing resolution per logical painting pixel. */
const PIXEL_SCALE = 1.2;
const CLOUD_H = 500;
/* Track band that holds the train and its steam (scene logical px). */
const MOTION_TOP = 350;
const MOTION_H = 440;
const PARK_P = (STATION_DX + 700 + 320) / 2320;

type Puff = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  r: number;
  seed: number;
  smoke: boolean;
};

function drawSteam(ctx: CanvasRenderingContext2D, puff: Puff, t: number) {
  const alpha = Math.pow(1 - t, 1.25) * smooth(0, 0.12, t);
  if (alpha <= 0.01) return;
  const r = puff.r * (0.55 + t * 1.9);
  const body = puff.smoke ? "#d9d5c9" : "#f8f4ea";
  const hi = puff.smoke ? "#ece8dc" : "#fffdf6";
  dab(ctx, puff.x, puff.y, r, body, alpha * 0.92, 1, puff.seed, 1.08);
  dab(ctx, puff.x - r * 0.22, puff.y - r * 0.18, r * 0.62, hi, alpha * 0.7, 1, puff.seed + 1.7, 1.12);
}

/** Soft contact shadow under the train so it sits on the rails. */
function drawShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleDeg: number,
  alpha: number,
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.scale(1, 0.075);
  const g = ctx.createRadialGradient(0, 0, 95, 0, 0, 215);
  g.addColorStop(0, "rgba(8, 20, 15, 0.52)");
  g.addColorStop(0.7, "rgba(8, 20, 15, 0.34)");
  g.addColorStop(1, "rgba(8, 20, 15, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 215, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParked(motion: CanvasRenderingContext2D, sprite: HTMLCanvasElement) {
  motion.clearRect(0, MOTION_TOP, HERO_W, MOTION_H);
  const pt = heroTrackAt(PARK_P);
  const a = (pt.angle * Math.PI) / 180;
  const bx = pt.x;
  const by = pt.y - 1.6;
  const cx = bx + TRAIN_CHIMNEY.x * Math.cos(a) - TRAIN_CHIMNEY.y * Math.sin(a);
  const cy = by + TRAIN_CHIMNEY.x * Math.sin(a) + TRAIN_CHIMNEY.y * Math.cos(a);
  drawShadow(motion, pt.x + 4, pt.y + 5.5, pt.angle, 0.95);
  // a few still wisps of steam
  const wisps: [number, number, number, number][] = [
    [4, -6, 10, 0.55],
    [-12, -26, 15, 0.42],
    [-30, -50, 20, 0.3],
    [-52, -76, 25, 0.18],
  ];
  for (const [dx, dy, r, alpha] of wisps) {
    dab(motion, cx + dx, cy + dy, r, "#f6f2e6", alpha, 1, dx * 0.1, 1.1);
  }
  drawTrain(motion, sprite, bx, by, pt.angle, 1);
}

/**
 * Layered canvas painting of the summer railway: sky, drifting cloud band,
 * landscape, grade, and a motion layer that carries the train and its steam.
 * GSAP runs the train pass and cloud drift; reduced-motion paints a still.
 */
export function HeroPaint() {
  const layerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLCanvasElement>(null);
  const cloudsRef = useRef<HTMLCanvasElement>(null);
  const landRef = useRef<HTMLCanvasElement>(null);
  const gradeRef = useRef<HTMLCanvasElement>(null);
  const fgRef = useRef<HTMLCanvasElement>(null);
  const motionRef = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const layer = layerRef.current;
    const stage = stageRef.current;
    const sky = skyRef.current;
    const clouds = cloudsRef.current;
    const land = landRef.current;
    const grade = gradeRef.current;
    const fg = fgRef.current;
    const motion = motionRef.current;
    if (!layer || !stage || !sky || !clouds || !land || !grade || !fg || !motion) return;
    let disposed = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const fit = () => {
      const rect = layer.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const s = Math.max(rect.width / HERO_W, rect.height / HERO_H);
      const w = HERO_W * s;
      const h = HERO_H * s;
      // Desktop: anchor right (tree + station side). Portrait: slide the window
      // left so the station, tree, train and meadow all stay in frame.
      const portrait = rect.width / rect.height < 0.8;
      const anchor = portrait ? 0.82 : 1;
      stage.style.width = `${w}px`;
      stage.style.height = `${h}px`;
      stage.style.left = `${(rect.width - w) * anchor}px`;
      stage.style.top = `${(rect.height - h) / 2}px`;
    };

    const ro = new ResizeObserver(fit);
    ro.observe(layer);
    fit();

    let stopMotion: (() => void) | undefined;
    let stopClouds: (() => void) | undefined;

    const paint = () => {
      if (disposed) return;
      try {
        const prep = (canvas: HTMLCanvasElement, height: number) => {
          canvas.width = Math.round(HERO_W * PIXEL_SCALE);
          canvas.height = Math.round(height * PIXEL_SCALE);
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("no 2d");
          ctx.setTransform(PIXEL_SCALE, 0, 0, PIXEL_SCALE, 0, 0);
          return ctx;
        };

        paintHeroSky(prep(sky, HERO_H));
        paintHeroClouds(prep(clouds, CLOUD_H));
        paintHeroLand(prep(land, HERO_H), { foreground: false });
        paintHeroForegroundLayer(prep(fg, HERO_H));
        paintHeroGrade(prep(grade, HERO_H));

        motion.width = Math.round(HERO_W * PIXEL_SCALE);
        motion.height = Math.round(MOTION_H * PIXEL_SCALE);
        const mctx = motion.getContext("2d");
        if (!mctx) throw new Error("no 2d");
        mctx.setTransform(PIXEL_SCALE, 0, 0, PIXEL_SCALE, 0, -MOTION_TOP * PIXEL_SCALE);

        const sprite = makeTrainSprite(2);
        if (reduced) {
          drawParked(mctx, sprite);
        } else if (mctx) {
          /* ---------- Train pass + steam ---------- */
          const puffs: Puff[] = [];
          const state = { p: 0 };
          let nextSpawnX = 0;
          let lastX = 0;
          let lastT = 0;
          let burstLeft = 0;
          let roll = 0;
          let prevX = 0;

          const render = (p: number, dt: number) => {
            mctx.clearRect(0, MOTION_TOP, HERO_W, MOTION_H);
            const pt = heroTrackAt(p);
            const bx = pt.x;
            const by = pt.y - 1.6;
            if (Math.abs(bx - lastX) > 400) {
              nextSpawnX = bx + 8;
              burstLeft = 0;
              prevX = bx;
              roll = 0;
            }
            roll += Math.max(0, bx - prevX);
            prevX = bx;
            lastX = bx;
            const fade = smooth(0.045, 0.1, p) * (1 - smooth(0.9, 0.955, p));

            if (fade > 0.02) {
              if (bx >= nextSpawnX) {
                const a = (pt.angle * Math.PI) / 180;
                const cx = bx + TRAIN_CHIMNEY.x * Math.cos(a) - TRAIN_CHIMNEY.y * Math.sin(a);
                const cy = by + TRAIN_CHIMNEY.x * Math.sin(a) + TRAIN_CHIMNEY.y * Math.cos(a);
                while (nextSpawnX <= bx) {
                  // chuff: 3–4 puffs close together, then a gap between beats
                  puffs.push({
                    x: cx + (Math.random() - 0.5) * 4,
                    y: cy + (Math.random() - 0.5) * 4,
                    vx: -12 - Math.random() * 14,
                    vy: -28 - Math.random() * 16,
                    age: 0,
                    life: 2.4 + Math.random() * 1.3,
                    r: 5.2 + Math.random() * 3 + (burstLeft === 0 ? 1.5 : 0),
                    seed: Math.random() * 6,
                    smoke: burstLeft === 0 && Math.random() < 0.5,
                  });
                  if (burstLeft >= 3) {
                    burstLeft = 0;
                    nextSpawnX += 56;
                  } else {
                    burstLeft += 1;
                    nextSpawnX += 13;
                  }
                }
              }
            }

            for (let i = puffs.length - 1; i >= 0; i--) {
              const f = puffs[i];
              f.age += dt;
              if (f.age >= f.life) {
                puffs.splice(i, 1);
                continue;
              }
              f.x += f.vx * dt;
              f.y += f.vy * dt;
              f.vy -= 5 * dt;
              drawSteam(mctx, f, f.age / f.life);
            }

            drawShadow(mctx, bx + 4, pt.y + 5.5, pt.angle, fade * 0.95);
            if (fade > 0.002) {
              const nowMs = performance.now();
              const bob = Math.sin(nowMs / 95) * 0.32 + Math.sin(nowMs / 53) * 0.16;
              drawTrain(mctx, sprite, bx, by + bob, pt.angle, fade, roll);
            }
          };

          const tween = gsap.to(state, {
            p: 1,
            duration: 27,
            ease: "none",
            repeat: -1,
            repeatDelay: 3.2,
            delay: 1.4,
            onUpdate: () => {
              const now = performance.now();
              const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
              lastT = now;
              render(state.p, dt);
            },
          });
          stopMotion = () => tween.kill();
        }

        if (!reduced) {
          const tw = gsap.fromTo(
            clouds,
            { x: -18 },
            { x: 18, duration: 46, ease: "sine.inOut", repeat: -1, yoyo: true },
          );
          stopClouds = () => tw.kill();
        }

        if (!disposed) setPainted(true);
      } catch {
        // Keep the SVG poster underneath if painting fails.
      }
    };

    const idle = window as Window & {
      requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    if (idle.requestIdleCallback) {
      idleId = idle.requestIdleCallback(paint, { timeout: 700 });
    } else {
      timeoutId = window.setTimeout(paint, 60);
    }

    return () => {
      disposed = true;
      ro.disconnect();
      stopMotion?.();
      stopClouds?.();
      if (idleId !== undefined) idle.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  return (
    <div
      ref={layerRef}
      aria-hidden
      className={`hero-layer hero-layer-mid pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-700 ease-out ${
        painted ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        ref={stageRef}
        className="absolute"
        style={{ width: HERO_W, height: HERO_H, left: 0, top: 0 }}
      >
        <div data-hero-parallax="sky" className="absolute inset-0">
          <canvas ref={skyRef} className="absolute inset-0 block h-full w-full" />
        </div>
        <div
          data-hero-parallax="clouds"
          className="absolute left-0 top-0 w-full"
          style={{ height: `${(CLOUD_H / HERO_H) * 100}%` }}
        >
          <canvas ref={cloudsRef} className="block h-full w-full" />
        </div>
        <div data-hero-parallax="land" className="absolute inset-0">
          <canvas ref={landRef} className="absolute inset-0 block h-full w-full" />
          <canvas
            ref={motionRef}
            className="absolute left-0 block w-full"
            style={{
              top: `${(MOTION_TOP / HERO_H) * 100}%`,
              height: `${(MOTION_H / HERO_H) * 100}%`,
            }}
          />
        </div>
        <div data-hero-parallax="fg" className="absolute inset-0">
          <canvas ref={fgRef} className="absolute inset-0 block h-full w-full" />
        </div>
        <canvas ref={gradeRef} className="absolute inset-0 block h-full w-full" />
        <HeroOverlay className="absolute inset-0 h-full w-full" />
      </div>
    </div>
  );
}

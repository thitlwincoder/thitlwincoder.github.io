"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { HeroOverlay } from "@/components/art/hero-overlay";
import { getLocalHour, watchLocalTime } from "@/lib/local-time";
import { setHeroScene } from "@/lib/hero-scene";
import { dab, smooth, type Ctx } from "@/components/art/paint/engine";
import {
  HERO_H,
  HERO_W,
  heroTrackY,
  paintHeroForegroundLayer,
  paintHeroGrade,
  paintHeroLand,
} from "@/components/art/paint/hero";
import { TRAIN_CHIMNEY, drawTrain, makeTrainSprite } from "@/components/art/paint/train";
import {
  drawAirliner,
  drawContrail,
  makeAirlinerSprite,
  type ContrailPoint,
} from "@/components/art/paint/airliner";
import {
  CLOUD_H,
  CLOUD_W,
  REGION_SPECS,
  SHARED_BACKDROP,
  VIEW_H,
  VIEW_W,
  regionWeights,
  type RegionId,
  type RegionSpec,
  type StripSpec,
} from "@/components/art/paint/regions";
import {
  FG_CHUNKS,
  FG_W,
  LAND_CHUNKS,
  WORLD_H,
  WORLD_W,
  paintRideForegroundBase,
  paintRideForegroundChunk,
  paintRideLandBase,
  paintRideLandChunk,
} from "@/components/art/paint/world";

const STATION_X = 1120;
const START_X = -520;
const ARRIVE_DUR = 3.6;
const CAM_MAX = WORLD_W - HERO_W;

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

type SkyPlane = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
  scale: number;
  life: number;
  seed: number;
  trail: ContrailPoint[];
  sampleAt: number;
};

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

function smooth01(a: number, b: number, x: number) {
  if (a === b) return x >= b ? 1 : 0;
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function drawSteam(ctx: Ctx, puff: Puff, t: number) {
  const alpha = Math.pow(1 - t, 1.25) * smooth(0, 0.12, t);
  if (alpha <= 0.01) return;
  const r = puff.r * (0.55 + t * 1.9);
  const body = puff.smoke ? "#d9d5c9" : "#f8f4ea";
  const hi = puff.smoke ? "#ece8dc" : "#fffdf6";
  dab(ctx, puff.x, puff.y, r, body, alpha * 0.92, 1, puff.seed, 1.08);
  dab(ctx, puff.x - r * 0.22, puff.y - r * 0.18, r * 0.62, hi, alpha * 0.7, 1, puff.seed + 1.7, 1.12);
}

function drawShadow(ctx: Ctx, x: number, y: number, angleDeg: number, alpha: number) {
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

/**
 * 2D painted railway ride: train arrives from the left on load, then scroll
 * drives it right along the track with horizontal multiplane parallax. Scroll
 * progress is latched to the furthest point reached — scrolling back up never
 * rewinds the train.
 */
export function HeroRide() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [painted, setPainted] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!wrap || !canvas || !overlay) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const S = window.innerWidth < 768 ? 0.65 : 0.8;

    let disposed = false;
    let ready = false;
    let arrival = reduced ? ARRIVE_DUR : 0;
    // scroll-driven ride progress (reversible): the world/camera and the train
    // move forward together on scroll down and back west/left on scroll up.
    let progress = 0;
    let scrollTarget = 0;
    let dirty = true;
    let last = performance.now();
    let roll = 0;
    let prevTrainX = START_X;
    let nextSpawnX = START_X + 40;
    let burst = 0;
    let camX = 0;
    let trainX = STATION_X;
    let blendCenter = HERO_W / 2;
    let hour = getLocalHour() ?? 12;
    let drift = 0;
    let lastDriftAt = 0;
    let visible = true;
    let plane: SkyPlane | null = null;
    let nextPlaneAt = 0;
    const puffs: Puff[] = [];
    const sprite = makeTrainSprite(2);
    const airlinerSprite = makeAirlinerSprite(3);
    const moonSprite = (() => {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const g = c.getContext("2d");
      if (g) {
        g.fillStyle = "#fffbe8";
        g.beginPath();
        g.arc(64, 64, 42, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = "destination-out";
        g.beginPath();
        g.arc(83, 51, 37, 0, Math.PI * 2);
        g.fill();
      }
      return c;
    })();

    const drawCelestial = (g: Ctx, h: number) => {
      const dayT = (h - 6) / 12;
      if (dayT >= -0.08 && dayT <= 1.08) {
        const tt = clamp(dayT, 0, 1);
        const visible = dayT >= 0 && dayT <= 1;
        const x = 1600 * (0.5 - 0.38 * tt);
        const y = visible ? 440 - Math.sin(Math.PI * tt) * 330 : 440;
        const elev = visible ? Math.sin(Math.PI * tt) : 0;
        const edge = dayT < 0 ? clamp(1 + dayT / 0.08, 0, 1) : dayT > 1 ? clamp(1 - (dayT - 1) / 0.08, 0, 1) : 1;
        const warmth = 1 - elev;
        const cr = 255;
        const cg = Math.round(250 - warmth * 55);
        const cb = Math.round(235 - warmth * 115);
        g.save();
        g.globalCompositeOperation = "screen";
        const gr = 320 + elev * 200;
        const glow = g.createRadialGradient(x, y, 0, x, y, gr);
        glow.addColorStop(0, `rgba(${cr},${cg},${cb},${((0.62 + elev * 0.32) * edge).toFixed(3)})`);
        glow.addColorStop(0.25, `rgba(${cr},${cg},${cb},${(0.34 * edge).toFixed(3)})`);
        glow.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
        g.fillStyle = glow;
        g.fillRect(x - gr, y - gr, gr * 2, gr * 2);
        if (visible && elev > 0.22) {
          for (let k = 0; k < 7; k++) {
            const ang = Math.PI * (0.16 + (0.68 * k) / 6);
            const half = 0.028 + (k % 2) * 0.018;
            const len = 430 + elev * 280;
            const sg = g.createLinearGradient(x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
            sg.addColorStop(0, `rgba(255,246,214,${(0.11 * elev).toFixed(3)})`);
            sg.addColorStop(1, "rgba(255,246,214,0)");
            g.fillStyle = sg;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + Math.cos(ang - half) * len, y + Math.sin(ang - half) * len);
            g.lineTo(x + Math.cos(ang + half) * len, y + Math.sin(ang + half) * len);
            g.closePath();
            g.fill();
          }
        }
        g.restore();
        if (visible) {
          const r = 42 + warmth * 16;
          const core = g.createRadialGradient(x, y, 0, x, y, r * 1.45);
          core.addColorStop(0, "rgba(255,255,247,1)");
          core.addColorStop(0.55, `rgba(${cr},${cg},${cb},0.95)`);
          core.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
          g.fillStyle = core;
          g.beginPath();
          g.arc(x, y, r * 1.45, 0, Math.PI * 2);
          g.fill();
        }
      } else {
        const mH = (h - 18.4 + 24) % 24;
        const visible = h >= 18.4 || h <= 5.6;
        if (visible && mH <= 11.2) {
          const t = clamp(mH / 11.2, 0, 1);
          const x = 1600 * (0.52 - 0.4 * t);
          const y = 520 - Math.sin(Math.PI * t) * 330;
          g.save();
          g.globalCompositeOperation = "screen";
          const halo = g.createRadialGradient(x, y, 10, x, y, 280);
          halo.addColorStop(0, "rgba(232,240,255,0.55)");
          halo.addColorStop(0.45, "rgba(196,216,255,0.22)");
          halo.addColorStop(1, "rgba(190,212,255,0)");
          g.fillStyle = halo;
          g.fillRect(x - 280, y - 280, 560, 560);
          g.restore();
          const size = 132;
          g.drawImage(moonSprite, x - size / 2, y - size / 2, size, size);
        }
      }
    };

    type Layer = { c: HTMLCanvasElement; g: CanvasRenderingContext2D | null };
    const mkLayer = (w: number, h: number): Layer => {
      const c = document.createElement("canvas");
      c.width = Math.round(w * S);
      c.height = Math.round(h * S);
      const g = c.getContext("2d");
      if (g) g.setTransform(S, 0, 0, S, 0, 0);
      return { c, g };
    };
    type RegionRuntime = {
      spec: RegionSpec;
      strips: (StripSpec & { layer: Layer })[];
      ready: boolean;
      presence: number;
    };
    const regions: RegionRuntime[] = REGION_SPECS.map((spec) => ({
      spec,
      strips: spec.strips.map((s) => ({ ...s, layer: mkLayer(s.w, s.h) })),
      ready: false,
      presence: 0,
    }));
    const sharedSky = mkLayer(VIEW_W, VIEW_H);
    const sharedClouds = SHARED_BACKDROP.clouds.map((c) => ({ ...c, layer: mkLayer(CLOUD_W, CLOUD_H) }));
    const landL = mkLayer(WORLD_W, WORLD_H);
    const fgL = mkLayer(FG_W, WORLD_H);
    const gradeL = mkLayer(HERO_W, HERO_H);

    const fitCanvas = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      dirty = true;
    };

    const readScroll = () => {
      const track = wrap.closest<HTMLElement>(".hero-track") ?? document.querySelector<HTMLElement>(".hero-track");
      if (!track) return 0;
      const top = track.getBoundingClientRect().top + window.scrollY;
      const total = Math.max(1, track.offsetHeight - window.innerHeight);
      return clamp((window.scrollY - top) / total, 0, 1);
    };

    const updateCopy = () => {
      const copy = document.querySelector<HTMLElement>("[data-hero-copy]");
      if (!copy) return;
      const a = 1 - smooth01(0, 0.085, progress);
      copy.style.opacity = String(a);
      copy.style.transform = `translate3d(0, ${(-16 * smooth01(0, 0.085, progress)).toFixed(1)}px, 0)`;
      copy.style.pointerEvents = a > 0.5 ? "auto" : "none";
    };

    const arrivalX = () => {
      const t = clamp(arrival / ARRIVE_DUR, 0, 1);
      const e = 1 - Math.pow(1 - t, 2.6);
      return START_X + (STATION_X - START_X) * e;
    };

    // While riding, ease the train from the station to the horizontal centre of the view.
    const rideTrainX = (prog: number, cam: number) => {
      const mix = smooth01(0, 0.035, prog);
      return cam + STATION_X + (HERO_W / 2 - STATION_X) * mix;
    };

    const drawRegion = (layer: { c: HTMLCanvasElement }, logicalX: number) => {
      const sx = clamp(logicalX, 0, Math.max(0, (layer.c.width / S) - HERO_W));
      ctx.drawImage(layer.c, sx * S, 0, HERO_W * S, HERO_H * S, 0, 0, HERO_W, HERO_H);
    };

    /** Transparent strip narrower than the frame: clamps to its last full view. */
    const drawStrip = (layer: { c: HTMLCanvasElement }, w: number, h: number, y: number, logicalX: number) => {
      const sx = clamp(logicalX, 0, Math.max(0, w - HERO_W));
      ctx.drawImage(layer.c, sx * S, 0, HERO_W * S, h * S, 0, y, HERO_W, h);
    };

    /** Horizontally tiling cloud strip (cirrus, far bank, cumulus). */
    const drawWrapped = (layer: { c: HTMLCanvasElement }, logicalX: number, y = 0, h = CLOUD_H) => {
      const off = ((logicalX % CLOUD_W) + CLOUD_W) % CLOUD_W;
      let srcX = off;
      let destX = 0;
      let remaining = HERO_W;
      while (remaining > 0.5) {
        const seg = Math.min(CLOUD_W - srcX, remaining);
        ctx.drawImage(layer.c, srcX * S, 0, seg * S, h * S, destX, y, seg, h);
        destX += seg;
        remaining -= seg;
        srcX = 0;
      }
    };

    const render = () => {
      if (!landL.g || !fgL.g || !gradeL.g) return;
      const cw = canvas.width;
      const ch = canvas.height;
      if (!cw || !ch) return;
      const scale = Math.max(cw / HERO_W, ch / HERO_H);
      const portrait = cw / ch < 0.8;
      const ox = (cw - HERO_W * scale) * (portrait ? 0.82 : 0.9);
      const oy = (ch - HERO_H * scale) * 0.5;

      setHeroScene(camX, trainX);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      ctx.fillStyle = "#cfe0ea";
      ctx.fillRect(0, 0, cw, ch);
      ctx.setTransform(scale, 0, 0, scale, ox, oy);

      // creatures overlay lives in the 1600×900 world space and pans with the camera
      const rect = wrap.getBoundingClientRect();
      const dprScale = canvas.width / Math.max(1, rect.width || 1);
      const cssScale = scale / dprScale;
      overlay.style.transform = `translate(${(ox / dprScale).toFixed(2)}px, ${(oy / dprScale).toFixed(2)}px) scale(${cssScale.toFixed(4)}) translate(${(-camX).toFixed(2)}px, 0)`;

      if (reduced) blendCenter = camX + HERO_W / 2;
      const wStrip = regionWeights(blendCenter, -60);
      // Missing weight from a region that is still painting fades into the previous present region.
      const apportion = (w: Record<RegionId, number>) => {
        const eff = regions.map((r) => w[r.spec.id] * r.presence);
        for (let i = regions.length - 1; i >= 1; i--) {
          const miss = w[regions[i].spec.id] * (1 - regions[i].presence);
          if (miss <= 0.0001) continue;
          let j = i - 1;
          while (j > 0 && regions[j].presence <= 0.001) j--;
          eff[j] += miss;
        }
        return eff;
      };
      const effStrip = apportion(wStrip);
      const drawOrdered = (eff: number[], draw: (i: number, alpha: number) => void) => {
        let cum = 0;
        for (let i = 0; i < regions.length; i++) {
          const e = eff[i];
          if (e <= 0.001) continue;
          cum += e;
          draw(i, Math.min(1, e / cum));
        }
      };

      // One shared sky and cloud set for the whole ride; only the land strips crossfade.
      ctx.globalAlpha = 1;
      ctx.drawImage(sharedSky.c, 0, 0, VIEW_W, VIEW_H);
      drawCelestial(ctx, hour);

      const center = Math.max(0, camX + HERO_W / 2);
      for (const c of sharedClouds) drawWrapped(c.layer, center * c.f + drift * c.drift);

      if (plane) {
        const bob = Math.sin(plane.life * 1.15 + plane.seed) * 2.4;
        const py = plane.y + bob;
        const tilt = Math.atan2(plane.vy, Math.abs(plane.vx));
        const rot = plane.dir > 0 ? tilt : -tilt;
        drawContrail(ctx, plane.trail, plane.x, py, plane.vx, plane.vy, plane.scale);
        const night = hour >= 18.6 || hour <= 5.8;
        const blink = Math.sin(plane.life * 5.6 + plane.seed) > 0.35;
        drawAirliner(ctx, airlinerSprite, plane.x, py, plane.dir, plane.scale, rot, night, blink);
      }
      drawOrdered(effStrip, (i, alpha) => {
        const r = regions[i];
        const local = Math.max(0, center - r.spec.ps);
        ctx.globalAlpha = alpha;
        for (const s of r.strips) drawStrip(s.layer, s.w, s.h, s.y, local * s.f + drift * (s.drift ?? 0));
        ctx.globalAlpha = 1;
      });
      drawRegion(landL, camX);

      // train + contact shadow + steam (drawn on the land plane)
      const viewTrainX = trainX - camX;
      const ty = heroTrackY(trainX);
      const dy = heroTrackY(trainX + 6) - heroTrackY(trainX - 6);
      const angle = (Math.atan2(dy, 12) * 180) / Math.PI;
      for (const f of puffs) {
        drawSteam(ctx, { ...f, x: f.x - camX }, f.age / f.life);
      }
      drawShadow(ctx, viewTrainX + 4, ty + 5.5, angle, 0.95);
      drawTrain(ctx, sprite, viewTrainX, ty - 1.6, angle, 1, roll);

      drawRegion(fgL, clamp(camX * 1.22, 0, FG_W - HERO_W));
      ctx.drawImage(gradeL.c, 0, 0, HERO_W, HERO_H);
      updateCopy();
    };

    /* ---------- idle paint jobs ---------- */
    const regionJobs = (r: RegionRuntime): (() => void)[] => [
      ...r.strips.map((s) => () => {
        if (s.layer.g) s.paint(s.layer.g);
      }),
      () => {
        r.ready = true;
        r.presence = 0;
        dirty = true;
      },
    ];
    const coreJobs: (() => void)[] = [
      () => {
        if (gradeL.g) paintHeroGrade(gradeL.g, { sun: false });
        if (sharedSky.g) SHARED_BACKDROP.paintSky(sharedSky.g);
      },
      ...sharedClouds.map((c) => () => {
        if (c.layer.g) c.paint(c.layer.g);
      }),
      ...regionJobs(regions[0]),
      () => {
        if (landL.g) paintRideLandBase(landL.g, true);
      },
      ...LAND_CHUNKS.map((_, i) => () => {
        if (landL.g) paintRideLandChunk(landL.g, i);
      }),
      () => {
        if (!landL.g) return;
        const z = document.createElement("canvas");
        z.width = HERO_W;
        z.height = HERO_H;
        const zg = z.getContext("2d");
        if (zg) {
          paintHeroLand(zg, { foreground: false });
          // feather the right edge so zone0 blends into the extended world
          zg.globalCompositeOperation = "destination-in";
          const mask = zg.createLinearGradient(1340, 0, HERO_W, 0);
          mask.addColorStop(0, "rgba(0,0,0,1)");
          mask.addColorStop(0.55, "rgba(0,0,0,0.82)");
          mask.addColorStop(1, "rgba(0,0,0,0)");
          zg.fillStyle = mask;
          zg.fillRect(0, 0, HERO_W, HERO_H);
          zg.globalCompositeOperation = "source-over";
          landL.g.drawImage(z, 0, 0, HERO_W, HERO_H);
        }
      },
      () => {
        if (fgL.g) paintRideForegroundBase(fgL.g);
      },
      ...FG_CHUNKS.map((_, i) => () => {
        if (fgL.g) paintRideForegroundChunk(fgL.g, i);
      }),
      () => {
        if (!fgL.g) return;
        const z = document.createElement("canvas");
        z.width = HERO_W;
        z.height = HERO_H;
        const zg = z.getContext("2d");
        if (zg) {
          paintHeroForegroundLayer(zg);
          zg.globalCompositeOperation = "destination-in";
          const mask = zg.createLinearGradient(1250, 0, HERO_W, 0);
          mask.addColorStop(0, "rgba(0,0,0,1)");
          mask.addColorStop(0.5, "rgba(0,0,0,0.8)");
          mask.addColorStop(1, "rgba(0,0,0,0)");
          zg.fillStyle = mask;
          zg.fillRect(0, 0, HERO_W, HERO_H);
          zg.globalCompositeOperation = "source-over";
          fgL.g.drawImage(z, 0, 0, HERO_W, HERO_H);
        }
      },
    ];
    const jobs: (() => void)[] = [...coreJobs, ...regions.slice(1).flatMap(regionJobs)];
    const revealAt = coreJobs.length;
    const idle = window as Window & {
      requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let taskIndex = 0;
    let idleId: number | undefined;
    let timeoutId: number | undefined;

    const finishSetup = () => {
      if (disposed) return;
      fitCanvas();
      scrollTarget = reduced ? 0 : readScroll();
      progress = scrollTarget;
      if (progress > 0.0001) arrival = ARRIVE_DUR;
      prevTrainX = arrival >= ARRIVE_DUR ? rideTrainX(progress, progress * CAM_MAX) : START_X;
      trainX = prevTrainX;
      camX = progress * CAM_MAX;
      blendCenter = camX + HERO_W / 2;
      nextPlaneAt = performance.now() + 8000 + Math.random() * 6000;
      for (const r of regions) if (r.ready) r.presence = 1;
      ready = true;
      setPainted(true);
      dirty = true;
      render();
      if (!reduced) {
        last = performance.now();
        gsap.ticker.add(tick);
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onResize);
      }
    };

    const onScroll = () => {
      if (!ready) return;
      const prog = readScroll();
      if (Math.abs(prog - scrollTarget) > 0.00001) {
        scrollTarget = prog;
        if (prog > 0 && arrival < ARRIVE_DUR) {
          arrival = ARRIVE_DUR;
          nextSpawnX = STATION_X + 30;
        }
        dirty = true;
      }
    };
    const onResize = () => {
      fitCanvas();
      if (ready) {
        dirty = true;
        render();
      }
    };

    const ro = new ResizeObserver(() => {
      fitCanvas();
    });
    ro.observe(wrap);

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 },
    );
    io.observe(wrap);

    const spawnPuff = (tx: number) => {
      const ty = heroTrackY(tx) - 1.6;
      const a = (Math.atan2(heroTrackY(tx + 6) - heroTrackY(tx - 6), 12) * Math.PI) / 180;
      const cx = tx + TRAIN_CHIMNEY.x * Math.cos(a) - TRAIN_CHIMNEY.y * Math.sin(a);
      const cy = ty + TRAIN_CHIMNEY.x * Math.sin(a) + TRAIN_CHIMNEY.y * Math.cos(a);
      puffs.push({
        x: cx + (Math.random() - 0.5) * 4,
        y: cy + (Math.random() - 0.5) * 4,
        vx: -12 - Math.random() * 14,
        vy: -28 - Math.random() * 16,
        age: 0,
        life: 2.4 + Math.random() * 1.3,
        r: 5.2 + Math.random() * 3 + (burst === 0 ? 1.5 : 0),
        seed: Math.random() * 6,
        smoke: burst === 0 && Math.random() < 0.5,
      });
      if (burst >= 3) {
        burst = 0;
        nextSpawnX += 56;
      } else {
        burst += 1;
        nextSpawnX += 13;
      }
    };

    const tick = () => {
      if (disposed || !ready) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      let changed = false;
      let moving = false;
      if (!reduced && visible) {
        drift += dt;
        if (now - lastDriftAt > 66) {
          lastDriftAt = now;
          changed = true;
        }
        if (!plane && now >= nextPlaneAt) {
          const dir = Math.random() < 0.7 ? 1 : -1;
          const dur = 16 + Math.random() * 6;
          const speed = (HERO_W + 280) / dur;
          plane = {
            x: dir > 0 ? -120 : HERO_W + 120,
            y: 105 + Math.random() * 145,
            vx: dir * speed,
            vy: (Math.random() - 0.5) * 10,
            dir,
            scale: 0.6 + Math.random() * 0.25,
            life: 0,
            seed: Math.random() * 10,
            trail: [],
            sampleAt: 0,
          };
          changed = true;
        }
        if (plane) {
          plane.life += dt;
          plane.x += plane.vx * dt;
          plane.y = clamp(plane.y + plane.vy * dt, 78, 300);
          plane.sampleAt += dt;
          if (plane.sampleAt >= 0.07) {
            plane.sampleAt = 0;
            plane.trail.push({ x: plane.x, y: plane.y, age: 0 });
          }
          for (const pt of plane.trail) pt.age += dt;
          while (plane.trail.length && plane.trail[0].age > 3.2) plane.trail.shift();
          changed = true;
          if ((plane.dir > 0 && plane.x > HERO_W + 160) || (plane.dir < 0 && plane.x < -160)) {
            plane = null;
            nextPlaneAt = now + 28000 + Math.random() * 27000;
          }
        }
      }

      if (arrival < ARRIVE_DUR) {
        arrival = Math.min(ARRIVE_DUR, arrival + dt);
        changed = true;
        moving = true;
      }
      if (Math.abs(progress - scrollTarget) > 0.00004) {
        progress += (scrollTarget - progress) * (1 - Math.exp(-dt * 8));
        moving = true;
        changed = true;
      } else if (progress !== scrollTarget) {
        progress = scrollTarget;
        moving = true;
        changed = true;
      }
      camX = progress * CAM_MAX;
      trainX = arrival < ARRIVE_DUR ? arrivalX() : rideTrainX(progress, camX);

      const centerNow = camX + HERO_W / 2;
      if (Math.abs(centerNow - blendCenter) > 0.05) {
        blendCenter += (centerNow - blendCenter) * (1 - Math.exp(-dt * 2.6));
        if (Math.abs(centerNow - blendCenter) < 0.05) blendCenter = centerNow;
        changed = true;
      } else if (blendCenter !== centerNow) {
        blendCenter = centerNow;
        changed = true;
      }
      for (const r of regions) {
        if (r.ready && r.presence < 1) {
          r.presence = Math.min(1, r.presence + dt / 1.2);
          changed = true;
        }
      }

      const dx = trainX - prevTrainX;
      if (Math.abs(dx) > 0.05 && Math.abs(dx) < 120) roll += dx;
      if (dx >= 120) {
        // snapped forward (e.g. scroll during the intro): restart the steam beat here
        nextSpawnX = trainX + 8;
        burst = 0;
      }
      prevTrainX = trainX;
      if ((moving || arrival < ARRIVE_DUR) && dx > 0.02 && dx < 120 && trainX >= nextSpawnX) {
        while (nextSpawnX <= trainX) spawnPuff(trainX);
      }
      if (puffs.length) {
        changed = true;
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
        }
      }
      if (changed || dirty) {
        render();
        dirty = false;
      }
    };

    const stopTime = watchLocalTime((h) => {
      if (h === null) return;
      hour = h;
      dirty = true;
      if (ready && reduced) render();
    });

    if (reduced) {
      while (taskIndex < jobs.length) jobs[taskIndex++]();
      finishSetup();
    } else {
      const run = () => {
        if (disposed) return;
        if (taskIndex >= jobs.length) {
          if (!ready) finishSetup();
          return;
        }
        jobs[taskIndex++]();
        if (!ready && taskIndex >= revealAt) finishSetup();
        if (taskIndex < jobs.length) {
          if (idle.requestIdleCallback) idleId = idle.requestIdleCallback(run, { timeout: 400 });
          else timeoutId = window.setTimeout(run, 40);
        }
      };
      if (idle.requestIdleCallback) idleId = idle.requestIdleCallback(run, { timeout: 400 });
      else timeoutId = window.setTimeout(run, 40);
    }

    return () => {
      disposed = true;
      stopTime();
      ro.disconnect();
      io.disconnect();
      gsap.ticker.remove(tick);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (idleId !== undefined) idle.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden
      className={`hero-2d absolute inset-0 overflow-hidden transition-opacity duration-700 ease-out ${
        painted ? "opacity-100" : "opacity-0"
      }`}
    >
      <canvas ref={canvasRef} className="hero-2d-canvas" />
      <div ref={overlayRef} className="hero-world-overlay">
        <HeroOverlay className="absolute inset-0 h-full w-full" />
      </div>
    </div>
  );
}


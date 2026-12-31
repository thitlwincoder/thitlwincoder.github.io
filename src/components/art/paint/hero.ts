import {
  blade,
  curve,
  dab,
  mulberry,
  pick,
  range,
  smooth,
  type Ctx,
  type Rng,
} from "./engine";
import { paintForegroundBase, paintForegroundChunk } from "./foreground";

export const HERO_W = 1600;
export const HERO_H = 900;

type Pt = [number, number];

const SUN = { x: 300, y: 214 };

/* ------------------------------------------------------------------ */
/*  Track geometry (shared with the train animator)                    */
/* ------------------------------------------------------------------ */

const TRACK_CTRL: Pt[] = [
  [-160, 760],
  [80, 736],
  [360, 714],
  [640, 694],
  [900, 678],
  [1160, 664],
  [1420, 650],
  [1760, 636],
];

function trackPointAtX(x: number): { y: number; slope: number } {
  const n = TRACK_CTRL.length;
  let i = 0;
  if (x <= TRACK_CTRL[0][0]) i = 0;
  else if (x >= TRACK_CTRL[n - 1][0]) i = n - 2;
  else {
    for (let k = 0; k < n - 1; k++) {
      if (x >= TRACK_CTRL[k][0] && x <= TRACK_CTRL[k + 1][0]) {
        i = k;
        break;
      }
    }
  }
  const p0 = TRACK_CTRL[Math.max(0, i - 1)];
  const p1 = TRACK_CTRL[i];
  const p2 = TRACK_CTRL[i + 1];
  const p3 = TRACK_CTRL[Math.min(n - 1, i + 2)];
  const t = Math.max(0, Math.min(1, (x - p1[0]) / (p2[0] - p1[0])));
  const t2 = t * t;
  const t3 = t2 * t;
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  const slope = (p2[1] - p1[1]) / (p2[0] - p1[0]);
  return { y, slope };
}

/** Height of the railway centreline at a given scene x. */
export function heroTrackY(x: number): number {
  return trackPointAtX(x).y;
}

/** Point along the track for progress p (0 = off-screen left, 1 = off-screen right). */
export function heroTrackAt(p: number): { x: number; y: number; angle: number } {
  const x = -320 + p * 2320;
  const y = heroTrackY(x);
  const dy = heroTrackY(x + 6) - heroTrackY(x - 6);
  return { x, y, angle: (Math.atan2(dy, 12) * 180) / Math.PI };
}

function crestY(pts: Pt[], x: number) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const t = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
      return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
    }
  }
  return pts[pts.length - 1][1];
}

function smoothPath(ctx: Ctx, pts: Pt[]) {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
}

/* ------------------------------------------------------------------ */
/*  Layer 1 — Sky and sun (static canvas)                              */
/* ------------------------------------------------------------------ */

export function paintHeroSky(ctx: Ctx, opts?: { sun?: boolean }) {
  const g = ctx.createLinearGradient(0, 0, 0, HERO_H);
  g.addColorStop(0, "#1a5fb4");
  g.addColorStop(0.16, "#2f7fcb");
  g.addColorStop(0.36, "#57a3dc");
  g.addColorStop(0.54, "#8cc4e5");
  g.addColorStop(0.68, "#c6e1e8");
  g.addColorStop(0.8, "#eaf0dc");
  g.addColorStop(0.92, "#f6efd7");
  g.addColorStop(1, "#f8e6c2");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, HERO_W, HERO_H);

  const rng = mulberry(20260731);
  const blues = ["#1c63b7", "#2f7fcb", "#4b97d6", "#6fb0e0", "#93c6e6", "#c1dfea", "#e5eee0", "#f4ecd4"];
  for (let i = 0; i < 150; i++) {
    const y = range(rng, 0, 640);
    const band = Math.min(blues.length - 2, Math.floor((y / 640) * (blues.length - 1)));
    dab(
      ctx,
      range(rng, -80, HERO_W + 80),
      y,
      range(rng, 50, 150),
      pick(rng, [blues[band], blues[band + 1]]),
      range(rng, 0.04, 0.1),
      0,
      0,
      range(rng, 2.6, 5.2),
    );
  }
  const haze = ctx.createLinearGradient(0, 380, 0, 660);
  haze.addColorStop(0, "rgba(240,244,224,0)");
  haze.addColorStop(0.6, "rgba(240,244,224,0.28)");
  haze.addColorStop(1, "rgba(248,238,208,0.5)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 380, HERO_W, 300);

  if (opts?.sun !== false) {
    const glow = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, 470);
    glow.addColorStop(0, "rgba(255,251,231,0.98)");
    glow.addColorStop(0.1, "rgba(255,245,213,0.9)");
    glow.addColorStop(0.3, "rgba(255,235,184,0.42)");
    glow.addColorStop(0.62, "rgba(255,228,170,0.13)");
    glow.addColorStop(1, "rgba(255,228,170,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 900, 760);

    const core = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, 56);
    core.addColorStop(0, "rgba(255,255,248,1)");
    core.addColorStop(0.62, "rgba(255,248,224,0.95)");
    core.addColorStop(1, "rgba(255,246,214,0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(SUN.x, SUN.y, 56, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/*  Layer 2 — Cumulus clouds (transparent, drifts with GSAP)           */
/* ------------------------------------------------------------------ */

export function paintCloud(ctx: Ctx, cx: number, cy: number, s: number, seed: number) {
  const rng = mulberry(seed);
  type Puff = { x: number; y: number; r: number };
  const puffs: Puff[] = [];

  const add = (x: number, y: number, r: number) => puffs.push({ x: cx + x * s, y: cy + y * s, r: r * s });
  add(-142, 26, 58);
  add(-86, 2, 72);
  add(-16, -18, 86);
  add(56, 2, 78);
  add(126, 20, 62);
  add(170, 34, 44);
  add(-52, -66, 68);
  add(22, -84, 78);
  add(90, -56, 64);
  add(-14, -132, 56);
  add(34, -156, 46);
  add(-46, -152, 40);
  add(82, -114, 42);

  for (let i = 0; i < 7; i++) {
    dab(ctx, cx + range(rng, -132, 142) * s, cy + range(rng, 72, 94) * s, range(rng, 54, 86) * s, "#8cafd0", 0.13, 1, rng() * 6, 1.9);
  }

  for (const p of puffs) {
    dab(ctx, p.x + 9 * s, p.y + 18 * s, p.r * 0.98, pick(rng, ["#9db6d7", "#abc2de", "#b7c9e3"]), 0.9, 1, rng() * 6, range(rng, 1.0, 1.2));
  }

  const sorted = [...puffs].sort((a, b) => b.y - a.y);
  for (const p of sorted) {
    dab(ctx, p.x, p.y, p.r * 0.97, "#f3efe3", 0.98, 1, rng() * 6, range(rng, 1.02, 1.2));
    for (let k = 0; k < 3; k++) {
      dab(
        ctx,
        p.x + range(rng, -0.3, 0.3) * p.r,
        p.y + range(rng, -0.34, 0.2) * p.r,
        p.r * range(rng, 0.48, 0.72),
        pick(rng, ["#f8f4e8", "#fbf7ec", "#fdfbf3"]),
        range(rng, 0.62, 0.94),
        1,
        rng() * 6,
        range(rng, 1.05, 1.28),
      );
    }
    dab(ctx, p.x - 0.3 * p.r, p.y - 0.08 * p.r, p.r * 0.55, "#fbf0d9", 0.5, 0, 0, 1.15);
    if (p.y > cy - 10 * s) {
      dab(ctx, p.x + 0.26 * p.r, p.y + 0.32 * p.r, p.r * 0.56, "#c3d1e4", 0.58, 1, rng() * 6, 1.2);
    }
  }

  for (let i = 0; i < 10; i++) {
    dab(ctx, cx + range(rng, -128, 140) * s, cy + range(rng, 56, 68) * s, range(rng, 28, 46) * s, pick(rng, ["#b3c5dc", "#bfcfe4", "#ccd8e8"]), 0.72, 1, 0, 2.1);
  }

  for (const p of puffs) {
    if (p.y < cy - 20 * s || rng() < 0.3) {
      for (let k = 0; k < 4; k++) {
        dab(
          ctx,
          p.x - range(rng, 0.08, 0.38) * p.r,
          p.y - range(rng, 0.12, 0.46) * p.r,
          p.r * range(rng, 0.22, 0.4),
          pick(rng, ["#ffffff", "#fffef9", "#fdfaf0"]),
          range(rng, 0.34, 0.6),
          1,
          rng() * 6,
          range(rng, 1.0, 1.5),
        );
      }
    }
  }

  for (let i = 0; i < 26; i++) {
    const p = pick(rng, puffs);
    const a = range(rng, -Math.PI * 0.95, -Math.PI * 0.1);
    dab(
      ctx,
      p.x + Math.cos(a) * p.r * 0.88,
      p.y + Math.sin(a) * p.r * 0.82,
      range(rng, 10, 24) * s,
      pick(rng, ["#ffffff", "#fffdf6", "#f8f4e9"]),
      range(rng, 0.55, 0.9),
      1,
      rng() * 6,
      range(rng, 1.0, 1.5),
    );
  }
}

export function paintHeroClouds(ctx: Ctx) {
  ctx.clearRect(0, 0, HERO_W, HERO_H);
  // leave gaps where the tree canopy and high horizon will sit
  paintCloud(ctx, 1480, 300, 0.52, 17);
  paintCloud(ctx, 980, 118, 0.4, 12);
  paintCloud(ctx, 520, 250, 0.36, 13);
  paintCloud(ctx, 250, 200, 0.58, 15);
  paintCloud(ctx, 640, 150, 0.8, 16);
  paintCloud(ctx, 1130, 208, 1.28, 11);
}

/* ------------------------------------------------------------------ */
/*  Layer 3 — Horizon, hills, station, track, tree, foreground        */
/* ------------------------------------------------------------------ */

const HILL_A: Pt[] = [
  [-40, 632],
  [140, 566],
  [350, 562],
  [560, 596],
  [770, 612],
  [960, 598],
  [1120, 580],
];

/** Right hill top follows the railway, 30px above the centreline. */
function buildHillB(): Pt[] {
  const pts: Pt[] = [
    [440, 940],
    [520, heroTrackY(520) + 6],
  ];
  for (let x = 590; x <= 1700; x += 70) {
    pts.push([x, heroTrackY(x) - 30]);
  }
  return pts;
}

const HILL_FRONT: Pt[] = [
  [-40, 784],
  [170, 756],
  [420, 750],
  [680, 768],
  [930, 796],
  [1190, 818],
  [1430, 820],
  [1640, 796],
];

function fillBelow(ctx: Ctx, pts: Pt[], gradient: CanvasGradient | string, bottom = 940) {
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.beginPath();
  smoothPath(ctx, pts);
  ctx.lineTo(pts[pts.length - 1][0], bottom);
  ctx.lineTo(pts[0][0], bottom);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintHills(ctx: Ctx, rng: Rng) {
  const hillLight = ["#a6cf86", "#b8d993", "#c9e2a0", "#98c47c", "#d6e9a8"];
  const hillMid = ["#76b074", "#68a56c", "#5a9966", "#84ba78"];
  const hillDark = ["#3f8058", "#478a5c", "#357551", "#2f6c4d"];

  /* -------- Hill A (left / centre): far meadow painted with fine grass strokes -------- */
  const gA = ctx.createLinearGradient(0, 560, 0, 900);
  gA.addColorStop(0, "#b3d697");
  gA.addColorStop(0.3, "#88ba7b");
  gA.addColorStop(0.62, "#609c64");
  gA.addColorStop(1, "#3f7850");
  fillBelow(ctx, HILL_A, gA);

  // sunlit rim: dense short strokes walking the crest
  for (let x = -20; x < 1120; x += 1.9) {
    const top = crestY(HILL_A, x);
    for (let k = 0; k < 2; k++) {
      blade(
        ctx,
        x + range(rng, -1, 1),
        top + range(rng, 2, 10),
        range(rng, 4, 9),
        range(rng, 0.4, 3.4),
        pick(rng, ["#dcefa6", "#cfe595", "#c0dc8c", "#e8f3bc"]),
        range(rng, 1.1, 1.8),
        range(rng, 0.5, 0.82),
      );
    }
  }
  // meadow body: short grass strokes with light and shadow waves
  for (let i = 0; i < 1200; i++) {
    const x = range(rng, -20, 1110);
    const top = crestY(HILL_A, x);
    const d = rng();
    const y = top + 2 + d * (900 - top);
    const swath = Math.sin(x * 0.011 + y * 0.018) * 0.55 + Math.sin(x * 0.026 - y * 0.012 + 1.1) * 0.45;
    let color: string;
    if (d < 0.3) color = swath > -0.1 ? pick(rng, hillLight) : pick(rng, hillMid);
    else if (d < 0.62) color = swath > 0.15 ? pick(rng, hillLight) : swath < -0.25 ? pick(rng, hillDark) : pick(rng, hillMid);
    else color = swath > 0.2 ? pick(rng, hillMid) : pick(rng, hillDark);
    blade(
      ctx,
      x,
      y,
      range(rng, 4, 8) + (1 - d) * 2,
      range(rng, 0.4, 3.6),
      color,
      range(rng, 1.0, 1.8),
      range(rng, 0.28, 0.6),
    );
  }
  // soft contour bands hugging the slope
  for (let b = 0; b < 6; b++) {
    const yBase = 640 + b * 34;
    ctx.save();
    ctx.globalAlpha = 0.1 + (b % 2) * 0.04;
    ctx.strokeStyle = b % 2 ? "#d9e59b" : "#3f7c53";
    ctx.lineWidth = 14 + (b % 3) * 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-40, yBase - 30);
    ctx.quadraticCurveTo(360, yBase + 14, 760, yBase + 30);
    ctx.stroke();
    ctx.restore();
  }

  /* -------- Hill B (right; railway embankment hill): same fine far-meadow language -------- */
  const hillB = buildHillB();
  const gB = ctx.createLinearGradient(0, 620, 0, 920);
  gB.addColorStop(0, "#86b772");
  gB.addColorStop(0.36, "#5f9c62");
  gB.addColorStop(0.78, "#3f7c50");
  gB.addColorStop(1, "#326747");
  fillBelow(ctx, hillB, gB);

  for (let x = 520; x < 1640; x += 1.9) {
    const top = crestY(hillB, x);
    for (let k = 0; k < 2; k++) {
      blade(
        ctx,
        x + range(rng, -1, 1),
        top + range(rng, 2, 10),
        range(rng, 4, 9),
        range(rng, 0.4, 3.4),
        pick(rng, ["#dcefa6", "#cfe595", "#c0dc8c", "#e8f3bc"]),
        range(rng, 1.1, 1.8),
        range(rng, 0.5, 0.82),
      );
    }
  }
  for (let i = 0; i < 1500; i++) {
    const x = range(rng, 500, 1640);
    const top = crestY(hillB, x);
    const d = rng();
    const y = top + 2 + d * (900 - top);
    const swath = Math.sin(x * 0.01 + y * 0.018 + 0.6) * 0.55 + Math.sin(x * 0.025 - y * 0.012) * 0.45;
    let color: string;
    if (d < 0.32) color = swath > -0.05 ? pick(rng, hillLight) : pick(rng, hillMid);
    else if (d < 0.64) color = swath > 0.15 ? pick(rng, hillLight) : swath < -0.25 ? pick(rng, hillDark) : pick(rng, hillMid);
    else color = swath > 0.2 ? pick(rng, hillMid) : pick(rng, hillDark);
    blade(
      ctx,
      x,
      y,
      range(rng, 4, 8) + (1 - d) * 2,
      range(rng, 0.4, 3.6),
      color,
      range(rng, 1.0, 1.8),
      range(rng, 0.28, 0.6),
    );
  }
  // far wildflowers (tiny clustered petals, never single round dots)
  for (let i = 0; i < 75; i++) {
    const x = range(rng, 560, 1620);
    const top = crestY(hillB, x);
    const y = top + range(rng, 14, 90);
    const tone = pick(rng, ["#fff6df", "#f8e08a", "#f2a98c", "#ffffff"]);
    const rot = rng() * Math.PI * 2;
    const r = range(rng, 0.9, 1.4);
    for (let k = 0; k < 4; k++) {
      const a = rot + (k / 4) * Math.PI * 2;
      dab(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, r * 0.75, tone, range(rng, 0.55, 0.8), 2, a, 1.35);
    }
    dab(ctx, x, y, r * 0.5, "#f0c14e", 0.8, 0);
  }
}

/* ------------------------------------------------------------------ */
/*  Trees                                                              */
/* ------------------------------------------------------------------ */

/** One small foliage billow: wavy shadow base, leaf dabs lit from upper-left, cap tufts and cool underside. */
export function paintMiniClump(ctx: Ctx, rng: Rng, cx: number, cy: number, r: number, tone: number, palOverride?: ClumpPalette) {
  const pal = palOverride ?? CLUMP_PALETTES[tone];
  const n = 10;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * range(rng, 0.9, 1.06);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92]);
  }
  ctx.save();
  ctx.fillStyle = pal.base;
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // cool shadow mass on the underside (lower-right)
  const shade = Math.max(3, Math.round(r * 0.18));
  for (let i = 0; i < shade; i++) {
    const a = range(rng, -Math.PI * 0.05, Math.PI * 0.62);
    const d = range(rng, 0.3, 0.74) * r;
    dab(
      ctx,
      cx + Math.cos(a) * d,
      cy + Math.sin(a) * d,
      range(rng, 0.32, 0.5) * r,
      pick(rng, pal.dark),
      range(rng, 0.45, 0.7),
      1,
      rng() * Math.PI,
      1.1,
    );
  }

  // packed leaf dabs lit from the upper-left
  const count = Math.round(r * 0.72);
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * r * 0.94;
    const nx = Math.cos(a) * (d / Math.max(1, r));
    const ny = Math.sin(a) * (d / Math.max(1, r)) * 0.9;
    const lit = -nx * 0.55 - ny * 0.78 + range(rng, -0.22, 0.22);
    let color: string;
    if (tone === 0) {
      color = lit > 0.3 && rng() < 0.35 ? pick(rng, pal.body) : rng() < 0.3 ? pick(rng, pal.dark) : pick(rng, pal.body);
    } else if (tone === 1) {
      color =
        lit > 0.26 && rng() < 0.58
          ? pick(rng, pal.light)
          : lit < -0.22 && rng() < 0.5
            ? pick(rng, pal.dark)
            : pick(rng, pal.body);
    } else {
      color =
        lit > 0.16 && rng() < 0.72
          ? pick(rng, pal.light)
          : lit < -0.3 && rng() < 0.45
            ? pick(rng, pal.dark)
            : pick(rng, pal.body);
    }
    dab(
      ctx,
      cx + Math.cos(a) * d,
      cy + Math.sin(a) * d * 0.9,
      range(rng, 2.1, 4.5),
      color,
      range(rng, 0.7, 0.95),
      2,
      rng() * Math.PI,
      range(rng, 1.15, 1.8),
    );
  }

  // sunlit leaf tufts along the upper-left rim
  if (tone >= 1) {
    const caps = Math.max(2, Math.round(r * 0.22));
    for (let i = 0; i < caps; i++) {
      const a = range(rng, Math.PI * 0.82, Math.PI * 1.88);
      const rr = r * range(rng, 0.72, 0.98);
      const tx = cx + Math.cos(a) * rr;
      const ty = cy + Math.sin(a) * rr * 0.92;
      for (let k = 0; k < 2; k++) {
        dab(
          ctx,
          tx + range(rng, -3, 3),
          ty + range(rng, -3, 3),
          range(rng, 1.4, 2.8),
          pick(rng, pal.light),
          range(rng, 0.72, 0.94),
          2,
          rng() * Math.PI,
          range(rng, 1.15, 1.7),
        );
      }
    }
  }

  // shadowed lower-right rim separates overlapping billows
  if (tone >= 1) {
    const rim = Math.max(2, Math.round(r * 0.16));
    for (let i = 0; i < rim; i++) {
      const a = range(rng, -0.15, Math.PI * 0.6);
      const rr = r * range(rng, 0.82, 1.0);
      dab(
        ctx,
        cx + Math.cos(a) * rr,
        cy + Math.sin(a) * rr * 0.92,
        range(rng, 1.8, 3.4),
        pick(rng, pal.dark),
        range(rng, 0.5, 0.7),
        2,
        rng() * Math.PI,
        range(rng, 1.15, 1.6),
      );
    }
  }
}

const TREE_CLUMPS: [number, number, number, number][] = [
  // dx, dy, radius (all × tree r), base tone (0 back, 1 mid, 2 lit)
  [-0.88, -1.04, 0.54, 0],
  [-0.44, -0.98, 0.58, 0],
  [0.14, -0.96, 0.58, 0],
  [0.76, -1.06, 0.52, 0],
  [0.34, -1.32, 0.52, 0],
  [-0.78, -1.38, 0.46, 1],
  [-0.36, -1.46, 0.52, 1],
  [0.12, -1.52, 0.52, 1],
  [0.6, -1.34, 0.44, 1],
  [-0.1, -1.76, 0.48, 1],
  [-0.6, -1.76, 0.34, 2],
  [-0.14, -1.96, 0.36, 2],
  [0.32, -1.84, 0.36, 2],
  [0.74, -1.6, 0.26, 2],
];

/** A small broadleaf tree beside the line: leaning trunk, two boughs, layered billows. */
export function paintTreeClump(ctx: Ctx, rng: Rng, x: number, y: number, r: number, dark = false) {
  // ground shadow
  ctx.fillStyle = "rgba(18, 40, 30, 0.34)";
  ctx.beginPath();
  ctx.ellipse(x + r * 0.16, y + r * 0.08, r * 0.92, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  const lean = range(rng, -0.06, 0.06) * r;
  const toneShift = dark ? 1 : 0;

  // trunk + forked boughs behind the foliage (visible below the rounded crown)
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#3f342a";
  ctx.lineWidth = Math.max(2.6, r * 0.17);
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.quadraticCurveTo(x + lean * 0.45, y - r * 0.55, x + lean, y - r * 1.2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(190, 150, 104, 0.5)";
  ctx.lineWidth = Math.max(1, r * 0.045);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.055, y - 2);
  ctx.quadraticCurveTo(x + lean * 0.45 - r * 0.05, y - r * 0.55, x + lean - r * 0.035, y - r * 0.92);
  ctx.stroke();
  ctx.strokeStyle = "#463829";
  ctx.lineWidth = Math.max(1.8, r * 0.085);
  ctx.beginPath();
  ctx.moveTo(x + lean * 0.6, y - r * 0.66);
  ctx.quadraticCurveTo(x - r * 0.26, y - r * 0.94, x - r * 0.56, y - r * 1.28);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + lean * 0.82, y - r * 0.86);
  ctx.quadraticCurveTo(x + r * 0.3, y - r * 1.08, x + r * 0.52, y - r * 1.34);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + lean * 0.7, y - r * 0.78);
  ctx.quadraticCurveTo(x + lean, y - r * 1.1, x + lean + r * 0.04, y - r * 1.42);
  ctx.stroke();
  ctx.restore();

  // compact rounded billows (back -> mid -> lit front) with the roadside palette
  for (const [dx, dy, dr, baseTone] of TREE_CLUMPS) {
    const tone = Math.max(0, Math.min(2, baseTone - toneShift));
    paintMiniClump(ctx, rng, x + lean + dx * r, y + dy * r, dr * r, tone, TREE_PALETTES[tone]);
  }

  // grass + moss at the foot of the trunk
  for (let k = 0; k < 5; k++) {
    blade(
      ctx,
      x + range(rng, -r * 0.16, r * 0.2),
      y + range(rng, -1, 3),
      range(rng, r * 0.2, r * 0.36),
      range(rng, -5, 7),
      pick(rng, ["#2f6647", "#3d7a52", "#4c8a5b", "#256044"]),
      range(rng, 1.1, 1.9),
      0.85,
    );
  }
  for (let k = 0; k < 4; k++) {
    dab(
      ctx,
      x + range(rng, -r * 0.14, r * 0.14),
      y - range(rng, 0, r * 0.16),
      range(rng, 2.2, 4),
      pick(rng, ["#4e8a5a", "#63a065", "#3f7a52"]),
      range(rng, 0.5, 0.78),
      2,
      rng() * Math.PI,
      1.4,
    );
  }
}

/** Low roadside shrub made from three small billows. */
export function paintShrub(ctx: Ctx, rng: Rng, x: number, y: number, r: number, dark = false) {
  ctx.fillStyle = "rgba(18, 40, 30, 0.3)";
  ctx.beginPath();
  ctx.ellipse(x + r * 0.12, y + r * 0.08, r * 1.05, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  const shift = dark ? 1 : 0;
  paintMiniClump(ctx, rng, x - r * 0.48, y - r * 0.48, r * 0.62, Math.max(0, Math.min(2, 1 - shift)));
  paintMiniClump(ctx, rng, x + r * 0.46, y - r * 0.44, r * 0.58, Math.max(0, Math.min(2, 1 - shift)));
  paintMiniClump(ctx, rng, x + range(rng, -0.08, 0.08) * r, y - r * 0.78, r * 0.68, Math.max(0, Math.min(2, 2 - shift)));
  for (let k = 0; k < 6; k++) {
    blade(
      ctx,
      x + range(rng, -r, r),
      y + range(rng, -2, 3),
      range(rng, r * 0.4, r * 0.85),
      range(rng, -4, 8),
      pick(rng, ["#2f6647", "#3d7a52", "#4c8a5b"]),
      range(rng, 1.1, 1.9),
      0.85,
    );
  }
}

/** Compact roadside trees: deep blue-teal shadow billows with fresh yellow-green sunlit caps. */
const TREE_PALETTES: ClumpPalette[] = [
  {
    base: "#153d40",
    body: ["#194644", "#1e4d47", "#23564b", "#2a5f4f", "#1b4745"],
    dark: ["#0f3036", "#123739", "#0d2b32"],
    light: [],
  },
  {
    base: "#27604c",
    body: ["#2c684e", "#347353", "#3c7e57", "#468a5c", "#327050"],
    dark: ["#17403f", "#1c4844", "#194240"],
    light: ["#5d9e62", "#72ad6b", "#89bb75"],
  },
  {
    base: "#3f7d57",
    body: ["#46865a", "#52935d", "#5fa263", "#6eaf69", "#56985f"],
    dark: ["#24594c", "#2c6450", "#1f5248"],
    light: ["#a2c87a", "#b9d689", "#cfe59a", "#93bf71"],
  },
];

type Clump = [number, number, number]; // local x, y, radius

type ClumpPalette = {
  base: string;
  body: string[];
  dark: string[];
  light: string[];
};

const CLUMP_PALETTES: ClumpPalette[] = [
  {
    base: "#123a30",
    body: ["#174337", "#1b4a3b", "#1f5140", "#245a44", "#1c4d3c"],
    dark: ["#0f312b", "#0c2925", "#113830"],
    light: [],
  },
  {
    base: "#1d4d3a",
    body: ["#21573f", "#266246", "#2b6c49", "#32784d", "#2a6546"],
    dark: ["#123a30", "#174234", "#153e33"],
    light: ["#4c9558", "#5ba361", "#6cae67"],
  },
  {
    base: "#2c6c47",
    body: ["#2f7349", "#398050", "#458b55", "#51975b", "#3c8652"],
    dark: ["#1b4a3a", "#215441", "#1d4c3c"],
    light: ["#7ab86c", "#93c577", "#a9d184", "#c4de94", "#6cae67"],
  },
];

/* Canopy billows of the giant camphor: deep shadow layer with a low dark
   skirt, mid layer, and a sunlit front layer. The fork of the limbs stays
   visible just above the trunk. */
const CANOPY_BACK: Clump[] = [
  [-90, -132, 42],
  [88, -134, 42],
  [-166, -124, 40],
  [164, -122, 40],
  [-248, -128, 34],
  [248, -126, 34],
  [-206, -178, 52],
  [204, -176, 54],
  [-110, -176, 48],
  [106, -174, 48],
  [0, -186, 46],
  [-150, -232, 62],
  [146, -230, 62],
  [-60, -276, 70],
  [64, -272, 70],
  [0, -304, 74],
  [-244, -196, 34],
  [242, -194, 34],
];

const CANOPY_MID: Clump[] = [
  [-140, -246, 60],
  [134, -244, 60],
  [-52, -302, 56],
  [58, -294, 54],
  [-202, -186, 50],
  [196, -184, 50],
  [-110, -206, 44],
  [104, -204, 44],
  [-46, -196, 36],
  [52, -194, 34],
  [4, -256, 40],
  [-248, -158, 34],
  [244, -156, 34],
  [-94, -166, 40],
  [98, -164, 40],
];

const CANOPY_FRONT: Clump[] = [
  [-134, -266, 42],
  [86, -288, 40],
  [-34, -326, 38],
  [154, -214, 36],
  [-184, -202, 34],
  [-74, -244, 34],
  [36, -246, 32],
  [184, -206, 28],
  [-222, -170, 28],
  [100, -188, 28],
  [-120, -204, 30],
  [-10, -292, 34],
  [-6, -200, 28],
  [24, -202, 26],
];

/** One billow of foliage: wavy shadow base, leaf dabs lit from upper-left, cap tufts, cool underside. */
function paintCanopyClump(ctx: Ctx, rng: Rng, cx: number, cy: number, r: number, depth: number) {
  const pf = CLUMP_PALETTES[depth];

  // irregular rounded silhouette
  const n = 14;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * range(rng, 0.9, 1.06);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92]);
  }
  ctx.save();
  ctx.fillStyle = pf.base;
  ctx.beginPath();
  ctx.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // cool shadow mass on the underside (lower-right)
  const shade = Math.max(4, Math.round(r * 0.12));
  for (let i = 0; i < shade; i++) {
    const a = range(rng, -Math.PI * 0.05, Math.PI * 0.62);
    const d = range(rng, 0.32, 0.76) * r;
    dab(
      ctx,
      cx + Math.cos(a) * d,
      cy + Math.sin(a) * d,
      range(rng, 0.34, 0.5) * r,
      pick(rng, pf.dark),
      range(rng, 0.5, 0.76),
      1,
      rng() * Math.PI,
      1.1,
    );
  }

  // packed leaf dabs, lit from upper-left
  const count = Math.round(r * (depth === 0 ? 2.1 : 2.5));
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * r * 0.95;
    const nx = Math.cos(a) * (d / r);
    const ny = Math.sin(a) * (d / r) * 0.9;
    const lit = -nx * 0.55 - ny * 0.78 + range(rng, -0.25, 0.25);
    let color: string;
    if (depth === 0) {
      color = lit > 0.35 && rng() < 0.4 ? pick(rng, pf.body) : rng() < 0.3 ? pick(rng, pf.dark) : pick(rng, pf.body);
    } else if (depth === 1) {
      color =
        lit > 0.26 && rng() < 0.62
          ? pick(rng, pf.light)
          : lit < -0.22 && rng() < 0.55
            ? pick(rng, pf.dark)
            : pick(rng, pf.body);
    } else {
      color =
        lit > 0.16 && rng() < 0.78
          ? pick(rng, pf.light)
          : lit < -0.3 && rng() < 0.5
            ? pick(rng, pf.dark)
            : pick(rng, pf.body);
    }
    dab(
      ctx,
      cx + Math.cos(a) * d,
      cy + Math.sin(a) * d * 0.9,
      range(rng, 3.4, 7.4),
      color,
      range(rng, 0.7, 0.96),
      2,
      rng() * Math.PI,
      range(rng, 1.15, 1.85),
    );
  }

  // sunlit leaf tufts along the upper-left rim
  if (depth >= 1) {
    const caps = Math.round(r * (depth === 2 ? 0.55 : 0.32));
    for (let i = 0; i < caps; i++) {
      const a = range(rng, Math.PI * 0.82, Math.PI * 1.88);
      const rr = r * range(rng, 0.76, 1.02);
      const tx = cx + Math.cos(a) * rr;
      const ty = cy + Math.sin(a) * rr * 0.92;
      const tuft = depth === 2 ? 3 : 2;
      for (let k = 0; k < tuft; k++) {
        dab(
          ctx,
          tx + range(rng, -5, 5),
          ty + range(rng, -4, 4),
          range(rng, 2.2, 4.4),
          pick(rng, pf.light),
          range(rng, 0.72, 0.95),
          2,
          rng() * Math.PI,
          range(rng, 1.2, 1.8),
        );
      }
    }
  }

  // shadowed lower-right rim separates overlapping billows
  if (depth >= 1) {
    const rim = Math.round(r * 0.18);
    for (let i = 0; i < rim; i++) {
      const a = range(rng, -0.15, Math.PI * 0.6);
      const rr = r * range(rng, 0.82, 1.0);
      dab(
        ctx,
        cx + Math.cos(a) * rr,
        cy + Math.sin(a) * rr * 0.92,
        range(rng, 3, 5.6),
        pick(rng, pf.dark),
        range(rng, 0.5, 0.72),
        2,
        rng() * Math.PI,
        range(rng, 1.2, 1.7),
      );
    }
  }
}

/** Tapered limb from `a` to `b` with a sideways `bulge`, sunlit top edge and shaded underside. */
function paintBough(
  ctx: Ctx,
  rng: Rng,
  a: [number, number],
  b: [number, number],
  bulge: number,
  w0: number,
  w1: number,
) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const cx = (a[0] + b[0]) / 2 + (-dy / len) * bulge;
  const cy = (a[1] + b[1]) / 2 + (dx / len) * bulge;
  const N = 14;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * cx + t * t * b[0];
    const y = (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * cy + t * t * b[1];
    const tx = 2 * (1 - t) * (cx - a[0]) + 2 * t * (b[0] - cx);
    const ty = 2 * (1 - t) * (cy - a[1]) + 2 * t * (b[1] - cy);
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl;
    const ny = tx / tl;
    const w = (w0 + (w1 - w0) * t) / 2;
    left.push([x + nx * w, y + ny * w]);
    right.push([x - nx * w, y - ny * w]);
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i <= N; i++) ctx.lineTo(left[i][0], left[i][1]);
  for (let i = N; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
  ctx.closePath();
  ctx.fillStyle = "#41352a";
  ctx.fill();

  // sunlit edge toward upper-left, dark underside opposite
  const edge = (sun: boolean) => {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const p = left[i];
      const q = right[i];
      const pSun = p[0] + p[1] < q[0] + q[1];
      const pt = sun === pSun ? p : q;
      if (i === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    }
    ctx.stroke();
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#9a7d5a";
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.65;
  edge(true);
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = "#1f1813";
  ctx.lineWidth = 2.2;
  edge(false);
  ctx.globalAlpha = 1;
  ctx.restore();

  // bark ticks along the limb
  for (let i = 0; i < 3; i++) {
    const t = range(rng, 0.15, 0.85);
    const x = (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * cx + t * t * b[0];
    const y = (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * cy + t * t * b[1];
    curve(
      ctx,
      [
        [x - 2, y - 2],
        [x + range(rng, -4, 4), y + range(rng, 2, 5)],
      ],
      "#33241a",
      range(rng, 0.8, 1.6),
      0.55,
    );
  }
}

/** A few leaf dabs climbing over a limb so the branch sits inside the canopy. */
function dressBough(
  ctx: Ctx,
  rng: Rng,
  a: [number, number],
  b: [number, number],
  bulge: number,
) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const cx = (a[0] + b[0]) / 2 + (-dy / len) * bulge;
  const cy = (a[1] + b[1]) / 2 + (dx / len) * bulge;
  const palette = ["#2b6c49", "#34794c", "#418652", "#4f9558", "#5ba361", "#3a7c4f"];
  for (let i = 0; i < 20; i++) {
    const t = range(rng, 0.32, 1);
    const px = (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * cx + t * t * b[0];
    const py = (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * cy + t * t * b[1];
    dab(
      ctx,
      px + range(rng, -10, 10),
      py + range(rng, -12, 8),
      range(rng, 4.5, 9),
      pick(rng, palette),
      range(rng, 0.78, 0.96),
      2,
      rng() * Math.PI,
      range(rng, 1.2, 1.8),
    );
  }
}

function paintBigTree(ctx: Ctx, rng: Rng, x: number, y: number, s: number) {
  for (let i = 0; i < 18; i++) {
    dab(ctx, x + range(rng, -86, 86) * s, y + range(rng, -4, 12) * s, range(rng, 30, 64) * s, "#153d29", 0.2, 0, 0, 2.2);
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  /* ---------------- canopy shadow mass, then mid layer ---------------- */
  for (const c of CANOPY_BACK) paintCanopyClump(ctx, rng, c[0], c[1], c[2], 0);
  for (const c of CANOPY_MID) paintCanopyClump(ctx, rng, c[0], c[1], c[2], 1);

  /* ---------------- gnarled limbs sweeping through the foliage ---------------- */
  const limbs: { a: [number, number]; b: [number, number]; bulge: number; w0: number; w1: number }[] = [
    { a: [-24, -112], b: [-172, -196], bulge: 34, w0: 20, w1: 2 },
    { a: [26, -110], b: [176, -188], bulge: -34, w0: 19, w1: 2 },
    { a: [-10, -140], b: [-72, -262], bulge: 16, w0: 14, w1: 2 },
    { a: [12, -140], b: [56, -268], bulge: -14, w0: 13, w1: 2 },
    { a: [-96, -160], b: [-142, -226], bulge: 10, w0: 6, w1: 1.5 },
    { a: [102, -158], b: [150, -222], bulge: -10, w0: 6, w1: 1.5 },
  ];
  for (const limb of limbs) paintBough(ctx, rng, limb.a, limb.b, limb.bulge, limb.w0, limb.w1);
  for (const limb of limbs) dressBough(ctx, rng, limb.a, limb.b, limb.bulge);

  /* ---------------- trunk: gnarled camphor with buttress roots ---------------- */
  ctx.fillStyle = "rgba(14, 38, 29, 0.45)";
  ctx.beginPath();
  ctx.ellipse(6, 14, 104, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  const trunk = new Path2D();
  trunk.moveTo(-46, 12);
  trunk.bezierCurveTo(-56, 8, -52, -2, -44, -10);
  trunk.bezierCurveTo(-40, -20, -40, -34, -40, -48);
  trunk.bezierCurveTo(-40, -66, -36, -80, -33, -96);
  trunk.bezierCurveTo(-30, -114, -26, -132, -23, -150);
  trunk.bezierCurveTo(-21, -164, -19, -178, -18, -196);
  trunk.lineTo(26, -196);
  trunk.bezierCurveTo(27, -178, 31, -160, 35, -144);
  trunk.bezierCurveTo(39, -124, 44, -106, 47, -88);
  trunk.bezierCurveTo(50, -72, 52, -54, 54, -38);
  trunk.bezierCurveTo(55, -22, 60, -8, 68, 0);
  trunk.bezierCurveTo(76, 5, 84, 9, 88, 14);
  trunk.lineTo(72, 18);
  trunk.bezierCurveTo(56, 18, 44, 16, 32, 18);
  trunk.bezierCurveTo(16, 20, -4, 18, -20, 18);
  trunk.bezierCurveTo(-30, 17, -40, 15, -46, 12);
  trunk.closePath();

  // main volume: warm sun side left, deep cool umber shade right
  const tGrad = ctx.createLinearGradient(-76, 0, 96, 0);
  tGrad.addColorStop(0, "#8d6e4d");
  tGrad.addColorStop(0.14, "#74593d");
  tGrad.addColorStop(0.38, "#584330");
  tGrad.addColorStop(0.64, "#3f3227");
  tGrad.addColorStop(0.86, "#2c2620");
  tGrad.addColorStop(1, "#201d19");
  ctx.fillStyle = tGrad;
  ctx.fill(trunk);

  // buttress root toes curling forward onto the ground
  paintBough(ctx, rng, [-34, 2], [-96, 14], 8, 26, 6);
  paintBough(ctx, rng, [26, 2], [94, 13], -8, 25, 6);
  paintBough(ctx, rng, [-25, -4], [-72, 12], 4, 18, 5);
  paintBough(ctx, rng, [45, -4], [84, 11], -4, 16, 4);
  paintBough(ctx, rng, [-8, 8], [-42, 21], 3, 15, 4);
  paintBough(ctx, rng, [10, 8], [44, 20], -3, 14, 4);

  ctx.save();
  ctx.clip(trunk);

  // cool canopy shade falling from the crown
  const crownShade = ctx.createLinearGradient(0, -184, 0, -102);
  crownShade.addColorStop(0, "rgba(11, 34, 28, 0.84)");
  crownShade.addColorStop(0.55, "rgba(13, 38, 31, 0.36)");
  crownShade.addColorStop(1, "rgba(13, 38, 31, 0)");
  ctx.fillStyle = crownShade;
  ctx.fillRect(-110, -184, 220, 84);
  // ground bounce at the foot
  const foot = ctx.createLinearGradient(0, 22, 0, -18);
  foot.addColorStop(0, "rgba(112, 144, 90, 0.22)");
  foot.addColorStop(1, "rgba(112, 144, 90, 0)");
  ctx.fillStyle = foot;
  ctx.fillRect(-110, -18, 220, 42);

  // fluted bark ridges flowing down the taper (x: base -> waist -> top)
  const ridge = (xb: number, xw: number, xt: number, color: string, width: number, alpha: number, wobble: number) => {
    const ys = [10, -18, -50, -84, -116, -146, -178];
    const pts: [number, number][] = [];
    for (let k = 0; k < ys.length; k++) {
      const t = k / (ys.length - 1);
      const w = t < 0.45 ? t / 0.45 : (t - 0.45) / 0.55;
      const x = t < 0.45 ? xb + (xw - xb) * w : xw + (xt - xw) * w;
      pts.push([x + range(rng, -wobble, wobble), ys[k]]);
    }
    curve(ctx, pts, color, width, alpha);
  };
  // deep ravines
  ridge(-46, -34, -15, "#231b15", 4.2, 0.55, 2);
  ridge(-30, -20, -9, "#1f1813", 4, 0.5, 2);
  ridge(-14, -6, -2, "#241c16", 4.2, 0.5, 1.8);
  ridge(2, 6, 6, "#1d1713", 4, 0.55, 1.8);
  ridge(16, 18, 13, "#1a1512", 4.4, 0.58, 1.9);
  ridge(30, 32, 18, "#181411", 5, 0.55, 2);
  ridge(44, 42, 22, "#191512", 5, 0.55, 2);
  ridge(54, 50, 24, "#1a1512", 4.6, 0.5, 1.8);
  // mid warm ridges
  ridge(-38, -27, -12, "#9b7651", 2.4, 0.5, 1.6);
  ridge(-20, -12, -4, "#7f6042", 2.8, 0.5, 1.6);
  ridge(10, 12, 10, "#493729", 3, 0.48, 1.8);
  ridge(24, 26, 15, "#3e3025", 3, 0.48, 1.8);
  ridge(38, 37, 20, "#3a2d23", 2.6, 0.45, 1.8);
  // sunlit ridges on the left
  ridge(-42, -30, -14, "#c49a68", 2.6, 0.5, 1.8);
  ridge(-34, -24, -10, "#a37c54", 3.6, 0.55, 1.9);
  ridge(-24, -15, -5, "#d3ab78", 2, 0.48, 1.6);

  // bark breaks and short cracks crossing the ridges
  for (let i = 0; i < 34; i++) {
    const y = range(rng, -176, 6);
    const frac = Math.min(1, Math.abs(y) / 180);
    const half = 32 - frac * 12;
    const x = range(rng, -half, half + 8);
    const len = range(rng, 5, 15);
    curve(
      ctx,
      [
        [x, y],
        [x + len * 0.5, y + range(rng, -2, 2)],
        [x + len, y + range(rng, -3, 3)],
      ],
      pick(rng, ["#211a15", "#2c221b", "#6f563d", "#8f6f4c"]),
      range(rng, 0.8, 1.8),
      range(rng, 0.25, 0.55),
    );
  }

  // dappled sunlight slipping through the leaves
  const sunSpots: [number, number, number, number][] = [
    [-16, -34, 17, 0.3],
    [-8, -74, 15, 0.25],
    [-18, -108, 13, 0.26],
    [-2, -22, 12, 0.2],
    [-10, -142, 10, 0.2],
    [6, -58, 11, 0.15],
  ];
  for (const [px, py, pr, alpha] of sunSpots) {
    dab(ctx, px, py, pr, "#e9bf85", alpha, 1, -0.35, 0.58);
    dab(ctx, px - pr * 0.18, py - pr * 0.2, pr * 0.5, "#f6d8a6", alpha * 0.85, 0, -0.35, 0.8);
  }

  // hollow knot with a raised bark lip
  ctx.fillStyle = "#221a14";
  ctx.beginPath();
  ctx.ellipse(-12, -106, 5.2, 7, 0.08, 0, Math.PI * 2);
  ctx.fill();
  dab(ctx, -12, -105, 4, "#120f0c", 0.75, 0, 0, 1.15);
  curve(ctx, [[-15, -110], [-12, -112.5], [-9, -111]], "#7d5f42", 1.3, 0.5);
  curve(ctx, [[-8, -103], [-10, -100.5], [-14, -100]], "#5c4632", 1.1, 0.45);
  curve(ctx, [[-17, -108], [-14, -112.5], [-9, -113], [-6, -109]], "#a17c55", 1.5, 0.45);
  curve(ctx, [[-6, -105], [-7, -100], [-11, -98], [-15, -99.5]], "#221a14", 2, 0.5);

  // small burls
  for (const [bx, by, br] of [
    [-28, -58, 5],
    [30, -132, 4],
  ] as [number, number, number][]) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#2a201a";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(bx, by, br, br * 1.6, 0.1, 0.4, Math.PI * 2.4);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = "#8a6a49";
    ctx.beginPath();
    ctx.ellipse(bx - 1, by - 2, br * 0.55, br * 0.9, 0.1, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
    ctx.restore();
  }

  // moss mats on the shaded side and in the root crotches
  const moss = ["#3f6f4a", "#4f8354", "#63965c", "#7aa868"];
  for (const [mx, my, mr, n] of [
    [48, -8, 22, 16],
    [78, 8, 17, 9],
    [-38, 6, 14, 8],
    [32, -44, 12, 7],
    [2, -150, 12, 6],
  ] as [number, number, number, number][]) {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng());
      dab(
        ctx,
        mx + Math.cos(a) * mr * d,
        my + Math.sin(a) * mr * d * 0.6,
        range(rng, 2.4, 5.2),
        pick(rng, moss),
        range(rng, 0.45, 0.8),
        2,
        rng() * Math.PI,
        range(rng, 1.2, 1.8),
      );
    }
  }
  ctx.restore();

  // sunlit left rim and cool shaded right rim (broken along the contour)
  curve(ctx, [[-44, 10], [-42, -8], [-39, -32]], "#e2b883", 2.2, 0.5);
  curve(ctx, [[-38, -48], [-36, -78], [-32, -110]], "#d8ac79", 2, 0.45);
  curve(ctx, [[-25, -136], [-20, -168], [-17, -190]], "#a67e54", 1.8, 0.4);
  curve(ctx, [[66, 2], [58, -14], [55, -34]], "#151915", 2.8, 0.55);
  curve(ctx, [[52, -48], [46, -80], [41, -112]], "#161a17", 2.4, 0.5);

  // grass tufts softening the foot of the trunk
  const tufts: [number, number, number, number][] = [
    [-88, 16, 18, -8],
    [-64, 18, 22, -4],
    [-42, 20, 18, 3],
    [-18, 22, 20, -6],
    [8, 23, 22, 4],
    [34, 21, 18, -3],
    [60, 19, 20, 5],
    [86, 17, 22, 8],
    [100, 15, 16, 6],
  ];
  for (const [gx, gy, len, lean] of tufts) {
    for (let k = 0; k < 3; k++) {
      blade(
        ctx,
        gx + range(rng, -8, 8),
        gy + range(rng, -2, 3),
        len * range(rng, 0.7, 1.2),
        lean + range(rng, -8, 8),
        pick(rng, ["#2f6647", "#3d7a52", "#4c8a5b", "#256044"]),
        range(rng, 1.6, 2.6),
        0.9,
      );
    }
  }

  /* ---------------- sunlit front clumps ---------------- */
  for (const c of CANOPY_FRONT) paintCanopyClump(ctx, rng, c[0], c[1], c[2], 2);

  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Poles, wires, empty station, railway                               */
/* ------------------------------------------------------------------ */

function paintPoles(ctx: Ctx) {
  const xs = [-60, 250, 600, 1500, 1820];
  const tops: [number, number][] = [];
  for (const x of xs) {
    const baseY = heroTrackY(x) - 20;
    const topY = baseY - 124;
    ctx.save();
    ctx.strokeStyle = "#5d4634";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, topY);
    ctx.stroke();
    ctx.lineWidth = 4;
    for (const cy of [topY + 8, topY + 22]) {
      ctx.beginPath();
      ctx.moveTo(x - 16, cy);
      ctx.lineTo(x + 16, cy);
      ctx.stroke();
    }
    ctx.restore();
    // sunlit left edge
    curve(ctx, [[x - 1.4, baseY - 6], [x - 1.4, topY + 12]], "#9a7a5c", 1.4, 0.55);
    dab(ctx, x - 12, topY + 8, 2.4, "#3d3229", 0.9, 0);
    dab(ctx, x + 12, topY + 8, 2.4, "#3d3229", 0.9, 0);
    dab(ctx, x - 12, topY + 22, 2.2, "#3d3229", 0.9, 0);
    dab(ctx, x + 12, topY + 22, 2.2, "#3d3229", 0.9, 0);
    tops.push([x, topY + 8]);
    tops.push([x, topY + 22]);
  }
  // sagging wires between consecutive poles
  ctx.save();
  ctx.strokeStyle = "rgba(52,48,42,0.55)";
  ctx.lineWidth = 1.3;
  for (let k = 0; k < xs.length - 1; k++) {
    for (const off of [8, 22]) {
      const a: [number, number] = [xs[k], heroTrackY(xs[k]) - 20 - 124 + off];
      const b: [number, number] = [xs[k + 1], heroTrackY(xs[k + 1]) - 20 - 124 + off];
      const dx = b[0] - a[0];
      const sag = 0.000075 * dx * dx;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, b[0], b[1]);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Station drawn in local coordinates, then shifted right into the crop window. */
export const STATION_DX = 420;

function paintTrack(ctx: Ctx, rng: Rng) {
  const strokeLine = (offset: number, color: string, width: number, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let x = -60; x <= 1680; x += 10) {
      const y = heroTrackY(x) + offset;
      if (x === -60) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  /* ---------------- side-on ballast embankment under the rail ---------------- */
  ctx.save();
  ctx.beginPath();
  for (let x = -60; x <= 1680; x += 10) {
    const y = heroTrackY(x) - 2;
    if (x === -60) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let x = 1680; x >= -60; x -= 10) ctx.lineTo(x, heroTrackY(x) + 11);
  ctx.closePath();
  const bedGrad = ctx.createLinearGradient(0, 628, 0, 772);
  bedGrad.addColorStop(0, "#cfbfa0");
  bedGrad.addColorStop(0.55, "#b5a486");
  bedGrad.addColorStop(1, "#8c7f68");
  ctx.fillStyle = bedGrad;
  ctx.fill();
  ctx.restore();

  // soft ground shadow under the embankment lip
  strokeLine(14, "rgba(18, 44, 32, 0.4)", 7, 1);
  // sunlit crest of ballast just below the rail
  strokeLine(-0.5, "#e8dabc", 3.4, 0.95);
  strokeLine(1.8, "#b8a586", 5, 0.55);

  // ballast face stones: muted broken-gravel speckle (no bright egg-like pebbles)
  const stones = ["#a99b82", "#b6a68c", "#c2b296", "#94866f", "#8b7d66", "#cfc0a4", "#7a6d59"];
  for (let x = -50; x <= 1670; x += 1.9) {
    const ry = heroTrackY(x);
    for (let k = 0; k < 3; k++) {
      const dy = range(rng, 1.2, 11);
      const fade = 1 - (dy - 1.2) / 11;
      dab(
        ctx,
        x + range(rng, -1.2, 1.2),
        ry + dy,
        range(rng, 0.75, 1.85) * (0.75 + fade * 0.4),
        pick(rng, stones),
        range(rng, 0.3, 0.62),
        1,
        rng() * 6,
        range(rng, 1.15, 1.5),
      );
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = range(rng, -40, 1660);
    const ry = heroTrackY(x);
    dab(
      ctx,
      x,
      ry + range(rng, 2.5, 10.5),
      range(rng, 1.5, 2.6),
      pick(rng, ["#94866f", "#8b7d66", "#a99b82", "#7a6d59"]),
      range(rng, 0.42, 0.64),
      1,
      rng() * 6,
      1.35,
    );
  }

  /* ---------------- sleepers seen end-on, mostly tucked under the rail ---------------- */
  for (let x = -48; x <= 1668; x += 12.5) {
    const y = heroTrackY(x);
    const slope = (heroTrackY(x + 4) - heroTrackY(x - 4)) / 8;
    const tilt = slope * 4;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(38, 30, 24, 0.55)";
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(x - 0.4, y + 1.8);
    ctx.lineTo(x - 0.4 + tilt * 0.3, y + 6.4);
    ctx.stroke();
    ctx.strokeStyle = pick(rng, ["#6f533c", "#7d5f44", "#86664a", "#5f4734", "#96755a"]);
    ctx.lineWidth = range(rng, 3.8, 4.6);
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    ctx.lineTo(x + tilt * 0.25, y + range(rng, 4.6, 5.8));
    ctx.stroke();
    ctx.strokeStyle = "rgba(226, 194, 140, 0.55)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x - 1.6, y + 1.4);
    ctx.lineTo(x + 1.6, y + 1.4);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------------- rails in side view: near rail proud, far rail peeking above ---------------- */
  // far rail: narrow line of metal just above the near rail
  strokeLine(-2.4, "rgba(40, 36, 33, 0.9)", 2.4);
  strokeLine(-2.7, "rgba(150, 140, 125, 0.65)", 1.1);
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(246, 238, 220, 0.55)";
  ctx.lineWidth = 0.9;
  let fx = -30;
  while (fx < 1650) {
    const len = range(rng, 20, 90);
    const x2 = Math.min(1650, fx + len);
    ctx.globalAlpha = range(rng, 0.35, 0.7);
    ctx.beginPath();
    for (let x = fx; x <= x2; x += 8) {
      const y = heroTrackY(x) - 3.1;
      if (x === fx) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    fx = x2 + range(rng, 12, 34);
  }
  ctx.restore();

  // near rail: shadow on the ballast, dark web, steel head, broken glint
  strokeLine(2.3, "rgba(20, 17, 14, 0.55)", 4.8);
  strokeLine(0.4, "#39342f", 3.8);
  strokeLine(0, "#7b7165", 2.3);
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#f6eedc";
  ctx.lineWidth = 1.25;
  let gx = -40;
  while (gx < 1660) {
    const len = range(rng, 24, 132);
    const x2 = Math.min(1660, gx + len);
    ctx.globalAlpha = range(rng, 0.55, 0.96);
    ctx.beginPath();
    for (let x = gx; x <= x2; x += 8) {
      const y = heroTrackY(x) - 0.9;
      if (x === gx) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    gx = x2 + range(rng, 8, 28);
  }
  ctx.restore();

  // fishplated joints on the near rail
  for (let jx = 130; jx < 1650; jx += 186) {
    const y = heroTrackY(jx);
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(70, 42, 28, 0.62)";
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(jx - 11, y + 0.6);
    ctx.lineTo(jx + 11, y + 0.6);
    ctx.stroke();
    ctx.strokeStyle = "#2b2723";
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(jx - 9, y + 0.6);
    ctx.lineTo(jx + 9, y + 0.6);
    ctx.stroke();
    ctx.fillStyle = "#c7bcab";
    for (const dx of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.arc(jx + dx, y + 0.6, 1.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------------- lineside: approach fence, semaphore, mile post ---------------- */
  // weathered fence on the far side of the line, left of the station
  const fencePosts: [number, number][] = [];
  for (let x = 694; x <= 896; x += 38) {
    const base = heroTrackY(x) - 17;
    const top = base - 27;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#4a3626";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(x, base + 2);
    ctx.lineTo(x, top);
    ctx.stroke();
    ctx.strokeStyle = "#a17952";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 1, base);
    ctx.lineTo(x - 1, top + 1);
    ctx.stroke();
    ctx.fillStyle = "#8d6746";
    ctx.beginPath();
    ctx.arc(x, top - 1.5, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    fencePosts.push([x, top]);
  }
  ctx.save();
  ctx.lineCap = "round";
  for (const [off, color] of [
    [8, "#6f5138"],
    [18, "#7d5c40"],
  ] as [number, string][]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let x = 684; x <= 906; x += 10) {
      const y = heroTrackY(x) - 17 - off;
      if (x === 694) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(224, 190, 146, 0.4)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let x = 684; x <= 906; x += 10) {
      const y = heroTrackY(x) - 17 - off - 1.2;
      if (x === 694) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // semaphore signal before the station
  {
    const sx = 920;
    const base = heroTrackY(sx) - 20;
    const top = base - 98;
    ctx.save();
    ctx.lineCap = "round";
    // post
    ctx.strokeStyle = "#4c4238";
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(sx, base);
    ctx.lineTo(sx, top);
    ctx.stroke();
    ctx.strokeStyle = "rgba(206, 186, 156, 0.55)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx - 1.5, base - 2);
    ctx.lineTo(sx - 1.5, top + 2);
    ctx.stroke();
    // ladder rungs
    ctx.strokeStyle = "rgba(60, 50, 40, 0.6)";
    ctx.lineWidth = 1.1;
    for (let ly = base - 14; ly > top + 26; ly -= 9) {
      ctx.beginPath();
      ctx.moveTo(sx - 5, ly);
      ctx.lineTo(sx, ly - 2);
      ctx.stroke();
    }
    // finial
    ctx.fillStyle = "#3f372f";
    ctx.beginPath();
    ctx.arc(sx, top - 3, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // arm (red with cream stripe), drooping at "caution"
    ctx.save();
    ctx.translate(sx, top + 16);
    ctx.rotate(-0.38);
    ctx.fillStyle = "#c2503a";
    ctx.beginPath();
    ctx.roundRect(-31, -4.4, 31, 8.8, 2.5);
    ctx.fill();
    ctx.fillStyle = "#f4e7cb";
    ctx.fillRect(-20, -4.4, 6.5, 8.8);
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.fillRect(-31, -4.4, 31, 1.6);
    ctx.restore();
    ctx.fillStyle = "#3f372f";
    ctx.beginPath();
    ctx.arc(sx, top + 16, 2.6, 0, Math.PI * 2);
    ctx.fill();
    // spectacle + lamp
    ctx.fillStyle = "#2f2c28";
    ctx.beginPath();
    ctx.roundRect(sx + 2, top + 20, 11, 14, 3);
    ctx.fill();
    ctx.fillStyle = "#ffe5a4";
    ctx.beginPath();
    ctx.arc(sx + 8, top + 27, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 229, 164, 0.28)";
    ctx.beginPath();
    ctx.arc(sx + 8, top + 27, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // small white mile post on the near shoulder
  {
    const mx = 486;
    const my = heroTrackY(mx) + 16;
    ctx.save();
    ctx.fillStyle = "rgba(28, 46, 34, 0.35)";
    ctx.beginPath();
    ctx.ellipse(mx + 3, my + 2, 9, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f1e9d6";
    ctx.beginPath();
    ctx.roundRect(mx - 4.5, my - 20, 9, 22, 3);
    ctx.fill();
    ctx.fillStyle = "rgba(120, 104, 82, 0.55)";
    ctx.fillRect(mx - 4.5, my - 20, 3, 22);
    ctx.fillStyle = "#5c5040";
    ctx.fillRect(mx - 3, my - 14, 6, 1.4);
    ctx.fillRect(mx - 2, my - 10, 4, 5);
    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.fillRect(mx - 1.5, my - 19, 4, 16);
    ctx.restore();
  }

  /* ---------------- lush grass verge hugging the foot of the embankment ---------------- */
  strokeLine(15, "rgba(22, 56, 42, 0.35)", 8, 1);
  const vergeLight = ["#d3e78c", "#c2dd7f", "#aed274", "#9bc66c"];
  const vergeMid = ["#7fb067", "#6da264", "#5c9563", "#4e8860"];
  const vergeDark = ["#2f6d63", "#39796a", "#27635f", "#235a5c"];

  // short grass creeping down the ballast face
  for (let i = 0; i < 320; i++) {
    const x = range(rng, -40, 1655);
    const y = heroTrackY(x) + range(rng, 9.5, 16);
    blade(
      ctx,
      x,
      y,
      range(rng, 4.5, 10),
      range(rng, 0.4, 4.6),
      pick(rng, ["#6da264", "#7fb067", "#5c9563", "#9bc66c", "#4e8860"]),
      range(rng, 1.0, 1.8),
      range(rng, 0.45, 0.8),
    );
  }

  // tall fine grass from the foot of the bank, darker and wetter at the base
  for (let i = 0; i < 820; i++) {
    const x = range(rng, -40, 1655);
    const d = rng();
    const y = heroTrackY(x) + 12 + d * 15;
    const swath = Math.sin(x * 0.021 + d * 2.6) * 0.5 + 0.5;
    let color: string;
    if (d < 0.34) {
      color = swath > 0.62 ? pick(rng, vergeLight) : pick(rng, vergeMid);
    } else if (d < 0.72) {
      color = swath > 0.66 ? pick(rng, vergeLight) : swath < 0.28 ? pick(rng, vergeDark) : pick(rng, vergeMid);
    } else {
      color = swath > 0.6 ? pick(rng, vergeMid) : pick(rng, vergeDark);
    }
    blade(
      ctx,
      x,
      y,
      range(rng, 8, 14) + d * 9,
      range(rng, 0.8, 5.8),
      color,
      range(rng, 1.1, 2.0),
      range(rng, 0.5, 0.88),
    );
  }

  // fan-shaped clumps every so often, same language as the foreground meadow
  for (let x = -28; x < 1640; x += 31) {
    const jx = x + range(rng, -10, 10);
    const y = heroTrackY(jx) + range(rng, 14, 22);
    const len = range(rng, 13, 23);
    const pal = rng() < 0.55 ? vergeLight.concat(vergeMid).slice(1, 5) : vergeMid.concat(vergeDark.slice(0, 2));
    paintGrassTuft(ctx, rng, jx, y, len, Math.round(range(rng, 6, 10)), pal, rng() < 0.65);
  }

  // tiny wildflowers tucked into the verge
  const vergeDrifts: [number, string, number][] = [
    [130, "#fffaf0", 6],
    [355, "#f8e28c", 6],
    [545, "#fffaf0", 5],
    [775, "#e8654f", 6],
    [1055, "#fffaf0", 6],
    [1280, "#f8e28c", 5],
    [1495, "#f4a58c", 5],
  ];
  for (const [cx, color, n] of vergeDrifts) {
    for (let k = 0; k < n; k++) {
      const fx = cx + range(rng, -46, 46);
      const fy = heroTrackY(fx) + range(rng, 11, 18);
      paintFlower(ctx, rng, fx, fy, range(rng, 2.3, 3.0), rng() < 0.82 ? color : pick(rng, ["#fffaf0", "#f8e28c", "#f4a58c"]));
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Foreground meadow                                                  */
/* ------------------------------------------------------------------ */

export function paintFlower(ctx: Ctx, rng: Rng, x: number, y: number, size: number, color: string) {
  const stemLen = size * 2.5;
  blade(ctx, x, y + stemLen, stemLen, range(rng, 0, 7), pick(rng, ["#2f6647", "#3d7a52", "#4c8a5b"]), range(rng, 1.3, 2), 0.9);
  // small leaves on the stem
  for (let k = 0; k < 2; k++) {
    const ly = y + range(rng, 0.9, 1.9) * size;
    dab(
      ctx,
      x + range(rng, -1.2, 1.2) * size,
      ly,
      size * 0.8,
      pick(rng, ["#3d7a52", "#4c8a5b", "#2f6647"]),
      0.85,
      2,
      range(rng, 0.4, 1.1) + (k === 0 ? -0.5 : 0.5),
      1.15,
    );
  }
  const poppy = color === "#e8654f";
  const petals = poppy ? 4 : 7;
  const rot = rng() * Math.PI * 2;
  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * Math.PI * 2;
    dab(
      ctx,
      x + Math.cos(a) * size * (poppy ? 0.72 : 1.0),
      y + Math.sin(a) * size * (poppy ? 0.6 : 0.86),
      size * (poppy ? 0.62 : 0.44),
      color,
      range(rng, 0.86, 0.98),
      2,
      a,
      poppy ? 1.35 : 1.8,
    );
  }
  // soft upper-left petal light
  dab(ctx, x - size * 0.2, y - size * 0.18, size * 0.34, "#fffdf4", 0.35, 0, 0, 1.15);
  if (poppy) {
    dab(ctx, x, y, size * 0.36, "#3d2a22", 0.95, 0);
    dab(ctx, x - size * 0.08, y - size * 0.08, size * 0.14, "#7a5a44", 0.75, 0);
  } else {
    dab(ctx, x, y, size * 0.38, "#f2c24e", 0.96, 0);
    dab(ctx, x - size * 0.08, y - size * 0.08, size * 0.19, "#fbe28e", 0.85, 0);
    for (let i = 0; i < 4; i++) {
      const a = rot + i * 1.6;
      dab(ctx, x + Math.cos(a) * size * 0.22, y + Math.sin(a) * size * 0.18, size * 0.09, "#c98b35", 0.7, 0);
    }
  }
}

/** A fan-shaped grass tuft: back blades darker and shorter, front blades longer with a sunlit tip. */
export function paintGrassTuft(
  ctx: Ctx,
  rng: Rng,
  x: number,
  y: number,
  len: number,
  blades: number,
  palette: string[],
  rim = true,
) {
  const leanBase = range(rng, 5, 16);
  for (let pass = 0; pass < 2; pass++) {
    const count = pass === 0 ? Math.round(blades * 0.55) : blades;
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const spread = (t - 0.5) * 2;
      const bx = x + range(rng, -6, 6) + spread * 4;
      const lenMul = (pass === 0 ? range(rng, 0.55, 0.82) : range(rng, 0.78, 1.14)) * (1 - Math.abs(spread) * 0.2);
      const lean = leanBase + spread * len * range(rng, 0.45, 0.72);
      const color = pass === 0 ? pick(rng, palette.slice(0, Math.max(2, palette.length - 2))) : pick(rng, palette);
      blade(
        ctx,
        bx,
        y + range(rng, -3, 4),
        len * lenMul,
        lean,
        color,
        range(rng, 1.5, pass === 0 ? 2.4 : 2.9),
        pass === 0 ? range(rng, 0.6, 0.8) : range(rng, 0.78, 0.97),
      );
    }
  }
  if (rim && rng() < 0.6) {
    blade(
      ctx,
      x + range(rng, -4, 4),
      y,
      len * range(rng, 0.85, 1.06),
      leanBase + range(rng, 1, 11),
      "#d6e796",
      range(rng, 1.2, 1.8),
      0.78,
    );
  }
}

export function paintRock(ctx: Ctx, rng: Rng, x: number, y: number, r: number) {
  ctx.fillStyle = "rgba(18, 40, 30, 0.4)";
  ctx.beginPath();
  ctx.ellipse(x + r * 0.25, y + r * 0.35, r * 1.25, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, "#b7b19f");
  g.addColorStop(0.55, "#8a8778");
  g.addColorStop(1, "#56584f");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - r, y + r * 0.32);
  ctx.bezierCurveTo(x - r * 1.05, y - r * 0.2, x - r * 0.45, y - r * 0.8, x + r * 0.08, y - r * 0.78);
  ctx.bezierCurveTo(x + r * 0.65, y - r * 0.76, x + r * 1.05, y - r * 0.22, x + r, y + r * 0.34);
  ctx.closePath();
  ctx.fill();
  curve(ctx, [[x - r * 0.72, y - r * 0.34], [x - r * 0.15, y - r * 0.68], [x + r * 0.36, y - r * 0.62]], "#e7dfc7", 1.8, 0.55);
  curve(ctx, [[x + r * 0.1, y - r * 0.2], [x + r * 0.34, y + r * 0.05]], "#4c4d45", 1.2, 0.45);
  for (let i = 0; i < 7; i++) {
    dab(
      ctx,
      x + range(rng, -r * 0.7, r * 0.5),
      y + range(rng, -r * 0.1, r * 0.3),
      range(rng, 2.4, 5),
      pick(rng, ["#4f8a70", "#6aa27c", "#3f7a6a"]),
      range(rng, 0.5, 0.8),
      2,
      rng() * Math.PI,
      1.5,
    );
  }
}

function paintForeground(ctx: Ctx, rng: Rng) {
  const gF = ctx.createLinearGradient(0, 760, 0, 930);
  gF.addColorStop(0, "#9eca73");
  gF.addColorStop(0.28, "#7fb267");
  gF.addColorStop(0.55, "#5b9963");
  gF.addColorStop(0.78, "#38776e");
  gF.addColorStop(1, "#265e69");
  fillBelow(ctx, HILL_FRONT, gF);

  // everything below is clipped to the foreground meadow so nothing bleeds up into the sky
  ctx.save();
  ctx.beginPath();
  smoothPath(ctx, HILL_FRONT);
  ctx.lineTo(HILL_FRONT[HILL_FRONT.length - 1][0], 950);
  ctx.lineTo(HILL_FRONT[0][0], 950);
  ctx.closePath();
  ctx.clip();

  /* ---------------- sunlit crest: dense short strokes on the silhouette edge ---------------- */
  for (let x = -20; x < 1640; x += 1.7) {
    const top = crestY(HILL_FRONT, x);
    for (let k = 0; k < 2; k++) {
      blade(
        ctx,
        x + range(rng, -1, 1),
        top + range(rng, 2, 14),
        range(rng, 5, 11),
        range(rng, 0.4, 4.2),
        pick(rng, ["#e3f0a4", "#d3e78d", "#c2dd7f", "#eaf3b4", "#b6d678"]),
        range(rng, 1.2, 2.0),
        range(rng, 0.55, 0.88),
      );
    }
    if (rng() < 0.5) {
      blade(
        ctx,
        x,
        top + range(rng, 14, 30),
        range(rng, 7, 14),
        range(rng, 1, 5),
        pick(rng, ["#6aa865", "#4f9169", "#7fb26c", "#5b9966"]),
        range(rng, 1.3, 2.2),
        range(rng, 0.45, 0.75),
      );
    }
  }

  /* ---------------- wind-combed grass waves (thin strokes, no blobs) ---------------- */
  for (let band = 0; band < 7; band++) {
    const baseY = 778 + band * 21;
    const lightBand = band % 2 === 0;
    const pal = lightBand
      ? ["#c9e085", "#dceb98", "#b3d67c", "#e6f1ad"]
      : ["#2f716f", "#3b8074", "#27666b", "#4a8d74"];
    for (let i = 0; i < 150; i++) {
      const x = range(rng, -40, 1640);
      const wave = Math.sin(x * 0.0085 + band * 1.6) * 12 + Math.sin(x * 0.021 - band * 0.9) * 5;
      const top = crestY(HILL_FRONT, x);
      const y = Math.max(top + 3, baseY + wave + range(rng, -7, 7));
      const depth = (y - top) / Math.max(1, 930 - top);
      const len = range(rng, 16, 34) * (0.72 + depth * 0.5);
      const col = lightBand
        ? pick(rng, depth < 0.55 ? pal : ["#8fbd6c", "#7cae68", "#6aa265", "#b3d67c"])
        : pick(rng, depth < 0.5 ? ["#4f9169", "#5b9966", "#3f8274", ...pal] : pal);
      blade(ctx, x, y, len, range(rng, 2.6, 11), col, range(rng, 1.1, 2.2), range(rng, 0.22, 0.46));
    }
  }
  // deep blue-teal wash toward the bottom, built from long dark strokes instead of oval dabs
  for (let i = 0; i < 240; i++) {
    const x = range(rng, -20, 1620);
    const top = crestY(HILL_FRONT, x);
    const y = Math.min(928, top + range(rng, 60, 150));
    blade(
      ctx,
      x,
      y,
      range(rng, 18, 34),
      range(rng, 3, 10),
      pick(rng, ["#1a505c", "#1f5a63", "#236168", "#174852"]),
      range(rng, 1.6, 3.0),
      range(rng, 0.16, 0.32),
    );
  }

  /* ---------------- fine combed grass strokes ---------------- */
  const fineLights = ["#dcea92", "#cfe181", "#bdd773", "#a9cd6d"];
  const fineMids = ["#8fbd6c", "#7cae68", "#6aa265", "#5b9866"];
  const fineShadows = ["#3f8274", "#34766f", "#2c6f6e", "#28656b", "#215a64"];
  for (let i = 0; i < 1600; i++) {
    const x = range(rng, -20, 1620);
    const top = crestY(HILL_FRONT, x);
    const y = top + 2 + rng() * (930 - top);
    const depth = (y - top) / (930 - top);
    const swath =
      Math.sin(x * 0.011 + y * 0.02) * 0.55 + Math.sin(x * 0.024 - y * 0.014 + 1.3) * 0.45;
    let color: string;
    if (depth < 0.42) {
      color = swath > -0.15 ? pick(rng, fineLights) : pick(rng, fineMids);
    } else if (depth < 0.7) {
      color =
        swath > 0.1
          ? pick(rng, fineMids)
          : swath < -0.3
            ? pick(rng, fineShadows)
            : pick(rng, ["#7cae68", "#6aa265", "#5b9866", "#4c8f79"]);
    } else {
      color = swath > 0.25 ? pick(rng, ["#4c8f79", "#5d9c7d"]) : pick(rng, fineShadows);
    }
    blade(
      ctx,
      x,
      y,
      range(rng, 5, 12) + depth * range(rng, 0, 7),
      range(rng, 0.4, 6.5),
      color,
      range(rng, 1.1, 2.1),
      range(rng, 0.4, 0.82),
    );
  }

  /* ---------------- grass tufts, following the hill crest ---------------- */
  const farGreens = ["#6aa865", "#82b76b", "#99c675", "#b0d27f", "#c8dd8c", "#dbe993"];
  const nearGreens = ["#26646a", "#2c6f6e", "#34786f", "#3d7f6e", "#4c8d70", "#5d9c70"];
  const tufts: { x: number; y: number; depth: number }[] = [];
  for (let i = 0; i < 96; i++) {
    const x = range(rng, -30, 1630);
    const top = crestY(HILL_FRONT, x);
    const y = range(rng, top + 4, 912);
    tufts.push({ x, y, depth: smooth(760, 900, y) });
  }
  tufts.sort((a, b) => a.y - b.y);
  for (const t of tufts) {
    const len = range(rng, 20, 34) * (0.7 + t.depth * 0.82);
    const pal =
      t.depth < 0.36 ? farGreens : t.depth < 0.7 ? farGreens.slice(1).concat(nearGreens.slice(2)) : nearGreens;
    paintGrassTuft(ctx, rng, t.x, t.y, len, Math.round(range(rng, 7, 12)), pal, t.depth > 0.22);
  }

  // mid-field clumps so the slope between crest and foreground has grass texture
  for (let i = 0; i < 30; i++) {
    const x = range(rng, -20, 1620);
    const top = crestY(HILL_FRONT, x);
    const y = Math.min(905, top + range(rng, 20, 70));
    const depth = smooth(760, 900, y);
    const len = range(rng, 14, 24) * (0.7 + depth * 0.7);
    paintGrassTuft(
      ctx,
      rng,
      x,
      y,
      len,
      Math.round(range(rng, 6, 10)),
      depth < 0.45 ? farGreens : farGreens.slice(2).concat(nearGreens.slice(2)),
      depth > 0.3,
    );
  }

  // darker, taller tufts framing the bottom corners
  const edgeTufts: [number, number][] = [];
  for (let i = 0; i < 16; i++) edgeTufts.push([range(rng, -30, 250), range(rng, 902, 928)]);
  for (let i = 0; i < 18; i++) edgeTufts.push([range(rng, 1350, 1640), range(rng, 900, 928)]);
  for (let i = 0; i < 10; i++) edgeTufts.push([range(rng, 300, 1320), range(rng, 916, 934)]);
  for (const [x, y] of edgeTufts) {
    paintGrassTuft(ctx, rng, x, y, range(rng, 52, 108), Math.round(range(rng, 8, 13)), nearGreens, rng() < 0.4);
  }

  /* ---------------- wildflower drifts on the meadow slope ---------------- */
  const drifts: [number, number, string, number][] = [
    [180, 14, "#fffaf0", 8],
    [255, 34, "#fffaf0", 6],
    [430, 16, "#f8e28c", 7],
    [505, 38, "#f8e28c", 6],
    [650, 10, "#e8654f", 7],
    [720, 34, "#e8654f", 6],
    [880, 12, "#f4a58c", 8],
    [955, 36, "#f4a58c", 6],
    [1100, 10, "#fffaf0", 7],
    [1170, 30, "#f8e28c", 6],
    [1320, 12, "#e8654f", 6],
    [1390, 34, "#f4a58c", 6],
    [1490, 12, "#fffaf0", 7],
    [600, 54, "#fffaf0", 7],
    [1020, 54, "#f8e28c", 7],
    [800, 48, "#fffaf0", 6],
    [560, 24, "#f8e28c", 5],
    [1240, 20, "#fffaf0", 6],
    [350, 28, "#f4a58c", 5],
    [1420, 50, "#fffaf0", 5],
	];
  const flowerSpots: [number, number, number, string][] = [];
  for (const [px, off, color, n] of drifts) {
    for (let k = 0; k < n; k++) {
      const fx = px + range(rng, -62, 62);
      const fy = Math.min(908, crestY(HILL_FRONT, fx) + off + range(rng, -12, 14));
      const depth = smooth(760, 900, fy);
      const size = range(rng, 3.3, 5.2) * (0.9 + depth * 0.68);
      const c = rng() < 0.84 ? color : pick(rng, ["#fffaf0", "#f8e28c", "#f4a58c", "#e8654f"]);
      flowerSpots.push([fx, fy, size, c]);
    }
  }
  for (let i = 0; i < 16; i++) {
    const fx = range(rng, 30, 1580);
    const fy = Math.min(900, crestY(HILL_FRONT, fx) + range(rng, 14, 72));
    flowerSpots.push([fx, fy, range(rng, 2.9, 3.6), pick(rng, ["#fffaf0", "#f8e28c", "#f4a58c"])]);
  }
  flowerSpots.sort((a, b) => a[1] - b[1]);
  for (const [fx, fy, size, color] of flowerSpots) paintFlower(ctx, rng, fx, fy, size, color);

  // grass blades in front of the flowers to nestle them in
  for (let i = 0; i < 120; i++) {
    const x = range(rng, -10, 1610);
    const y = Math.min(924, crestY(HILL_FRONT, x) + range(rng, 22, 118));
    const depth = smooth(770, 910, y);
    blade(
      ctx,
      x,
      y,
      range(rng, 12, 24) * (0.7 + depth * 0.7),
      range(rng, 2, 12),
      pick(rng, depth < 0.5 ? farGreens : nearGreens),
      range(rng, 1.4, 2.4),
      range(rng, 0.7, 0.92),
    );
  }

  /* ---------------- mossy stones ---------------- */
  for (const [rx, off, rr] of [
    [646, 36, 10],
    [1218, 48, 12],
    [350, 50, 15],
    [1516, 30, 11],
    [858, 58, 15],
  ] as [number, number, number][]) {
    paintRock(ctx, rng, rx, crestY(HILL_FRONT, rx) + off, rr);
  }

  // grass seed heads catching the light (thin upstrokes with a slender grain tip)
  for (let i = 0; i < 46; i++) {
    const x = range(rng, -10, 1610);
    const top = crestY(HILL_FRONT, x);
    const y = Math.min(904, top + range(rng, 18, 95));
    const lean = range(rng, 1.5, 6);
    const h = range(rng, 8, 14);
    blade(ctx, x, y, h, lean, pick(rng, ["#c9e085", "#b6d678", "#9bc66c", "#d9e99a"]), range(rng, 0.9, 1.4), 0.6);
    if (rng() < 0.6) {
      dab(
        ctx,
        x + lean,
        y - h,
        range(rng, 1.2, 1.9),
        pick(rng, ["#f6ecd0", "#e9d9a4", "#fff6df"]),
        0.8,
        2,
        1.15,
        1.7,
      );
    }
  }
  ctx.restore();

  /* ---------------- backlit grass fringe along the crest silhouette ---------------- */
  for (let x = -24; x < 1630; x += 26) {
    const jx = x + range(rng, -9, 9);
    const y = crestY(HILL_FRONT, jx) + range(rng, 1, 5);
    const len = range(rng, 24, 44);
    paintGrassTuft(ctx, rng, jx, y, len, Math.round(range(rng, 5, 9)), farGreens.concat(["#c8de96", "#dcebaa"]), true);
    if (rng() < 0.34) {
      // a few horizon blossoms catching the sun
      const fy = y - range(rng, 10, 24);
      paintFlower(
        ctx,
        rng,
        jx + range(rng, -10, 10),
        fy,
        range(rng, 2.6, 3.8),
        pick(rng, ["#fffaf0", "#fffaf0", "#f8e28c", "#f4a58c"]),
      );
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Light, colour grade and canvas tooth (applied on the land canvas)  */
/* ------------------------------------------------------------------ */

export function paintHeroGrade(ctx: Ctx, opts?: { sun?: boolean }) {
  if (opts?.sun !== false) {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const bloom = ctx.createRadialGradient(SUN.x, SUN.y, 0, SUN.x, SUN.y, 520);
  bloom.addColorStop(0, "rgba(255,247,220,0.36)");
  bloom.addColorStop(0.25, "rgba(255,238,190,0.18)");
  bloom.addColorStop(1, "rgba(255,238,190,0)");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, 1000, 900);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const shafts: [number, number, number][] = [
    [520, 640, 0.1],
    [760, 560, 0.08],
    [1030, 460, 0.055],
  ];
  for (const [dx, dy, a] of shafts) {
    const sg = ctx.createLinearGradient(SUN.x, SUN.y, SUN.x + dx, SUN.y + dy);
    sg.addColorStop(0, `rgba(255,246,212,${a})`);
    sg.addColorStop(1, "rgba(255,246,212,0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(SUN.x - 6, SUN.y - 6);
    ctx.lineTo(SUN.x + dx * 0.42, SUN.y + dy * 0.56);
    ctx.lineTo(SUN.x + dx * 0.36 + 70, SUN.y + dy * 0.56 + 36);
    ctx.lineTo(SUN.x + 8, SUN.y + 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  }

  const cool = ctx.createLinearGradient(0, 0, HERO_W, HERO_H);
  cool.addColorStop(0, "rgba(20,60,90,0)");
  cool.addColorStop(0.72, "rgba(18,52,74,0)");
  cool.addColorStop(1, "rgba(14,44,62,0.2)");
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, HERO_W, HERO_H);

  const vg = ctx.createRadialGradient(HERO_W * 0.45, HERO_H * 0.42, HERO_H * 0.35, HERO_W * 0.5, HERO_H * 0.5, HERO_W * 0.78);
  vg.addColorStop(0, "rgba(10,26,20,0)");
  vg.addColorStop(0.7, "rgba(10,26,20,0.1)");
  vg.addColorStop(1, "rgba(10,26,20,0.34)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, HERO_W, HERO_H);
}

/* ------------------------------------------------------------------ */
/*  Entry point for the landscape layer                                */
/* ------------------------------------------------------------------ */

export function paintHeroLand(ctx: Ctx, opts?: { foreground?: boolean }) {
  const rng = mulberry(7151);
  ctx.clearRect(0, 0, HERO_W, HERO_H);

  paintHills(ctx, rng);

  // small trees along the railway: a far grove on the left hill, a few nearer the line
  for (const [tx, ty, tr, dark] of [
    [64, 606, 30, true],
    [150, 604, 24, true],
    [388, 616, 30, false],
    [520, 640, 24, true],
    [452, 676, 31, false],
    [518, 682, 25, true],
    [598, 686, 29, false],
    [646, 690, 21, true],
    [1468, 618, 34, false],
    [1540, 622, 27, true],
    [1612, 626, 22, true],
  ] as [number, number, number, boolean][]) {
    if (ty <= heroTrackY(tx)) paintTreeClump(ctx, rng, tx, ty, tr, dark);
  }
  // low shrubs scattered between the grove and the embankment
  for (const [sx, sy, sr, dark] of [
    [94, 646, 17, true],
    [286, 632, 14, true],
    [420, 662, 16, false],
    [560, 676, 12, true],
    [612, 688, 10, true],
    [1512, 664, 13, true],
    [1588, 668, 12, false],
  ] as [number, number, number, boolean][]) {
    if (sy <= heroTrackY(sx)) paintShrub(ctx, rng, sx, sy, sr, dark);
  }

  // giant camphor behind the track, dome fully inside the frame
  const treeX = 1268;
  const treeY = heroTrackY(treeX) - 34;
  paintBigTree(ctx, rng, treeX, treeY, 1.2);

  paintPoles(ctx);
  paintTrack(ctx, rng);
  if (opts?.foreground !== false) paintForeground(ctx, rng);
}

/** Foreground meadow on its own transparent layer (fastest 2D parallax plane). */
export function paintHeroForegroundLayer(ctx: Ctx) {
  paintForegroundBase(ctx, HERO_W);
  paintForegroundChunk(ctx, -40, HERO_W + 40, 9917, 0);
}

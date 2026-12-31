import { curve, dab, mulberry, pick, range, type Ctx, type Rng } from "./engine";
import {
  CLOUD_H,
  CLOUD_W,
  FOOTHILL_H,
  FOOTHILL_Y,
  MIST_H,
  MIST_Y,
  PEAK_H,
  PEAK_Y,
  paintAlpineFoothills,
  paintAlpineMist,
  paintAlpinePeaks,
  paintGhibliCirrus,
  paintGhibliCloudBank,
  paintGhibliCumulus,
  paintGhibliSky,
  paintSky,
} from "./backdrop";

/* ------------------------------------------------------------------ */
/*  Regions along the ride: Fields → Sea → Mountain                    */
/* ------------------------------------------------------------------ */

export const VIEW_W = 1600;
export const VIEW_H = 900;
export const VIEW_CENTER_MIN = 800;
export const VIEW_CENTER_MAX = 6800;
const BLEND = 420;

export type RegionId = "fields" | "sea" | "mountain";

const BOUNDS: Record<RegionId, { start: number; end: number; ps: number; pe: number }> = {
  fields: { start: 0, end: 2900, ps: 0, pe: 2900 + BLEND },
  sea: { start: 2900, end: 5200, ps: 2900 - BLEND, pe: 5200 + BLEND },
  mountain: { start: 5200, end: 7600, ps: 5200 - BLEND, pe: VIEW_CENTER_MAX },
};

const stripW = (id: RegionId, f: number) =>
  Math.ceil(VIEW_W + (BOUNDS[id].pe - BOUNDS[id].ps) * f);

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Region weights; `shift` moves a layer group's blend earlier/later for staggered fades. */
export function regionWeights(center: number, shift = 0): Record<RegionId, number> {
  const t1 = smoothstep(BOUNDS.fields.end - BLEND, BOUNDS.fields.end + BLEND, center + shift);
  const t2 = smoothstep(BOUNDS.sea.end - BLEND, BOUNDS.sea.end + BLEND, center + shift);
  return { fields: 1 - t1, sea: t1 * (1 - t2), mountain: t2 };
}

export type StripSpec = {
  key: string;
  w: number;
  h: number;
  y: number;
  f: number;
  drift?: number;
  paint: (ctx: Ctx) => void;
};

export type CloudSpec = {
  key: string;
  f: number;
  drift: number;
  paint: (ctx: Ctx) => void;
};

export type RegionSpec = {
  id: RegionId;
  start: number;
  end: number;
  ps: number;
  pe: number;
  paintSky: (ctx: Ctx) => void;
  clouds: CloudSpec[];
  strips: StripSpec[];
};

/* ------------------------------------------------------------------ */
/*  Shared small landscape helpers                                     */
/* ------------------------------------------------------------------ */

function ridgeFill(ctx: Ctx, w: number, yAt: (x: number) => number, bottom: number, fill: CanvasGradient | string) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, bottom);
  for (let x = -40; x <= w + 40; x += 24) ctx.lineTo(x, yAt(x));
  ctx.lineTo(w + 40, bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function bush(ctx: Ctx, rng: Rng, x: number, y: number, r: number, dark: boolean) {
  const cols = dark ? ["#367056", "#44805e", "#2e644d"] : ["#4b8a60", "#5e9c6c", "#77b074"];
  dab(ctx, x + r * 0.12, y + r * 0.18, r * 1.1, "#2c5a46", 0.32, 1, rng() * 6, 1.12);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.5;
    const d = rng() * r * 0.42;
    dab(
      ctx,
      x + Math.cos(a) * d,
      y + Math.sin(a) * d * 0.75 - r * 0.12,
      r * range(rng, 0.58, 0.82),
      pick(rng, cols),
      0.9,
      1,
      rng() * 6,
      1.08,
    );
  }
  for (let i = 0; i < 3; i++) {
    dab(
      ctx,
      x - r * range(rng, 0.12, 0.42),
      y - r * range(rng, 0.22, 0.52),
      r * range(rng, 0.34, 0.52),
      pick(rng, ["#9ccb80", "#8cc078", "#b3d98f"]),
      range(rng, 0.5, 0.75),
      1,
      rng() * 6,
      1.08,
    );
  }
}

function bentPine(ctx: Ctx, rng: Rng, x: number, y: number, s: number) {
  curve(ctx, [[x, y], [x + 4 * s, y - 18 * s], [x + 15 * s, y - 34 * s]], "#5b4030", 3.2 * s, 0.95);
  curve(ctx, [[x + 6 * s, y - 22 * s], [x + 20 * s, y - 24 * s]], "#5b4030", 2 * s, 0.85);
  const pads: [number, number, number, number][] = [
    [14, -38, 30, 10],
    [26, -31, 24, 8],
    [-2, -33, 22, 8],
    [18, -45, 20, 7],
  ];
  for (const [dx, dy, rx, ry] of pads) {
    for (let i = 0; i < 3; i++) {
      dab(
        ctx,
        x + dx * s + range(rng, -6, 6) * s,
        y + dy * s + range(rng, -3, 3) * s,
        ry * s * range(rng, 1.0, 1.45),
        pick(rng, ["#2f6a52", "#3d7a5a", "#4b8a63", "#5d9b6f"]),
        0.9,
        1,
        range(rng, -0.2, 0.2),
        rx / ry,
      );
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Fields region painter                                              */
/* ------------------------------------------------------------------ */

function paintFieldSky(ctx: Ctx) {
  paintSky(
    ctx,
    VIEW_W,
    VIEW_H,
    [
      [0, "#1966b8"],
      [0.2, "#3185cf"],
      [0.42, "#5fa8df"],
      [0.58, "#93cae8"],
      [0.7, "#c9e6ea"],
      [0.82, "#eef2dc"],
      [0.92, "#faf2d4"],
      [1, "#fbecc8"],
    ],
    ["#1c68b9", "#2f82cb", "#4f9cd8", "#78b8e3", "#a3d2e9", "#cfe7ea", "#eef2dc", "#faf2d6"],
    20260801,
    [
      [0, "rgba(245,247,226,0)"],
      [0.6, "rgba(245,247,226,0.24)"],
      [1, "rgba(250,242,212,0.42)"],
    ],
  );
}

function paintFieldFar(ctx: Ctx) {
  const w = stripW("fields", 0.16);
  const h = 300;
  const rng = mulberry(3111);
  const crest = (x: number) => 78 + Math.sin(x * 0.0021 + 0.4) * 18 + Math.sin(x * 0.0053 + 1.1) * 10;
  const g = ctx.createLinearGradient(0, 40, 0, h);
  g.addColorStop(0, "#accbc5");
  g.addColorStop(0.35, "#92bfb0");
  g.addColorStop(0.7, "#78ae94");
  g.addColorStop(1, "#629b82");
  ridgeFill(ctx, w, crest, h, g);
  // soft field patchwork on the distant slopes
  for (let i = 0; i < 70; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 14, 190);
    dab(ctx, x, y, range(rng, 24, 66), pick(rng, ["#bcd6aa", "#a3ca9f", "#87b895", "#cbe0ad", "#7dae94", "#d8e5b3"]), range(rng, 0.2, 0.42), 1, range(rng, -0.12, 0.12), range(rng, 2.2, 3.8));
  }
  // hazy tree rows and hedges along the crest
  for (let x = -10; x < w + 20; x += 15) {
    const y = crest(x) + range(rng, 2, 10);
    if (rng() < 0.72) {
      dab(ctx, x, y, range(rng, 8, 16), pick(rng, ["#558476", "#618f7f", "#4c7c70", "#6f9a86"]), range(rng, 0.6, 0.86), 1, rng() * 6, 1.35);
      if (rng() < 0.5) dab(ctx, x + 6, y + 6, range(rng, 9, 17), pick(rng, ["#4b7a6c", "#5b8a78"]), 0.6, 1, rng() * 6, 1.45);
    }
  }
  // a few lone trees on the slope
  for (let i = 0; i < 22; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 22, 140);
    dab(ctx, x + 3, y + 3, range(rng, 9, 16), "#3f705f", 0.3, 1, 0, 1.2);
    dab(ctx, x, y, range(rng, 9, 17), pick(rng, ["#4c8270", "#5c927a", "#44796a"]), 0.78, 1, rng() * 6, 1.25);
  }
  // warm light wash and horizon haze
  for (let i = 0; i < 40; i++) {
    dab(ctx, range(rng, 0, w), crest(range(rng, 0, w)) + range(rng, 20, 150), range(rng, 30, 80), pick(rng, ["#e9f0cf", "#f4f2d8"]), range(rng, 0.05, 0.12), 0, 0, 3.2);
  }
}

function paintFieldMid(ctx: Ctx) {
  const w = stripW("fields", 0.26);
  const h = 320;
  const rng = mulberry(3222);
  const crest = (x: number) => 136 + Math.sin(x * 0.0027 + 0.9) * 24 + Math.sin(x * 0.0061 + 2.2) * 12;
  const g = ctx.createLinearGradient(0, 100, 0, h);
  g.addColorStop(0, "#b6d993");
  g.addColorStop(0.32, "#8fc07e");
  g.addColorStop(0.68, "#68a46e");
  g.addColorStop(1, "#4d8964");
  ridgeFill(ctx, w, crest, h, g);
  // sunlit crest strokes
  for (let x = -20; x < w + 20; x += 4.5) {
    const y = crest(x);
    if (rng() < 0.72) {
      dab(ctx, x, y + range(rng, 2, 8), range(rng, 8, 17), pick(rng, ["#d9eba6", "#cbe296", "#e3efb9"]), range(rng, 0.4, 0.75), 1, 0, 1.7);
    }
  }
  // contour bands: sunlit fields and cool hollows
  for (let i = 0; i < 60; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 16, 150);
    const light = rng() < 0.5;
    dab(ctx, x, y, range(rng, 26, 70), light ? pick(rng, ["#aed38b", "#c4dd99", "#9cc987"]) : pick(rng, ["#5c9968", "#4e8b60", "#6aa672"]), range(rng, 0.2, 0.4), 1, range(rng, -0.16, 0.16), range(rng, 2.2, 3.6));
  }
  // hedgerows hugging the contours
  for (let row = 0; row < 5; row++) {
    const base = crest(0) + 30 + row * 26;
    const col = pick(rng, ["#3d7659", "#4a8462", "#346c52"]);
    for (let x = range(rng, -20, 40); x < w; x += range(rng, 14, 30)) {
      const y = base + Math.sin(x * 0.004 + row) * 10 + range(rng, -4, 4);
      dab(ctx, x, y, range(rng, 7, 13), col, range(rng, 0.55, 0.82), 1, rng() * 6, 1.4);
    }
  }
  // bigger tree clumps
  for (let i = 0; i < 26; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 12, 135);
    bush(ctx, rng, x, y, range(rng, 12, 24), rng() < 0.45);
  }
  // tiny farm buildings with warm roofs
  for (let i = 0; i < 7; i++) {
    const x = range(rng, 40, w - 40);
    const y = crest(x) + range(rng, 24, 90);
    const bw = range(rng, 13, 20);
    const bh = range(rng, 7, 10);
    ctx.fillStyle = pick(rng, ["#f2ead4", "#e8ddc2", "#f6efdc"]);
    ctx.fillRect(x - bw / 2, y - bh, bw, bh);
    ctx.fillStyle = pick(rng, ["#b8674c", "#a5583f", "#c47a55", "#8f5b47"]);
    ctx.beginPath();
    ctx.moveTo(x - bw / 2 - 2, y - bh);
    ctx.lineTo(x - bw * 0.15, y - bh - range(rng, 6, 9));
    ctx.lineTo(x + bw * 0.15, y - bh - range(rng, 6, 9));
    ctx.lineTo(x + bw / 2 + 2, y - bh);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(70,58,44,0.5)";
    ctx.fillRect(x - bw * 0.3, y - bh * 0.5, 2.6, bh * 0.5);
  }
  // hay bales
  for (let i = 0; i < 12; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 26, 110);
    dab(ctx, x, y, range(rng, 4, 7), pick(rng, ["#e2c06a", "#d4ae58", "#f0d287"]), 0.9, 1, 0, 1.15);
    dab(ctx, x + 1.4, y + 1.6, range(rng, 3.5, 5.5), "#a9873f", 0.4, 1, 0, 1.1);
  }
  // root shadow before the near ridge
  const root = ctx.createLinearGradient(0, 240, 0, h);
  root.addColorStop(0, "rgba(38,80,60,0)");
  root.addColorStop(1, "rgba(34,72,55,0.45)");
  ctx.fillStyle = root;
  ctx.fillRect(0, 240, w, h - 240);
}

function paintFieldNear(ctx: Ctx) {
  const w = stripW("fields", 0.36);
  const h = 340;
  const rng = mulberry(3333);
  const crest = (x: number) => 186 + Math.sin(x * 0.0031 + 2.4) * 26 + Math.sin(x * 0.0073 + 0.7) * 14;
  const g = ctx.createLinearGradient(0, 140, 0, h);
  g.addColorStop(0, "#b8da90");
  g.addColorStop(0.3, "#8fc17c");
  g.addColorStop(0.64, "#69a66f");
  g.addColorStop(1, "#4c8a64");
  ridgeFill(ctx, w, crest, h, g);
  // sunlit rim
  for (let x = -20; x < w + 20; x += 3.6) {
    const y = crest(x);
    if (rng() < 0.8) {
      dab(ctx, x, y + range(rng, 2, 9), range(rng, 9, 18), pick(rng, ["#dceca8", "#cfe49a", "#e7f2bd"]), range(rng, 0.45, 0.82), 1, 0, 1.8);
    }
  }
  // grass texture and contour shadows
  for (let i = 0; i < 120; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 10, 150);
    const light = rng() < 0.5;
    dab(ctx, x, y, range(rng, 16, 44), light ? pick(rng, ["#a5cf88", "#b9d995", "#cbe2a1"]) : pick(rng, ["#4d8b62", "#5c976a", "#3f7c58"]), range(rng, 0.2, 0.42), 1, range(rng, -0.2, 0.2), range(rng, 1.8, 3.2));
  }
  // field boundaries / hedgerows
  for (let row = 0; row < 4; row++) {
    const base = crest(0) + 18 + row * 34;
    const col = pick(rng, ["#3b7457", "#47825f"]);
    for (let x = range(rng, -20, 30); x < w; x += range(rng, 18, 34)) {
      const y = base + Math.sin(x * 0.005 + row * 1.3) * 12 + range(rng, -4, 4);
      dab(ctx, x, y, range(rng, 8, 15), col, range(rng, 0.55, 0.8), 1, rng() * 6, 1.4);
    }
  }
  // tree clumps, some darker
  for (let i = 0; i < 30; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 8, 120);
    bush(ctx, rng, x, y, range(rng, 14, 30), rng() < 0.42);
  }
  // one winding path and tiny figures of fence posts
  ctx.save();
  ctx.strokeStyle = "rgba(244,234,204,0.42)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-20, crest(0) + 60);
  ctx.bezierCurveTo(w * 0.3, crest(w * 0.3) + 90, w * 0.55, crest(w * 0.55) + 34, w + 20, crest(w) + 62);
  ctx.stroke();
  ctx.restore();
  for (let x = 40; x < w; x += 46) {
    const y = crest(x) + 54;
    if (rng() < 0.6) {
      ctx.fillStyle = "rgba(92,68,48,0.75)";
      ctx.fillRect(x, y - 10, 2.2, 11);
      ctx.fillRect(x + 10, y - 9, 2.2, 10);
      ctx.fillRect(x - 1, y - 8, 14, 1.6);
    }
  }
  // wildflower flecks
  for (let i = 0; i < 70; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 6, 70);
    dab(ctx, x, y, range(rng, 1.4, 2.6), pick(rng, ["#fffaf0", "#f9e9a0", "#f6c9b0", "#fff2b8"]), range(rng, 0.55, 0.85), 2, rng() * 3, 1.3);
  }
  // root shadow
  const root = ctx.createLinearGradient(0, 270, 0, h);
  root.addColorStop(0, "rgba(36,78,58,0)");
  root.addColorStop(1, "rgba(30,68,52,0.55)");
  ctx.fillStyle = root;
  ctx.fillRect(0, 270, w, h - 270);
}

/* ------------------------------------------------------------------ */
/*  Sea region painter                                                 */
/* ------------------------------------------------------------------ */

function paintSeaSky(ctx: Ctx) {
  paintSky(
    ctx,
    VIEW_W,
    VIEW_H,
    [
      [0, "#2a72b8"],
      [0.18, "#438fc9"],
      [0.36, "#6aafd8"],
      [0.52, "#96cfe0"],
      [0.64, "#c2e3e0"],
      [0.74, "#e6f0d8"],
      [0.84, "#f9efcf"],
      [0.92, "#fbe7c0"],
      [1, "#f7dcae"],
    ],
    ["#2f77bc", "#438fc9", "#60a6d5", "#83c0de", "#a9d8e3", "#cfe8df", "#e9f0d6", "#f9efd2"],
    20260802,
    [
      [0, "rgba(252,240,208,0)"],
      [0.55, "rgba(252,240,208,0.25)"],
      [1, "rgba(253,236,200,0.5)"],
    ],
  );
}

function paintSeaIslands(ctx: Ctx) {
  const baseY = 164;
  const islands: [number, number, number, number][] = [
    // cx, halfW, height, seed
    [250, 215, 42, 401],
    [690, 135, 26, 402],
    [1180, 255, 54, 403],
    [1660, 155, 32, 404],
    [1900, 110, 20, 405],
  ];
  for (const [cx, hw, ih, seed] of islands) {
    const r = mulberry(seed);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - hw, baseY + 6);
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = cx - hw + 2 * hw * t;
      const envelope = Math.pow(Math.sin(Math.PI * t), 0.72);
      const top = baseY - ih * envelope * (0.82 + 0.18 * Math.sin(t * 13 + seed));
      ctx.lineTo(x + range(r, -6, 6), top + range(r, -3, 3));
    }
    ctx.lineTo(cx + hw, baseY + 6);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, baseY - ih, 0, baseY);
    g.addColorStop(0, "rgba(150,188,186,0.92)");
    g.addColorStop(0.6, "rgba(139,177,178,0.9)");
    g.addColorStop(1, "rgba(160,194,190,0.86)");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    // hazy tree texture on top
    for (let i = 0; i < 30; i++) {
      const x = cx + range(r, -hw * 0.8, hw * 0.8);
      const y = baseY - ih * range(r, 0.15, 0.85);
      dab(ctx, x, y, range(r, 5, 13), pick(r, ["#6f9c94", "#7faa9d", "#5f8f8a", "#94b9a8"]), range(r, 0.35, 0.6), 1, r() * 6, 1.3);
    }
    // sunlit crest
    for (let i = 0; i < 10; i++) {
      const x = cx + range(r, -hw * 0.5, 0.15 * hw);
      const y = baseY - ih * range(r, 0.55, 0.9);
      dab(ctx, x, y, range(r, 5, 11), "rgba(214,228,205,0.55)", range(r, 0.4, 0.7), 1, 0, 1.8);
    }
    ctx.restore();
    // tiny lighthouse on the largest island
    if (seed === 403) {
      const lx = cx - 38;
      const ly = baseY - ih * 0.88;
      ctx.fillStyle = "#f4efe2";
      ctx.beginPath();
      ctx.moveTo(lx - 3, ly);
      ctx.lineTo(lx - 2, ly - 19);
      ctx.lineTo(lx + 2, ly - 19);
      ctx.lineTo(lx + 3, ly);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#c55a48";
      ctx.fillRect(lx - 2.4, ly - 17, 4.8, 3.4);
      ctx.fillStyle = "#5c4c44";
      ctx.beginPath();
      ctx.moveTo(lx - 3.4, ly - 19);
      ctx.lineTo(lx, ly - 25);
      ctx.lineTo(lx + 3.4, ly - 19);
      ctx.closePath();
      ctx.fill();
      dab(ctx, lx, ly - 21.5, 2.6, "#ffefb0", 0.95, 0);
    }
  }
  // a tiny distant sailboat
  const bx = 845;
  const by = baseY - 2;
  ctx.fillStyle = "#6d6a62";
  ctx.beginPath();
  ctx.moveTo(bx - 10, by);
  ctx.lineTo(bx + 10, by);
  ctx.lineTo(bx + 7, by + 3.4);
  ctx.lineTo(bx - 7, by + 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fbf8ee";
  ctx.beginPath();
  ctx.moveTo(bx, by - 2);
  ctx.lineTo(bx, by - 20);
  ctx.lineTo(bx + 11, by - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(214,205,188,0.85)";
  ctx.beginPath();
  ctx.moveTo(bx - 1.6, by - 3);
  ctx.lineTo(bx - 1.6, by - 15);
  ctx.lineTo(bx - 8, by - 4);
  ctx.closePath();
  ctx.fill();
}

function paintSeaWater(ctx: Ctx) {
  const w = stripW("sea", 0.2);
  const h = 176;
  const rng = mulberry(4222);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#c6e4e5");
  g.addColorStop(0.08, "#9ed2df");
  g.addColorStop(0.28, "#69b0cf");
  g.addColorStop(0.58, "#418cb4");
  g.addColorStop(0.84, "#2f76a0");
  g.addColorStop(1, "#286790");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // crisp horizon line
  ctx.fillStyle = "rgba(248,252,246,0.85)";
  ctx.fillRect(0, 0, w, 2.2);
  // horizontal swell bands and ripple strokes
  for (let i = 0; i < 110; i++) {
    const y = range(rng, 6, h - 16);
    const x = range(rng, -30, w);
    const len = range(rng, 18, 70) * (0.5 + y / h);
    const col = rng() < 0.5 ? pick(rng, ["#d9eff2", "#bfe2ea", "#eaf6f4"]) : pick(rng, ["#2b6c94", "#357fa8", "#235f86"]);
    curve(ctx, [[x, y], [x + len * 0.5, y + range(rng, -2, 2)], [x + len, y + range(rng, -3, 3)]], col, range(rng, 1.1, 3), range(rng, 0.25, 0.58));
  }
  // soft cloud reflections near the horizon
  for (let i = 0; i < 16; i++) {
    const x = range(rng, 0, w);
    dab(ctx, x, range(rng, 8, 34), range(rng, 30, 70), pick(rng, ["#eaf5f2", "#f7f8ee", "#d7ecee"]), range(rng, 0.16, 0.34), 1, 0, range(rng, 2.4, 3.8));
  }
  // sun glitter path (broad shimmering patch + scattered sparkles)
  const gx = w * 0.36;
  for (let i = 0; i < 110; i++) {
    const t = Math.pow(rng(), 1.5);
    const y = 4 + t * (h - 30);
    const spread = 34 + t * 190;
    const x = gx + (rng() - 0.5) * 2 * spread;
    const r = range(rng, 1.4, 4.2) * (0.7 + t * 0.7);
    dab(ctx, x, y, r, pick(rng, ["#fff9df", "#fffdf2", "#f6ecc6"]), range(rng, 0.4, 0.88), 0, 0, range(rng, 1.8, 3.4));
  }
  for (let i = 0; i < 70; i++) {
    const x = range(rng, 0, w);
    const y = range(rng, 3, 60);
    dab(ctx, x, y, range(rng, 1.2, 3), pick(rng, ["#ffffff", "#fff8dc"]), range(rng, 0.4, 0.8), 0, 0, range(rng, 1.6, 2.8));
  }
  // white foam flecks
  for (let i = 0; i < 34; i++) {
    const x = range(rng, 0, w);
    const y = range(rng, 12, h - 24);
    curve(ctx, [[x, y], [x + range(rng, 6, 16), y + range(rng, -1, 1)]], "rgba(255,255,248,0.75)", range(rng, 1, 2), range(rng, 0.4, 0.75));
  }
  // bottom feather so the water tucks under the land
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  const fade = ctx.createLinearGradient(0, h - 14, 0, h);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, h - 14, w, 14);
  ctx.restore();
}

function paintSeaCliffs(ctx: Ctx) {
  const rng = mulberry(4333);
  const waterY = 288;
  type Headland = { x0: number; x1: number; top: number; seed: number };
  const heads: Headland[] = [
    { x0: 70, x1: 900, top: 136, seed: 431 },
    { x0: 1390, x1: 1790, top: 174, seed: 432 },
    { x0: 2040, x1: 2450, top: 186, seed: 433 },
  ];
  for (const hd of heads) {
    const r = mulberry(hd.seed);
    const span = hd.x1 - hd.x0;
    const topY = (x: number) => {
      const t = (x - hd.x0) / span;
      const plateau = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.55;
      return waterY - (waterY - hd.top) * plateau + Math.sin(x * 0.035 + hd.seed) * 5;
    };
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(hd.x0 - 30, waterY + 4);
    for (let x = hd.x0 - 10; x <= hd.x1 + 10; x += 12) ctx.lineTo(x, topY(x));
    ctx.lineTo(hd.x1 + 40, waterY + 4);
    ctx.closePath();
    const g = ctx.createLinearGradient(hd.x0, hd.top, hd.x1, waterY);
    g.addColorStop(0, "#d6cbb2");
    g.addColorStop(0.4, "#b3a78f");
    g.addColorStop(0.75, "#7c8a9f");
    g.addColorStop(1, "#5f7389");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    // shadowed rock faces on the right side
    for (let i = 0; i < 26; i++) {
      const x = range(r, hd.x0, hd.x1);
      const y = range(r, hd.top + 22, waterY);
      const dir = rng() < 0.55 ? 1 : -1;
      dab(ctx, x, y, range(r, 16, 42), dir > 0 ? pick(r, ["#667b94", "#7b8da4", "#566b85"]) : pick(r, ["#f0e6cf", "#e3d6bd", "#f7eedb"]), range(r, 0.24, 0.5), 1, range(r, 0.8, 1.5), 1.6);
    }
    // vertical cliff cracks / strata
    for (let i = 0; i < 34; i++) {
      const x = range(r, hd.x0 + 8, hd.x1 - 8);
      const y0 = topY(x) + range(r, 14, 60);
      const len = range(r, 26, 86);
      const lean = range(r, -10, 16);
      curve(
        ctx,
        [
          [x, y0],
          [x + lean * 0.5 + range(r, -4, 4), y0 + len * 0.5],
          [x + lean, Math.min(waterY - 2, y0 + len)],
        ],
        rng() < 0.5 ? "rgba(62,78,102,0.34)" : "rgba(250,242,224,0.34)",
        range(r, 1.4, 3.4),
        range(r, 0.5, 0.85),
      );
    }
    // grassy cap over the top
    for (let x = hd.x0 - 6; x <= hd.x1 + 6; x += 5) {
      const y = topY(x);
      dab(ctx, x, y + range(r, 2, 10), range(r, 12, 24), pick(r, ["#a4cf84", "#b8d98f", "#8dc078", "#cbe29c"]), range(r, 0.75, 0.96), 1, 0, 1.45);
      if (rng() < 0.65) {
        dab(ctx, x + range(r, -6, 6), y + range(r, 12, 30), range(r, 7, 14), pick(r, ["#7bb173", "#69a36c", "#8dc07b"]), range(r, 0.55, 0.85), 1, r() * 6, 1.3);
      }
      if (rng() < 0.35) {
        curve(ctx, [[x, y + 2], [x + range(r, -4, 4), y - range(r, 5, 12)]], pick(r, ["#d7e9a5", "#a8ce82", "#c4dd96"]), 1.4, 0.8);
      }
    }
    // boulders and foam at the waterline
    for (let i = 0; i < 16; i++) {
      const x = range(r, hd.x0, hd.x1);
      dab(ctx, x, waterY + range(r, -6, 2), range(r, 8, 20), pick(r, ["#c7c2b2", "#9ea4ad", "#ded8c8", "#7f8a9b"]), range(r, 0.6, 0.9), 1, r() * 3, 1.35);
      if (rng() < 0.7) {
        dab(ctx, x + range(r, -12, 12), waterY + range(r, 2, 8), range(r, 7, 16), pick(r, ["#ffffff", "#eef6f4", "#f8fbf4"]), range(r, 0.55, 0.85), 1, 0, 2.2);
      }
    }
    // wind-bent pines on the clifftop
    const pines = hd.seed === 431 ? 4 : 2;
    for (let i = 0; i < pines; i++) {
      const px = range(r, hd.x0 + span * 0.22, hd.x1 - span * 0.22);
      const py = topY(px) + 4;
      bentPine(ctx, r, px, py, range(r, 0.8, 1.25));
    }
    ctx.restore();
  }
}

function paintSeaRidge(ctx: Ctx) {
  const w = stripW("sea", 0.42);
  const h = 380;
  const rng = mulberry(4444);
  const crest = (x: number) =>
    276 + Math.sin(x * 0.0019 + 1.2) * 22 + Math.sin(x * 0.0043 + 0.4) * 12 + Math.sin(x * 0.0091 + 2) * 5;
  const g = ctx.createLinearGradient(0, 240, 0, h);
  g.addColorStop(0, "#b2d690");
  g.addColorStop(0.28, "#86bc78");
  g.addColorStop(0.62, "#629d6c");
  g.addColorStop(1, "#488560");
  ridgeFill(ctx, w, crest, h, g);
  // sunlit dune-grass crest
  for (let x = -20; x < w + 20; x += 4) {
    const y = crest(x);
    if (rng() < 0.8) {
      dab(ctx, x, y + range(rng, 2, 9), range(rng, 9, 19), pick(rng, ["#dceca8", "#cfe49a", "#e8f2c0"]), range(rng, 0.45, 0.82), 1, 0, 1.8);
    }
  }
  for (let i = 0; i < 140; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 10, 160);
    const light = rng() < 0.5;
    dab(ctx, x, y, range(rng, 16, 46), light ? pick(rng, ["#a2cd86", "#b7d894", "#c8e09f"]) : pick(rng, ["#4a8760", "#3e7a58", "#5b966a"]), range(rng, 0.2, 0.42), 1, range(rng, -0.18, 0.18), range(rng, 1.9, 3.2));
  }
  // sandy patches near the crest
  for (let i = 0; i < 14; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 12, 48);
    dab(ctx, x, y, range(rng, 18, 36), pick(rng, ["#e4d8b8", "#d7c9a6", "#f0e6ca"]), range(rng, 0.28, 0.5), 1, range(rng, -0.4, 0.4), 2.2);
  }
  // coastal shrubs and pines
  for (let i = 0; i < 24; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 10, 110);
    bush(ctx, rng, x, y, range(rng, 13, 28), rng() < 0.45);
  }
  for (let i = 0; i < 9; i++) {
    const x = range(rng, 60, w - 60);
    const y = crest(x) + range(rng, 8, 40);
    bentPine(ctx, rng, x, y, range(rng, 0.85, 1.25));
  }
  // boulders
  for (let i = 0; i < 40; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 8, 80);
    dab(ctx, x, y, range(rng, 4, 10), pick(rng, ["#cbc6b7", "#b6b1a3", "#e0dbcc"]), range(rng, 0.55, 0.85), 1, rng() * 3, 1.25);
    dab(ctx, x + 3, y + 3, range(rng, 3, 7), "#6e7e85", range(rng, 0.28, 0.46), 1, 0, 1.1);
  }
  // wildflower flecks
  for (let i = 0; i < 80; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 6, 70);
    dab(ctx, x, y, range(rng, 1.4, 2.6), pick(rng, ["#fffaf0", "#f9e9a0", "#f6c9b0", "#fff2b8"]), range(rng, 0.55, 0.85), 2, rng() * 3, 1.3);
  }
  const root = ctx.createLinearGradient(0, 310, 0, h);
  root.addColorStop(0, "rgba(36,78,58,0)");
  root.addColorStop(1, "rgba(30,68,52,0.5)");
  ctx.fillStyle = root;
  ctx.fillRect(0, 310, w, h - 310);
}

/* ------------------------------------------------------------------ */
/*  Region registry                                                    */
/* ------------------------------------------------------------------ */

export const REGION_SPECS: RegionSpec[] = [
  {
    id: "fields",
    ...BOUNDS.fields,
    paintSky: paintFieldSky,
    clouds: [
      { key: "cirrus", f: 0.02, drift: 2.2, paint: (ctx) => paintGhibliCirrus(ctx) },
      { key: "bank", f: 0.06, drift: 1.0, paint: (ctx) => paintGhibliCloudBank(ctx, "field") },
      { key: "cumulus", f: 0.12, drift: 2.6, paint: (ctx) => paintGhibliCumulus(ctx, "field") },
    ],
    strips: [
      { key: "far", w: stripW("fields", 0.16), h: 300, y: 400, f: 0.16, paint: (ctx) => paintFieldFar(ctx) },
      { key: "mid", w: stripW("fields", 0.26), h: 320, y: 380, f: 0.26, paint: (ctx) => paintFieldMid(ctx) },
      { key: "near", w: stripW("fields", 0.36), h: 340, y: 360, f: 0.36, paint: (ctx) => paintFieldNear(ctx) },
    ],
  },
  {
    id: "sea",
    ...BOUNDS.sea,
    paintSky: paintSeaSky,
    clouds: [
      { key: "bank", f: 0.05, drift: 0.8, paint: (ctx) => paintGhibliCloudBank(ctx, "sea") },
      { key: "cumulus", f: 0.1, drift: 1.8, paint: (ctx) => paintGhibliCumulus(ctx, "sea") },
    ],
    strips: [
      { key: "islands", w: stripW("sea", 0.14), h: 200, y: 370, f: 0.14, paint: (ctx) => paintSeaIslands(ctx) },
      { key: "water", w: stripW("sea", 0.2), h: 176, y: 532, f: 0.2, paint: (ctx) => paintSeaWater(ctx) },
      { key: "cliffs", w: stripW("sea", 0.32), h: 370, y: 340, f: 0.32, paint: (ctx) => paintSeaCliffs(ctx) },
      { key: "ridge", w: stripW("sea", 0.42), h: 380, y: 330, f: 0.42, paint: (ctx) => paintSeaRidge(ctx) },
    ],
  },
  {
    id: "mountain",
    ...BOUNDS.mountain,
    paintSky: (ctx) => paintGhibliSky(ctx, VIEW_W, VIEW_H),
    clouds: [
      { key: "cirrus", f: 0.02, drift: 2.2, paint: (ctx) => paintGhibliCirrus(ctx) },
      { key: "bank", f: 0.06, drift: 1.0, paint: (ctx) => paintGhibliCloudBank(ctx, "mountain") },
      { key: "cumulus", f: 0.12, drift: 2.6, paint: (ctx) => paintGhibliCumulus(ctx, "mountain") },
    ],
    strips: [
      { key: "peaks", w: stripW("mountain", 0.16), h: PEAK_H, y: PEAK_Y, f: 0.16, paint: (ctx) => paintAlpinePeaks(ctx) },
      { key: "mist", w: stripW("mountain", 0.24), h: MIST_H, y: MIST_Y, f: 0.24, drift: 1.2, paint: (ctx) => paintAlpineMist(ctx) },
      { key: "foot", w: stripW("mountain", 0.34), h: FOOTHILL_H, y: FOOTHILL_Y, f: 0.34, paint: (ctx) => paintAlpineFoothills(ctx) },
    ],
  },
];

export { CLOUD_H, CLOUD_W };

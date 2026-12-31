import { blade, curve, dab, mulberry, pick, range, type Ctx, type Rng } from "./engine";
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

function fieldHouse(ctx: Ctx, x: number, y: number, w: number, h: number, roofCol: string, wallCol: string) {
  const roofH = h * 0.62;
  ctx.fillStyle = wallCol;
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = "rgba(64,76,66,0.2)";
  ctx.fillRect(x + w * 0.08, y - h, w * 0.42, h);
  ctx.fillStyle = roofCol;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 2, y - h + 1);
  ctx.lineTo(x - w * 0.18, y - h - roofH);
  ctx.lineTo(x + w * 0.18, y - h - roofH);
  ctx.lineTo(x + w / 2 + 2, y - h + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,244,214,0.35)";
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 2, y - h + 1);
  ctx.lineTo(x - w * 0.18, y - h - roofH);
  ctx.lineTo(x - w * 0.02, y - h - roofH);
  ctx.lineTo(x - w * 0.2, y - h + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#b9a894";
  ctx.fillRect(x + w * 0.15, y - h - roofH * 0.82, Math.max(1.6, w * 0.08), roofH * 0.68);
  ctx.fillStyle = "rgba(68,60,48,0.78)";
  const winW = Math.max(1.6, w * 0.12);
  const winH = Math.max(1.8, h * 0.3);
  ctx.fillRect(x - w * 0.32, y - h * 0.74, winW, winH);
  ctx.fillRect(x + w * 0.12, y - h * 0.74, winW, winH);
  ctx.fillStyle = "rgba(92,62,42,0.82)";
  ctx.fillRect(x - w * 0.05, y - h * 0.56, Math.max(2, w * 0.11), h * 0.56);
}

function poplar(ctx: Ctx, rng: Rng, x: number, y: number, h: number) {
  curve(ctx, [[x, y], [x + h * 0.02, y - h * 0.55]], "#5b4734", Math.max(1.6, h * 0.045), 0.9);
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const cy = y - h * (0.2 + t * 0.72);
    const rx = h * (0.16 - 0.09 * Math.abs(t - 0.42)) * range(rng, 0.88, 1.12);
    dab(ctx, x + range(rng, -rx * 0.3, rx * 0.3), cy, rx, pick(rng, ["#3f7a58", "#4a8860", "#578f65", "#356f52"]), 0.9, 1, rng() * 6, 1.5);
    dab(ctx, x - rx * 0.35, cy - rx * 0.12, rx * 0.62, pick(rng, ["#86bb78", "#79b071", "#99c983"]), 0.65, 1, rng() * 6, 1.35);
  }
}

function pineTree(ctx: Ctx, rng: Rng, x: number, y: number, h: number) {
  curve(ctx, [[x, y], [x + 1, y - h * 0.8]], "#513d2d", Math.max(1.8, h * 0.06), 0.92);
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const cy = y - h * (0.24 + t * 0.68);
    const tw = h * (0.3 - t * 0.2);
    for (let k = 0; k < 3; k++) {
      dab(
        ctx,
        x + range(rng, -tw * 0.55, tw * 0.55),
        cy + range(rng, -2, 2),
        tw * range(rng, 0.7, 1.05),
        pick(rng, ["#2c624c", "#367059", "#3f7c5f", "#295a46"]),
        0.9,
        1,
        range(rng, -0.4, 0.4),
        1.55,
      );
    }
    dab(ctx, x - tw * 0.4, cy - h * 0.01, tw * 0.5, pick(rng, ["#7eb076", "#6ea26c"]), 0.55, 1, rng() * 6, 1.2);
  }
}

function bigTree(ctx: Ctx, rng: Rng, x: number, y: number, r: number) {
  curve(ctx, [[x, y + 2], [x - r * 0.06, y - r * 0.5], [x + r * 0.1, y - r * 0.95]], "#5a4032", Math.max(3.2, r * 0.24), 0.95);
  curve(ctx, [[x + r * 0.04, y - r * 0.72], [x + r * 0.42, y - r * 0.98]], "#5a4032", Math.max(2, r * 0.12), 0.9);
  curve(ctx, [[x - r * 0.02, y - r * 0.68], [x - r * 0.4, y - r * 0.96]], "#654838", Math.max(1.8, r * 0.1), 0.85);
  const cy = y - r * 1.18;
  // dark underside crown
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.08 + (i / 8) * 0.84);
    dab(ctx, x + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.42 + r * 0.16, r * range(rng, 0.42, 0.58), pick(rng, ["#2f664d", "#396f53", "#2b5d47"]), 0.9, 1, rng() * 6, 1.15);
  }
  // mid foliage masses
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * r * 0.7;
    dab(ctx, x + Math.cos(a) * d * 1.05, cy + Math.sin(a) * d * 0.72 - r * 0.12, r * range(rng, 0.3, 0.48), pick(rng, ["#4b8a5f", "#559566", "#62a06d", "#47845b"]), 0.92, 1, rng() * 6, 1.08);
  }
  // sunlit upper-left clumps
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * range(rng, 0.55, 1.05);
    const d = rng() * r * 0.62;
    dab(ctx, x + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85 - r * 0.1, r * range(rng, 0.2, 0.36), pick(rng, ["#8fc17c", "#9dcc84", "#b1d794", "#7cb474"]), range(rng, 0.55, 0.82), 1, rng() * 6, 1.05);
  }
  for (let i = 0; i < 4; i++) {
    dab(ctx, x - r * range(rng, 0.3, 0.6), cy - r * range(rng, 0.35, 0.62), r * range(rng, 0.13, 0.22), pick(rng, ["#c4e09d", "#b9d995"]), 0.65, 1, rng() * 6, 1.05);
  }
}

function orchardRow(ctx: Ctx, rng: Rng, x0: number, y0: number, x1: number, y1: number, count: number, blossom: boolean) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = x0 + (x1 - x0) * t + range(rng, -7, 7);
    const y = y0 + (y1 - y0) * t + range(rng, -3, 3);
    const r = range(rng, 8, 12);
    dab(ctx, x + 2, y + 2, r * 1.05, "#376a52", 0.32, 1, 0, 1.1);
    dab(ctx, x, y - r * 0.9, r, pick(rng, ["#4d8c61", "#5b996a", "#6da876"]), 0.92, 1, rng() * 6, 1.1);
    dab(ctx, x + r * 0.15, y - r * 1.25, r * 0.65, pick(rng, ["#7db578", "#8ec280"]), 0.7, 1, rng() * 6, 1.05);
    if (blossom) {
      for (let k = 0; k < 5; k++) {
        dab(ctx, x + range(rng, -r * 0.55, r * 0.55), y - r * range(rng, 0.65, 1.45), range(rng, 1.5, 2.6), pick(rng, ["#fff1f0", "#ffd9de", "#ffe8d8", "#ffffff"]), range(rng, 0.7, 0.95), 2, rng() * 3, 1.2);
      }
    } else {
      for (let k = 0; k < 3; k++) {
        dab(ctx, x + range(rng, -r * 0.5, r * 0.5), y - r * range(rng, 0.7, 1.35), range(rng, 1.4, 2.3), pick(rng, ["#f2a07e", "#e98064", "#f7c06f"]), 0.85, 2, rng() * 3, 1.2);
      }
    }
  }
}

function sheep(ctx: Ctx, rng: Rng, x: number, y: number, s = 1) {
  dab(ctx, x + 0.6 * s, y + 2.6 * s, 3 * s, "#3f6b52", 0.2, 1, 0, 1.6);
  dab(ctx, x, y, 2.9 * s, "#ece6d2", 0.92, 1, rng() * 6, 1.4);
  dab(ctx, x + 1.3 * s, y - 0.8 * s, 2.1 * s, "#f5f1e2", 0.78, 1, rng() * 6, 1.3);
  dab(ctx, x - 2.3 * s, y - 0.2 * s, 1.4 * s, "#4b463d", 0.85, 0, 0, 1.15);
  ctx.fillStyle = "rgba(60,54,45,0.75)";
  ctx.fillRect(x - 1.3 * s, y + 2.1 * s, 0.8 * s, 2.2 * s);
  ctx.fillRect(x + 1.1 * s, y + 2.1 * s, 0.8 * s, 2.2 * s);
}

function windmill(ctx: Ctx, x: number, y: number, s: number, roofCol: string) {
  ctx.fillStyle = "#efe7d4";
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, y);
  ctx.lineTo(x - 3.4 * s, y - 22 * s);
  ctx.lineTo(x + 3.4 * s, y - 22 * s);
  ctx.lineTo(x + 7 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(90,92,82,0.24)";
  ctx.beginPath();
  ctx.moveTo(x + 1 * s, y);
  ctx.lineTo(x + 1 * s, y - 22 * s);
  ctx.lineTo(x + 3.4 * s, y - 22 * s);
  ctx.lineTo(x + 7 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = roofCol;
  ctx.beginPath();
  ctx.moveTo(x - 5.2 * s, y - 22 * s);
  ctx.lineTo(x, y - 30 * s);
  ctx.lineTo(x + 5.2 * s, y - 22 * s);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(x - 5 * s, y - 23 * s);
  ctx.strokeStyle = "#6b5540";
  ctx.lineWidth = Math.max(1.2, 1.5 * s);
  ctx.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -15 * s);
    ctx.stroke();
    ctx.fillStyle = "rgba(247,241,225,0.9)";
    ctx.fillRect(-1.8 * s, -14 * s, 3.6 * s, 11 * s);
  }
  ctx.restore();
  ctx.fillStyle = "#5a4736";
  ctx.beginPath();
  ctx.arc(x - 5 * s, y - 23 * s, 1.8 * s, 0, Math.PI * 2);
  ctx.fill();
}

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
  // tiny distant birds gliding high in the summer sky
  const rng = mulberry(20260811);
  for (let i = 0; i < 9; i++) {
    const x = range(rng, 320, 1380);
    const y = range(rng, 110, 290);
    const s = range(rng, 2.2, 4.4);
    curve(ctx, [[x - s * 2, y - s * 0.5], [x - s * 0.6, y], [x, y + s * 0.4]], "rgba(44,66,92,0.52)", 1.1, 0.75);
    curve(ctx, [[x, y + s * 0.4], [x + s * 0.7, y - s * 0.2], [x + s * 2.1, y - s * 0.7]], "rgba(44,66,92,0.52)", 1.1, 0.75);
  }
}

function paintFieldFar(ctx: Ctx) {
  const w = stripW("fields", 0.16);
  const h = 300;
  const rng = mulberry(3111);
  // very distant pale ridge behind the hills
  const ridge = (x: number) => 44 + Math.sin(x * 0.0018 + 1.1) * 13 + Math.sin(x * 0.0047 + 0.3) * 7;
  const gr = ctx.createLinearGradient(0, 20, 0, 170);
  gr.addColorStop(0, "rgba(184,208,212,0.9)");
  gr.addColorStop(0.55, "rgba(174,201,200,0.82)");
  gr.addColorStop(1, "rgba(160,192,186,0.5)");
  ridgeFill(ctx, w, ridge, 190, gr);
  for (let i = 0; i < 26; i++) {
    const x = range(rng, 0, w);
    dab(ctx, x, ridge(x) + range(rng, 6, 46), range(rng, 24, 60), pick(rng, ["#a8c8ca", "#c0d9d2", "#92b8bc"]), range(rng, 0.2, 0.4), 1, 0, 2.2);
  }

  const crest = (x: number) => 82 + Math.sin(x * 0.0021 + 0.4) * 18 + Math.sin(x * 0.0053 + 1.1) * 10;
  const g = ctx.createLinearGradient(0, 40, 0, h);
  g.addColorStop(0, "#accbc5");
  g.addColorStop(0.35, "#92bfb0");
  g.addColorStop(0.7, "#78ae94");
  g.addColorStop(1, "#629b82");
  ridgeFill(ctx, w, crest, h, g);
  // soft cloud-shadow pools drifting over the far slopes
  for (let i = 0; i < 10; i++) {
    const x = range(rng, 0, w);
    dab(ctx, x, crest(x) + range(rng, 30, 150), range(rng, 46, 96), pick(rng, ["#4c7f6d", "#568973", "#447766"]), range(rng, 0.1, 0.18), 0, range(rng, -0.12, 0.12), range(rng, 2.6, 3.8));
  }
  // distant patchwork fields: pale crop swathes with hedge borders
  for (let i = 0; i < 60; i++) {
    const x = range(rng, 0, w);
    const d = range(rng, 16, 180);
    const y = crest(x) + d;
    const col = pick(rng, ["#c1d9ac", "#a8cda2", "#8cbc98", "#d0e3b4", "#81b196", "#dfe8ba", "#b5d4a8"]);
    dab(ctx, x, y, range(rng, 22, 58), col, range(rng, 0.24, 0.46), 1, range(rng, -0.14, 0.14), range(rng, 2.4, 4.2));
  }
  // narrow river winding across the valley floor
  const river: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = w * (0.12 + 0.62 * t);
    river.push([x, crest(x) + 44 + Math.sin(t * 5.4 + 0.6) * 16 + t * 46]);
  }
  curve(ctx, river, "rgba(84,132,140,0.5)", 8, 0.6);
  curve(ctx, river, "#bfe0e2", 4.6, 0.95);
  curve(ctx, river.map(([x, y]) => [x, y - 0.8] as [number, number]), "rgba(244,252,250,0.85)", 1.4, 0.9);
  for (let i = 0; i < 26; i++) {
    const p = river[Math.floor(rng() * river.length) % river.length];
    dab(ctx, p[0] + range(rng, -10, 10), p[1] + range(rng, -2, 2), range(rng, 1.2, 2.6), "#ffffff", range(rng, 0.5, 0.85), 0, 0, 1.8);
  }
  // distant village with a small steeple on the right hillside
  const vx = w * 0.62;
  const vy = crest(vx) + 34;
  for (let i = 0; i < 12; i++) {
    const hx = vx + range(rng, -56, 66);
    const hy = vy + range(rng, -8, 16);
    fieldHouse(
      ctx,
      hx,
      hy,
      range(rng, 9, 15),
      range(rng, 6, 9),
      pick(rng, ["#b9684f", "#a65843", "#c47b57", "#6f808c", "#c8a35e"]),
      pick(rng, ["#f1e9d4", "#e9dfc7", "#f6efdf"]),
    );
  }
  // village steeple
  const tx = vx - 12;
  const ty = vy - 4;
  ctx.fillStyle = "#f3ecdc";
  ctx.fillRect(tx - 3.4, ty - 17, 6.8, 17);
  ctx.fillStyle = "#6d7e89";
  ctx.beginPath();
  ctx.moveTo(tx - 4.2, ty - 17);
  ctx.lineTo(tx, ty - 28);
  ctx.lineTo(tx + 4.2, ty - 17);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(70,62,50,0.75)";
  ctx.fillRect(tx - 1.4, ty - 13, 2.8, 4.4);

  // hazy tree rows and hedges along the crest
  for (let x = -10; x < w + 20; x += 15) {
    const y = crest(x) + range(rng, 2, 10);
    if (rng() < 0.74) {
      dab(ctx, x, y, range(rng, 8, 16), pick(rng, ["#558476", "#618f7f", "#4c7c70", "#6f9a86"]), range(rng, 0.6, 0.86), 1, rng() * 6, 1.35);
      if (rng() < 0.5) dab(ctx, x + 6, y + 6, range(rng, 9, 17), pick(rng, ["#4b7a6c", "#5b8a78"]), 0.6, 1, rng() * 6, 1.45);
    }
  }
  // orchard rows and poplars dotting the distant fields
  orchardRow(ctx, rng, w * 0.24, crest(w * 0.24) + 92, w * 0.34, crest(w * 0.34) + 104, 9, true);
  orchardRow(ctx, rng, w * 0.78, crest(w * 0.78) + 80, w * 0.88, crest(w * 0.88) + 94, 7, false);
  for (let i = 0; i < 7; i++) {
    const px = w * 0.44 + i * 13 + range(rng, -4, 4);
    const py = crest(px) + range(rng, 52, 76);
    poplar(ctx, rng, px, py, range(rng, 20, 30));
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

/** Mid-far patchwork valley: terraced crops, a winding stream, hamlet, windmill and orchards. */
function paintFieldHamlet(ctx: Ctx) {
  const w = stripW("fields", 0.21);
  const h = 310;
  const rng = mulberry(3166);
  const crest = (x: number) => 112 + Math.sin(x * 0.0023 + 1.7) * 20 + Math.sin(x * 0.005 + 0.2) * 10;
  const g = ctx.createLinearGradient(0, 80, 0, h);
  g.addColorStop(0, "#add29d");
  g.addColorStop(0.32, "#85b881");
  g.addColorStop(0.68, "#619b6d");
  g.addColorStop(1, "#4a8460");
  ridgeFill(ctx, w, crest, h, g);
  // sunlit crest
  for (let x = -20; x < w + 20; x += 4.2) {
    const y = crest(x);
    if (rng() < 0.76) {
      dab(ctx, x, y + range(rng, 2, 8), range(rng, 8, 16), pick(rng, ["#dceca8", "#cfe49a", "#e6f1b8"]), range(rng, 0.4, 0.75), 1, 0, 1.7);
    }
  }
  // terraced field bands with crop rows following the slope
  const bands = [
    { off: 24, col: "#b9d894", row: "#8fbd7c" },
    { off: 58, col: "#cfdd9c", row: "#a9c383" },
    { off: 96, col: "#8fc184", row: "#639d6c" },
    { off: 136, col: "#e0d7a0", row: "#b9aa6d" },
  ];
  for (const band of bands) {
    const yAt = (x: number) => crest(x) + band.off + Math.sin(x * 0.004 + band.off) * 8;
    for (let x = -10; x < w + 10; x += 9) {
      const y = yAt(x);
      dab(ctx, x, y + 12, 11, band.col, 0.36, 1, range(rng, -0.1, 0.1), 2.1);
      if (rng() < 0.75) {
        blade(ctx, x + range(rng, -4, 4), y + range(rng, 6, 26), range(rng, 3, 6), range(rng, -1, 1), band.row, 1.1, 0.34);
      }
    }
  }
  // winding stream with a little plank bridge
  const stream: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = w * (0.36 + 0.5 * t);
    stream.push([x, crest(x) + 40 + Math.sin(t * 5 + 0.3) * 12 + t * 84]);
  }
  curve(ctx, stream, "rgba(74,116,112,0.5)", 9, 0.55);
  curve(ctx, stream, "#b9e0e4", 5.4, 0.95);
  curve(ctx, stream.map(([x, y]) => [x, y - 1] as [number, number]), "rgba(249,253,250,0.9)", 1.6, 0.9);
  for (let i = 0; i < 22; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    dab(ctx, p[0] + range(rng, -9, 9), p[1] + range(rng, -2, 2), range(rng, 1.2, 2.6), "#ffffff", range(rng, 0.55, 0.9), 0, 0, 1.8);
  }
  // reeds and bank greens along the stream
  for (let i = 0; i < 34; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    const side = rng() < 0.5 ? -1 : 1;
    dab(ctx, p[0] + range(rng, -12, 12), p[1] + side * range(rng, 4, 9), range(rng, 5, 9), pick(rng, ["#4a865e", "#5e9a6a", "#3f7857"]), 0.8, 1, rng() * 6, 1.3);
  }
  const bp = stream[5];
  ctx.fillStyle = "rgba(132,94,62,0.95)";
  ctx.save();
  ctx.translate(bp[0], bp[1]);
  ctx.rotate(0.28);
  ctx.fillRect(-11, -2.4, 22, 4.8);
  ctx.fillStyle = "rgba(238,224,190,0.7)";
  ctx.fillRect(-11, -2.4, 22, 1.3);
  ctx.restore();

  // hamlet: clustered farmhouses, barn and silo
  const cluster = (cx: number, n: number) => {
    const baseY = crest(cx) + 34;
    for (let i = 0; i < n; i++) {
      const hx = cx + range(rng, -40, 44);
      const hy = baseY + range(rng, -4, 20);
      const hw = range(rng, 16, 24);
      const hh = range(rng, 10, 14);
      if (i === 0) {
        // barn with pale roof
        fieldHouse(ctx, hx, hy, hw * 1.25, hh * 1.1, pick(rng, ["#8f9aa0", "#7c8b93"]), "#eadfc7");
        ctx.fillStyle = "rgba(86,64,46,0.85)";
        ctx.fillRect(hx - hw * 0.2, hy - hh * 0.55, hw * 0.36, hh * 0.55);
      } else {
        fieldHouse(
          ctx,
          hx,
          hy,
          hw,
          hh,
          pick(rng, ["#b9634b", "#a85742", "#c47753", "#c9a05d", "#6f7f88"]),
          pick(rng, ["#f4ecd9", "#efe4cd", "#f8f1e2"]),
        );
      }
    }
    // silo
    ctx.fillStyle = "#d9d6c8";
    ctx.fillRect(cx + 46, baseY - 26, 9, 26);
    ctx.fillStyle = "rgba(88,94,88,0.3)";
    ctx.fillRect(cx + 50, baseY - 26, 5, 26);
    ctx.fillStyle = "#9aa6a8";
    ctx.beginPath();
    ctx.ellipse(cx + 50.5, baseY - 26, 5.2, 3.4, 0, Math.PI, 0);
    ctx.fill();
    // wisps of chimney smoke
    for (let i = 0; i < 5; i++) {
      dab(ctx, cx - 14 + i * 5 + range(rng, -3, 3), baseY - 24 - i * 7, range(rng, 3, 6), "rgba(248,246,236,0.45)", 0.5 - i * 0.07, 1, 0, 1.2);
    }
  };
  cluster(w * 0.2, 4);
  cluster(w * 0.74, 3);

  // windmill on the ridge
  windmill(ctx, w * 0.52, crest(w * 0.52) + 16, 1.05, "#9b5d47");
  // winding dirt lane from the ridge into the valley
  const lane: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = w * (0.46 + 0.1 * Math.sin(t * 5)) + t * 90;
    lane.push([x, crest(x) + 28 + t * 140]);
  }
  curve(ctx, lane, "rgba(238,228,194,0.55)", 5.5, 0.65);
  curve(ctx, lane, "rgba(250,243,214,0.3)", 2.2, 0.7);

  // orchard rows in blossom
  orchardRow(ctx, rng, w * 0.3, crest(w * 0.3) + 68, w * 0.42, crest(w * 0.42) + 78, 8, true);
  orchardRow(ctx, rng, w * 0.82, crest(w * 0.82) + 70, w * 0.92, crest(w * 0.92) + 84, 6, false);
  // poplar windbreak
  for (let i = 0; i < 8; i++) {
    const px = w * 0.08 + i * 15 + range(rng, -3, 3);
    const py = crest(px) + 44 + (i % 2) * 3;
    poplar(ctx, rng, px, py, range(rng, 26, 38));
  }
  for (let i = 0; i < 5; i++) {
    const px = w * 0.62 + i * 14;
    poplar(ctx, rng, px, crest(px) + 60, range(rng, 24, 34));
  }
  // pines on a small knoll
  for (let i = 0; i < 4; i++) {
    const px = w * 0.66 + i * 13 + range(rng, -3, 3);
    pineTree(ctx, rng, px, crest(px) + 30, range(rng, 28, 38));
  }
  // grazing sheep
  const sx0 = w * 0.58;
  const sy0 = crest(sx0) + 52;
  for (let i = 0; i < 11; i++) {
    sheep(ctx, rng, sx0 + range(rng, -42, 42), sy0 + range(rng, -8, 14), range(rng, 0.85, 1.1));
  }
  // haystacks and fences along the lanes
  for (let i = 0; i < 7; i++) {
    const hx = range(rng, 40, w - 40);
    const hy = crest(hx) + range(rng, 42, 110);
    dab(ctx, hx, hy, range(rng, 5, 8), pick(rng, ["#e3c16c", "#d5b15b", "#f0d38a"]), 0.92, 1, 0, 1.15);
    dab(ctx, hx + 1.5, hy + 1.8, range(rng, 4, 6), "#a8863f", 0.42, 1, 0, 1.1);
  }
  for (let x = 10; x < w; x += 52) {
    const y = crest(x) + 46;
    if (rng() < 0.55) {
      ctx.fillStyle = "rgba(92,68,48,0.78)";
      ctx.fillRect(x, y - 11, 2.4, 12);
      ctx.fillRect(x + 11, y - 10, 2.4, 11);
      ctx.fillRect(x - 1, y - 9, 15, 1.8);
      ctx.fillRect(x - 1, y - 5.4, 15, 1.4);
    }
  }
  // tree clumps and bushes
  for (let i = 0; i < 30; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 14, 130);
    bush(ctx, rng, x, y, range(rng, 11, 22), rng() < 0.45);
  }
  // cloud shadows + wildflower flecks + warm wash
  for (let i = 0; i < 7; i++) {
    const x = range(rng, 0, w);
    dab(ctx, x, crest(x) + range(rng, 40, 140), range(rng, 44, 90), pick(rng, ["#3b7258", "#467e60"]), range(rng, 0.1, 0.16), 0, range(rng, -0.12, 0.12), range(rng, 2.4, 3.4));
  }
  for (let i = 0; i < 120; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 8, 80);
    dab(ctx, x, y, range(rng, 1.3, 2.4), pick(rng, ["#fffaf0", "#f9e9a0", "#f6c9b0", "#fff2b8", "#f2a7b5"]), range(rng, 0.5, 0.85), 2, rng() * 3, 1.3);
  }
  for (let i = 0; i < 30; i++) {
    dab(ctx, range(rng, 0, w), crest(range(rng, 0, w)) + range(rng, 20, 130), range(rng, 28, 70), pick(rng, ["#eaf2d3", "#f5f3dc"]), range(rng, 0.05, 0.11), 0, 0, 3.2);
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
  // contour bands: sunlit fields, a golden wheat strip and cool hollows
  for (let i = 0; i < 70; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 16, 150);
    const light = rng() < 0.5;
    dab(ctx, x, y, range(rng, 26, 70), light ? pick(rng, ["#aed38b", "#c4dd99", "#9cc987"]) : pick(rng, ["#5c9968", "#4e8b60", "#6aa672"]), range(rng, 0.2, 0.4), 1, range(rng, -0.16, 0.16), range(rng, 2.2, 3.6));
  }
  // golden wheat field band with crop rows
  const wheatY = (x: number) => crest(x) + 66 + Math.sin(x * 0.0045 + 1) * 10;
  for (let x = -10; x < w + 10; x += 8) {
    const y = wheatY(x);
    dab(ctx, x, y + 14, 13, "#e3d290", 0.42, 1, range(rng, -0.08, 0.08), 2.4);
    for (let k = 0; k < 2; k++) {
      blade(ctx, x + range(rng, -4, 4), y + range(rng, 6, 28), range(rng, 3.5, 6.5), range(rng, -1.2, 1.2), pick(rng, ["#c9b36b", "#f1e2a2", "#b59f5c"]), 1.15, 0.4);
    }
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
  // stream meandering through the middle distance with reeds and a footbridge
  const stream: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = w * (0.06 + 0.78 * t);
    stream.push([x, crest(x) + 92 + Math.sin(t * 6 + 0.8) * 14 - t * 34]);
  }
  curve(ctx, stream, "rgba(68,108,106,0.55)", 11, 0.55);
  curve(ctx, stream, "#b6dfe4", 6.2, 0.95);
  curve(ctx, stream.map(([x, y]) => [x, y - 1.2] as [number, number]), "rgba(250,254,250,0.92)", 1.8, 0.95);
  for (let i = 0; i < 26; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    dab(ctx, p[0] + range(rng, -10, 10), p[1] + range(rng, -2, 2), range(rng, 1.4, 2.8), "#ffffff", range(rng, 0.55, 0.9), 0, 0, 1.8);
  }
  for (let i = 0; i < 40; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    const side = rng() < 0.5 ? -1 : 1;
    dab(ctx, p[0] + range(rng, -14, 14), p[1] + side * range(rng, 5, 11), range(rng, 6, 11), pick(rng, ["#46835c", "#5b9868", "#3c7555"]), 0.82, 1, rng() * 6, 1.3);
  }
  // footbridge over the stream
  const bp = stream[4];
  ctx.save();
  ctx.translate(bp[0], bp[1]);
  ctx.rotate(0.18);
  ctx.fillStyle = "#9b7048";
  ctx.fillRect(-13, -2.6, 26, 5.2);
  ctx.fillStyle = "#e8d3a8";
  ctx.fillRect(-13, -2.6, 26, 1.4);
  ctx.strokeStyle = "rgba(96,68,44,0.9)";
  ctx.lineWidth = 1.5;
  for (const bx of [-11, 11]) {
    ctx.beginPath();
    ctx.moveTo(bx, -2.6);
    ctx.lineTo(bx, -8);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-11, -8);
  ctx.lineTo(11, -8);
  ctx.stroke();
  ctx.restore();

  // orchard row with blossom
  orchardRow(ctx, rng, w * 0.5, crest(w * 0.5) + 118, w * 0.6, crest(w * 0.6) + 132, 7, true);

  // bigger tree clumps
  for (let i = 0; i < 26; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 12, 135);
    bush(ctx, rng, x, y, range(rng, 12, 24), rng() < 0.45);
  }
  bigTree(ctx, rng, w * 0.16, crest(w * 0.16) + 124, 24);
  bigTree(ctx, rng, w * 0.82, crest(w * 0.82) + 108, 21);

  // tiny farm buildings with warm roofs
  const houses: [number, number, number, number, string, string][] = [
    [w * 0.34, crest(w * 0.34) + 56, 22, 12, "#b8674c", "#f2ead4"],
    [w * 0.44, crest(w * 0.44) + 74, 16, 9, "#6d7d88", "#efe6d0"],
    [w * 0.7, crest(w * 0.7) + 58, 20, 11, "#a5583f", "#f6efdc"],
  ];
  for (const [hx, hy, hw, hh, rc, wc] of houses) fieldHouse(ctx, hx, hy, hw, hh, rc, wc);
  // chimney smoke on the red-roof farmhouse
  for (let i = 0; i < 5; i++) {
    dab(ctx, houses[0][0] + 4 + i * 4, houses[0][1] - 16 - i * 6, range(rng, 3, 5), "rgba(247,246,236,0.52)", 0.46 - i * 0.07, 1, 0, 1.2);
  }
  // poplar row and pines
  for (let i = 0; i < 6; i++) {
    const px = w * 0.08 + i * 15;
    poplar(ctx, rng, px, crest(px) + 78, range(rng, 30, 42));
  }
  for (let i = 0; i < 4; i++) {
    const px = w * 0.62 + i * 15 + range(rng, -3, 3);
    pineTree(ctx, rng, px, crest(px) + 44, range(rng, 32, 44));
  }
  // grazing sheep
  const sx0 = w * 0.56;
  const sy0 = crest(sx0) + 78;
  for (let i = 0; i < 12; i++) {
    sheep(ctx, rng, sx0 + range(rng, -46, 46), sy0 + range(rng, -10, 14), range(rng, 0.95, 1.25));
  }
  // hay bales
  for (let i = 0; i < 10; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 26, 110);
    dab(ctx, x, y, range(rng, 5, 8), pick(rng, ["#e2c06a", "#d4ae58", "#f0d287"]), 0.92, 1, 0, 1.15);
    dab(ctx, x + 1.6, y + 1.8, range(rng, 4, 6), "#a9873f", 0.42, 1, 0, 1.1);
  }
  // wind-swept fences
  for (let x = 20; x < w; x += 62) {
    const y = crest(x) + 92;
    if (rng() < 0.5) {
      ctx.fillStyle = "rgba(92,68,48,0.78)";
      ctx.fillRect(x, y - 12, 2.6, 13);
      ctx.fillRect(x + 12, y - 11, 2.6, 12);
      ctx.fillRect(x - 1, y - 10, 17, 2);
      ctx.fillRect(x - 1, y - 6, 17, 1.6);
    }
  }
  // wildflower drifts
  for (let i = 0; i < 90; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 12, 100);
    const col = pick(rng, ["#fffaf0", "#f9e9a0", "#f6c9b0", "#fff2b8", "#f3b2bf"]);
    const r = range(rng, 1.5, 2.8);
    for (let k = 0; k < 3; k++) {
      dab(ctx, x + range(rng, -5, 5), y + range(rng, -3, 3), r, col, range(rng, 0.6, 0.9), 2, rng() * 3, 1.3);
    }
  }
  // soft cloud shadows on the slopes
  for (let i = 0; i < 7; i++) {
    const x = range(rng, 0, w);
    dab(ctx, x, crest(x) + range(rng, 40, 150), range(rng, 48, 96), pick(rng, ["#376e55", "#427a5c"]), range(rng, 0.1, 0.17), 0, range(rng, -0.12, 0.12), range(rng, 2.4, 3.4));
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
  for (let i = 0; i < 140; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 10, 150);
    const light = rng() < 0.5;
    dab(ctx, x, y, range(rng, 16, 46), light ? pick(rng, ["#a5cf88", "#b9d995", "#cbe2a1"]) : pick(rng, ["#4d8b62", "#5c976a", "#3f7c58"]), range(rng, 0.2, 0.42), 1, range(rng, -0.2, 0.2), range(rng, 1.8, 3.2));
  }
  // tall grass blades catching the light along the crest
  for (let i = 0; i < 90; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, -2, 10);
    blade(ctx, x, y, range(rng, 9, 20), range(rng, -5, 5), pick(rng, ["#d3e79f", "#bfdd8f", "#e6f2b8", "#9ccb85"]), range(rng, 1.2, 2), 0.85);
    if (rng() < 0.3) {
      const tx = x + range(rng, -4, 4);
      const ty = y - range(rng, 10, 22);
      dab(ctx, tx, ty, range(rng, 3, 5), pick(rng, ["#f6efcf", "#fff7e0"]), 0.75, 1, 0.3, 1.9);
    }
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
  // a stone wall segment on the slope
  for (let x = w * 0.38; x < w * 0.5; x += 7) {
    const y = crest(x) + 44 + Math.sin(x * 0.01) * 3;
    dab(ctx, x, y, range(rng, 4, 6.5), pick(rng, ["#b7b2a3", "#c9c4b4", "#9c988c"]), 0.85, 1, rng() * 2, 1.25);
    dab(ctx, x + 2, y + 3.4, range(rng, 3, 5), "#6e756f", 0.45, 1, rng() * 2, 1.15);
  }
  // tree clumps, some darker
  for (let i = 0; i < 30; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 8, 120);
    bush(ctx, rng, x, y, range(rng, 14, 30), rng() < 0.42);
  }
  bigTree(ctx, rng, w * 0.2, crest(w * 0.2) + 62, 42);
  bigTree(ctx, rng, w * 0.8, crest(w * 0.8) + 78, 34);
  // small red-roof barn tucked into the ridge
  const bx = w * 0.6;
  fieldHouse(ctx, bx, crest(bx) + 52, 38, 22, "#a9563f", "#f0e7d0");
  ctx.fillStyle = "rgba(84,60,42,0.8)";
  ctx.fillRect(bx - 6, crest(bx) + 42, 12, 10);
  // poplars and pines accenting the slope
  for (let i = 0; i < 4; i++) {
    const px = w * 0.44 + i * 16;
    poplar(ctx, rng, px, crest(px) + 34, range(rng, 46, 62));
  }
  for (let i = 0; i < 4; i++) {
    const px = w * 0.68 + i * 16 + range(rng, -3, 3);
    pineTree(ctx, rng, px, crest(px) + 58, range(rng, 48, 64));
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
  // flower drifts (clustered, with leaves)
  for (let i = 0; i < 46; i++) {
    const cx = range(rng, 0, w);
    const cy = crest(cx) + range(rng, 6, 64);
    const col = pick(rng, ["#fffaf0", "#f9e9a0", "#f6c9b0", "#fff2b8", "#f4a9bb", "#f7e08a"]);
    const n = Math.floor(range(rng, 3, 7));
    for (let k = 0; k < n; k++) {
      const fx = cx + range(rng, -12, 12);
      const fy = cy + range(rng, -5, 5);
      dab(ctx, fx, fy, range(rng, 1.6, 3), col, range(rng, 0.65, 0.92), 2, rng() * 3, 1.3);
    }
    dab(ctx, cx + range(rng, -12, 12), cy + 3, range(rng, 5, 10), "#5f9a68", 0.35, 1, rng() * 6, 1.4);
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
      { key: "hamlet", w: stripW("fields", 0.21), h: 310, y: 390, f: 0.21, paint: (ctx) => paintFieldHamlet(ctx) },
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

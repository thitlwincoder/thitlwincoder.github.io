import { blade, curve, dab, mulberry, pick, range, type Ctx, type Rng } from "./engine";
import {
  CLOUD_H,
  CLOUD_W,
  paintGhibliCirrus,
  paintGhibliCloudBank,
  paintGhibliCumulus,
  paintSky,
} from "./backdrop";

/* ------------------------------------------------------------------ */
/*  Regions along the ride: Fields → Sea                               */
/* ------------------------------------------------------------------ */

export const VIEW_W = 1600;
export const VIEW_H = 900;
export const VIEW_CENTER_MIN = 800;
export const VIEW_CENTER_MAX = 6800;
const BLEND = 420;

export type RegionId = "fields" | "sea";

const BOUNDS: Record<RegionId, { start: number; end: number; ps: number; pe: number }> = {
  fields: { start: 0, end: 2900, ps: 0, pe: 2900 + BLEND },
  sea: { start: 2900, end: 7600, ps: 2900 - BLEND, pe: VIEW_CENTER_MAX },
};

const stripW = (id: RegionId, f: number) =>
  Math.ceil(VIEW_W + (BOUNDS[id].pe - BOUNDS[id].ps) * f);

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Region weights; `shift` moves a layer group's blend earlier/later for staggered fades. */
export function regionWeights(center: number, shift = 0): Record<RegionId, number> {
  const t = smoothstep(BOUNDS.fields.end - BLEND, BOUNDS.fields.end + BLEND, center + shift);
  return { fields: 1 - t, sea: t };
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
  strips: StripSpec[];
};

/** Sky and clouds are shared by every region, so the sky never swaps when the sea appears. */
export const SHARED_BACKDROP: { paintSky: (ctx: Ctx) => void; clouds: CloudSpec[] } = {
  paintSky: paintFieldSky,
  clouds: [
    { key: "cirrus", f: 0.02, drift: 2.2, paint: (ctx) => paintGhibliCirrus(ctx) },
    { key: "bank", f: 0.06, drift: 1.0, paint: (ctx) => paintGhibliCloudBank(ctx, "field") },
    { key: "cumulus", f: 0.12, drift: 2.6, paint: (ctx) => paintGhibliCumulus(ctx, "field") },
  ],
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
  const cols = dark ? ["#367056", "#44805e", "#2e644d", "#3c765a"] : ["#4b8a60", "#5e9c6c", "#77b074", "#69a56e"];
  // grounded shadow mass
  dab(ctx, x + r * 0.14, y + r * 0.22, r * 1.12, "#2c5a46", 0.34, 1, range(rng, -0.2, 0.2), 1.18);
  // overlapping mid clusters forming one rounded crown
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (0.05 + (i / (n - 1)) * 0.9) + range(rng, -0.2, 0.2);
    const d = r * range(rng, 0.18, 0.5);
    dab(
      ctx,
      x + Math.cos(a) * d,
      y + Math.sin(a) * d * 0.6 - r * 0.08,
      r * range(rng, 0.52, 0.72),
      pick(rng, cols),
      0.92,
      1,
      range(rng, -0.3, 0.3),
      1.16,
    );
  }
  dab(ctx, x + range(rng, -r * 0.16, r * 0.16), y - r * 0.2, r * 0.64, pick(rng, cols), 0.9, 1, rng() * 6, 1.2);
  // sunlit upper-left clumps
  for (let i = 0; i < 4; i++) {
    dab(
      ctx,
      x - r * range(rng, 0.1, 0.48),
      y - r * range(rng, 0.18, 0.56),
      r * range(rng, 0.28, 0.44),
      pick(rng, ["#9ccb80", "#8cc078", "#b3d98f", "#a9d489"]),
      range(rng, 0.55, 0.8),
      1,
      range(rng, -0.4, 0.2),
      1.15,
    );
  }
  // dark hollow on the shaded side
  dab(ctx, x + r * 0.34, y + r * 0.22, r * 0.42, "#2f6049", 0.36, 1, 0.3, 1.2);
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
  const roofH = h * 0.66;
  const left = x - w / 2;
  const right = x + w / 2;
  const eaveY = y - h;
  const ridgeY = eaveY - roofH;
  const overhang = Math.max(2, w * 0.1);
  const detail = w >= 17;
  // wall block: warm lit left edge, cool shaded right flank, stone footing, corner post
  ctx.fillStyle = wallCol;
  ctx.fillRect(left, eaveY, w, h);
  ctx.fillStyle = "rgba(72,80,70,0.24)";
  ctx.fillRect(x + w * 0.06, eaveY, w * 0.44, h);
  ctx.fillStyle = "rgba(255,246,226,0.35)";
  ctx.fillRect(left, eaveY, w * 0.2, h);
  ctx.fillStyle = "rgba(110,104,92,0.55)";
  ctx.fillRect(left, y - Math.max(1, h * 0.12), w, Math.max(1, h * 0.12));
  ctx.fillStyle = "rgba(92,66,46,0.6)";
  ctx.fillRect(left, eaveY, Math.max(1, w * 0.045), h);
  // roof: base colour, sunlit left slope, cool right slope, ridge line
  ctx.fillStyle = roofCol;
  ctx.beginPath();
  ctx.moveTo(left - overhang, eaveY + 1.5);
  ctx.lineTo(x - w * 0.18, ridgeY);
  ctx.lineTo(x + w * 0.18, ridgeY);
  ctx.lineTo(right + overhang, eaveY + 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,239,206,0.42)";
  ctx.beginPath();
  ctx.moveTo(left - overhang, eaveY + 1.5);
  ctx.lineTo(x - w * 0.18, ridgeY);
  ctx.lineTo(x - w * 0.02, ridgeY);
  ctx.lineTo(x - w * 0.2, eaveY + 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(64,72,86,0.24)";
  ctx.beginPath();
  ctx.moveTo(x + w * 0.2, eaveY + 1.5);
  ctx.lineTo(x + w * 0.04, ridgeY);
  ctx.lineTo(x + w * 0.18, ridgeY);
  ctx.lineTo(right + overhang, eaveY + 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,244,216,0.55)";
  ctx.fillRect(x - w * 0.18, ridgeY, w * 0.36, Math.max(1, roofH * 0.07));
  // tile courses and eaves shadow
  if (detail) {
    ctx.strokeStyle = "rgba(70,48,38,0.34)";
    ctx.lineWidth = 0.7;
    for (let k = 1; k <= 2; k++) {
      const ty = ridgeY + roofH * (k / 3);
      const half = w * 0.18 + (w * 0.5 + overhang - w * 0.18) * (k / 3);
      ctx.beginPath();
      ctx.moveTo(x - half, ty);
      ctx.lineTo(x + half, ty);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "rgba(54,60,58,0.34)";
  ctx.fillRect(left, eaveY + 1.5, w, Math.max(1, h * 0.13));
  // chimney with cap
  const cx = x + w * 0.15;
  const cw = Math.max(1.8, w * 0.085);
  ctx.fillStyle = "#b3a18c";
  ctx.fillRect(cx, ridgeY + roofH * 0.08, cw, roofH * 0.82);
  ctx.fillStyle = "rgba(78,64,52,0.55)";
  ctx.fillRect(cx + cw * 0.55, ridgeY + roofH * 0.08, cw * 0.45, roofH * 0.82);
  ctx.fillStyle = "#6d5c4c";
  ctx.fillRect(cx - cw * 0.2, ridgeY + roofH * 0.05, cw * 1.4, Math.max(1, roofH * 0.12));
  // warm lit windows with frames, plus door
  const winY = eaveY + h * 0.26;
  const winH = Math.max(1.8, h * 0.3);
  const winW = Math.max(1.6, w * 0.12);
  const wins = detail ? [x - w * 0.34, x + w * 0.2] : [x - w * 0.32, x + w * 0.12];
  for (const wx of wins) {
    ctx.fillStyle = "#5f4d3c";
    ctx.fillRect(wx - 0.6, winY - 0.6, winW + 1.2, winH + 1.2);
    ctx.fillStyle = "rgba(255,228,150,0.92)";
    ctx.fillRect(wx, winY, winW, winH);
    if (detail) {
      ctx.fillStyle = "rgba(92,68,46,0.8)";
      ctx.fillRect(wx + winW / 2 - 0.4, winY, 0.8, winH);
      ctx.fillRect(wx, winY + winH * 0.48, winW, 0.8);
    }
  }
  const dw = Math.max(2, w * 0.11);
  const dh = h * 0.56;
  ctx.fillStyle = "rgba(70,50,36,0.85)";
  ctx.fillRect(x - dw / 2 - 0.6, y - dh - 0.6, dw + 1.2, dh + 0.6);
  ctx.fillStyle = "#8a5f3f";
  ctx.fillRect(x - dw / 2, y - dh, dw, dh);
  if (detail) {
    ctx.fillStyle = "rgba(50,34,24,0.65)";
    ctx.fillRect(x - dw / 2, y - dh, dw * 0.42, dh);
  }
}

/** Red-roofed barn with X-braced doors and a hayloft under the gable. */
function barn(ctx: Ctx, x: number, y: number, w: number, h: number, roofCol = "#a9563f", wallCol = "#efe2c8") {
  fieldHouse(ctx, x, y, w, h, roofCol, wallCol);
  const dw = w * 0.34;
  const dh = h * 0.62;
  const dx = x - w * 0.08 - dw / 2;
  const dy = y - dh;
  ctx.fillStyle = "#7d5638";
  ctx.fillRect(dx, dy, dw, dh);
  ctx.fillStyle = "rgba(50,34,22,0.6)";
  ctx.fillRect(dx, dy, dw * 0.46, dh);
  ctx.strokeStyle = "rgba(246,232,200,0.72)";
  ctx.lineWidth = Math.max(0.8, w * 0.02);
  ctx.strokeRect(dx + 0.6, dy + 0.6, dw - 1.2, dh - 1.2);
  ctx.beginPath();
  ctx.moveTo(dx + 1, dy + 1);
  ctx.lineTo(dx + dw - 1, dy + dh - 1);
  ctx.moveTo(dx + dw - 1, dy + 1);
  ctx.lineTo(dx + 1, dy + dh - 1);
  ctx.stroke();
  // hayloft opening + hoist beam
  const lw = w * 0.14;
  const lh = h * 0.22;
  const lx = x - lw / 2;
  const ly = y - h - h * 0.56;
  ctx.fillStyle = "rgba(58,44,32,0.82)";
  ctx.fillRect(lx, ly, lw, lh);
  ctx.fillStyle = "#d8b66a";
  ctx.fillRect(lx + 0.7, ly + lh * 0.5, lw - 1.4, lh * 0.44);
  ctx.strokeStyle = "#6b5139";
  ctx.lineWidth = Math.max(1, w * 0.022);
  ctx.beginPath();
  ctx.moveTo(x, ly);
  ctx.lineTo(x, ly - h * 0.16);
  ctx.lineTo(x + w * 0.09, ly - h * 0.12);
  ctx.stroke();
}

/** Proper post-and-rail fence that follows a terrain function. */
function fenceRun(
  ctx: Ctx,
  rng: Rng,
  x0: number,
  x1: number,
  yAt: (x: number) => number,
  step: number,
  postH: number,
  alpha = 0.85,
) {
  const posts: [number, number][] = [];
  for (let x = x0; x <= x1; x += step) {
    posts.push([x + range(rng, -step * 0.12, step * 0.12), yAt(x) + range(rng, -1.5, 1.5)]);
  }
  for (let i = 0; i < posts.length - 1; i++) {
    const [ax, ay] = posts[i];
    const [bx, by] = posts[i + 1];
    for (const off of [postH * 0.74, postH * 0.38]) {
      curve(ctx, [[ax, ay - off], [bx, by - off]], "rgba(126,94,64,0.9)", Math.max(1.3, postH * 0.13), alpha);
      curve(ctx, [[ax, ay - off - 0.7], [bx, by - off - 0.7]], "rgba(214,178,132,0.62)", Math.max(0.7, postH * 0.05), alpha * 0.85);
    }
  }
  for (const [px, py] of posts) {
    ctx.fillStyle = "rgba(94,68,46,0.92)";
    ctx.fillRect(px - postH * 0.09, py - postH, postH * 0.18, postH);
    ctx.fillStyle = "rgba(206,168,122,0.75)";
    ctx.fillRect(px - postH * 0.09, py - postH, postH * 0.07, postH);
    ctx.fillStyle = "rgba(120,88,58,0.9)";
    ctx.fillRect(px - postH * 0.12, py - postH - postH * 0.06, postH * 0.24, postH * 0.07);
  }
}

/** Conical haystack with sunlit flank and loose straw. */
function haystack(ctx: Ctx, rng: Rng, x: number, y: number, r: number) {
  dab(ctx, x + r * 0.25, y + r * 0.15, r * 1.05, "#2f5a45", 0.28, 1, 0, 1.6);
  ctx.save();
  ctx.fillStyle = "#c79b4c";
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.quadraticCurveTo(x - r * 0.72, y - r * 0.9, x, y - r * 1.22);
  ctx.quadraticCurveTo(x + r * 0.72, y - r * 0.9, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e8c877";
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.quadraticCurveTo(x - r * 0.72, y - r * 0.9, x, y - r * 1.22);
  ctx.lineTo(x - r * 0.1, y - r * 0.4);
  ctx.lineTo(x - r * 0.28, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(120,86,38,0.42)";
  ctx.beginPath();
  ctx.moveTo(x + r * 0.15, y - r * 1.1);
  ctx.quadraticCurveTo(x + r * 0.8, y - r * 0.78, x + r, y);
  ctx.lineTo(x + r * 0.3, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  for (let k = 0; k < 4; k++) {
    const t = range(rng, -0.7, 0.7);
    blade(
      ctx,
      x + t * r,
      y - range(rng, 0, r * 0.3),
      r * range(rng, 0.5, 0.9),
      t * r * 0.5,
      pick(rng, ["#f3d98f", "#b58c42", "#ffe7a8"]),
      Math.max(0.9, r * 0.07),
      0.75,
    );
  }
}

/** Wildflower cluster with stems, leaves and a leafy base. */
function flowerCluster(ctx: Ctx, rng: Rng, x: number, y: number, scale = 1) {
  const cols = pick(rng, [
    ["#fffaf0", "#ffffff", "#fff3dd"],
    ["#ffe27a", "#f9d257", "#fff0a6"],
    ["#f6b3c2", "#f7a3b6", "#ffd6dd"],
    ["#f5b48e", "#f08f72", "#ffd0b0"],
    ["#c9b8ef", "#b49ce6", "#e6dcfa"],
  ]);
  const n = Math.round(range(rng, 3, 6));
  dab(ctx, x + range(rng, -3, 3) * scale, y + 2 * scale, 6 * scale, "#5b9566", 0.5, 1, rng() * 6, 1.5);
  for (let k = 0; k < n; k++) {
    const fx = x + range(rng, -11, 11) * scale;
    const fy = y + range(rng, -5, 5) * scale;
    const h = range(rng, 4, 9) * scale;
    blade(
      ctx,
      fx,
      fy + h * 0.3,
      h,
      range(rng, -2.5, 2.5) * scale,
      pick(rng, ["#4f8c5f", "#6aa370", "#3f7854"]),
      Math.max(0.8, 1.1 * scale),
      0.7,
    );
    dab(
      ctx,
      fx + range(rng, -1.5, 1.5) * scale,
      fy - h * 0.35,
      range(rng, 1.6, 2.7) * scale,
      pick(rng, cols),
      range(rng, 0.78, 0.95),
      2,
      rng() * 3,
      1.35,
    );
    if (scale > 0.9) dab(ctx, fx + range(rng, -1, 1) * scale, fy - h * 0.35, 0.9 * scale, "#ffe9a0", 0.8, 0, 0, 1.2);
  }
  dab(ctx, x - 5 * scale, y + 2 * scale, 2.6 * scale, "#6da273", 0.7, 2, range(rng, -0.8, -0.2), 1.6);
  dab(ctx, x + 5 * scale, y + 1 * scale, 2.4 * scale, "#5b9566", 0.66, 2, range(rng, 0.2, 0.8), 1.6);
}

/** Pampas plume on arching stems with a tufted base. */
function pampas(ctx: Ctx, rng: Rng, x: number, y: number, s: number) {
  for (let i = 0; i < 3; i++) {
    const lean = range(rng, -7, 7) * s;
    const h = range(rng, 16, 26) * s;
    const bx = x + (i - 1) * 2.5 * s;
    blade(ctx, bx, y, h, lean, pick(rng, ["#b9c98a", "#c9d69b", "#a4b97c"]), Math.max(1, 1.3 * s), 0.8);
    const px = bx + lean;
    const py = y - h;
    const tilt = lean * 0.035;
    dab(ctx, px, py, 4.4 * s, "#f3ecd8", 0.85, 1, tilt, 2.2);
    dab(ctx, px + 1.2 * s, py + 1.4 * s, 3.2 * s, "#dccfae", 0.72, 1, tilt, 1.9);
    dab(ctx, px - 1.2 * s, py - 1.4 * s, 2.4 * s, "#fffaf0", 0.85, 1, tilt, 1.8);
  }
  for (let k = 0; k < 3; k++) {
    blade(
      ctx,
      x + range(rng, -4, 4) * s,
      y + 1,
      range(rng, 8, 15) * s,
      range(rng, -7, 7) * s,
      pick(rng, ["#7fb078", "#8fbf80", "#6ea26e"]),
      Math.max(0.9, 1.1 * s),
      0.85,
    );
  }
}

/** Mossy boulder: cool underside, mid plane, sunlit facet, moss cap. */
function boulder(ctx: Ctx, rng: Rng, x: number, y: number, r: number, mossy = true) {
  const cols = pick(rng, [
    ["#c9c1ad", "#a29a88", "#7b7568"],
    ["#cfc5ae", "#a89e88", "#80775f"],
    ["#bdb7a8", "#989284", "#6f6b61"],
  ]);
  dab(ctx, x + r * 0.2, y + r * 0.3, r * 1.05, "#2f5545", 0.34, 1, 0, 1.5);
  dab(ctx, x, y, r * 1.02, cols[2], 0.95, 1, range(rng, -0.3, 0.3), 1.12);
  dab(ctx, x - r * 0.12, y - r * 0.14, r * 0.9, cols[1], 0.96, 1, range(rng, -0.3, 0.3), 1.06);
  dab(ctx, x - r * 0.3, y - r * 0.36, r * 0.58, cols[0], 0.92, 1, range(rng, -0.3, 0.3), 1.05);
  dab(ctx, x - r * 0.42, y - r * 0.5, r * 0.26, "#f3ecd9", 0.8, 1, -0.3, 1.2);
  if (mossy && r > 5) {
    for (let k = 0; k < 3; k++) {
      dab(
        ctx,
        x - r * range(rng, 0.05, 0.55),
        y - r * range(rng, 0.42, 0.72),
        r * range(rng, 0.3, 0.46),
        pick(rng, ["#6ea36a", "#84b676", "#5e9462"]),
        range(rng, 0.7, 0.9),
        1,
        range(rng, -0.4, 0.4),
        1.15,
      );
    }
  }
  if (mossy && r > 8 && rng() < 0.6) {
    dab(
      ctx,
      x + range(rng, -r * 0.9, r * 0.9),
      y + r * 0.18,
      range(rng, 1.4, 2.2),
      pick(rng, ["#fffaf0", "#fbe28a", "#f7b8c4"]),
      0.85,
      2,
      rng() * 3,
      1.2,
    );
  }
}

function poplar(ctx: Ctx, rng: Rng, x: number, y: number, h: number) {
  curve(ctx, [[x, y], [x + h * 0.012, y - h * 0.34]], "#5b4734", Math.max(1.5, h * 0.042), 0.92);
  curve(ctx, [[x - h * 0.008, y], [x - h * 0.004, y - h * 0.3]], "rgba(164,128,92,0.6)", Math.max(0.8, h * 0.018), 0.6);
  const layers = 6;
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const cy = y - h * (0.2 + t * 0.74);
    const w = h * (0.155 - 0.1 * Math.abs(t - 0.38)) * range(rng, 0.88, 1.1);
    const lean = range(rng, -0.32, 0.32);
    // cool shaded right flank
    dab(ctx, x + w * 0.34, cy + w * 0.16, w * 0.88, pick(rng, ["#356f52", "#2f654c", "#3d7857"]), 0.9, 1, lean, 1.42);
    // mid green body with warm lit left edge
    dab(ctx, x - w * 0.06, cy, w * 0.8, pick(rng, ["#4a8860", "#538f64", "#5d996b"]), 0.92, 1, lean, 1.32);
    dab(ctx, x - w * 0.6, cy - w * 0.24, w * 0.44, pick(rng, ["#8fc17e", "#a2cf8a", "#7fb374"]), range(rng, 0.62, 0.86), 1, lean - 0.2, 1.2);
  }
  dab(ctx, x - h * 0.01, y - h * 0.95, h * 0.055, "#6da56c", 0.9, 1, 0.1, 1.3);
  dab(ctx, x - h * 0.025, y - h * 0.88, h * 0.038, "#a6d18c", 0.72, 1, -0.2, 1.1);
}

function pineTree(ctx: Ctx, rng: Rng, x: number, y: number, h: number) {
  curve(ctx, [[x, y], [x + h * 0.01, y - h * 0.82]], "#4d3a2b", Math.max(1.8, h * 0.058), 0.95);
  curve(ctx, [[x - h * 0.018, y - h * 0.08], [x - h * 0.01, y - h * 0.72]], "rgba(150,112,78,0.55)", Math.max(0.9, h * 0.016), 0.65);
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const cy = y - h * (0.26 + t * 0.66);
    const tw = h * (0.3 - t * 0.18);
    // cool underside of the tier
    dab(ctx, x + tw * 0.14, cy + tw * 0.16, tw * 0.92, pick(rng, ["#295a46", "#2f644e", "#255440"]), 0.92, 1, range(rng, -0.3, 0.3), 1.42);
    // mid needles
    dab(ctx, x, cy, tw * 0.86, pick(rng, ["#367059", "#3f7c5f", "#34705a"]), 0.92, 1, range(rng, -0.45, 0.45), 1.5);
    // sunlit upper-left branch tips
    for (let k = 0; k < 2; k++) {
      dab(
        ctx,
        x - tw * range(rng, 0.25, 0.55),
        cy - tw * range(rng, 0.06, 0.22),
        tw * range(rng, 0.34, 0.5),
        pick(rng, ["#7eb076", "#8fc07e", "#6ea26c"]),
        range(rng, 0.62, 0.86),
        1,
        range(rng, -0.5, -0.1),
        1.3,
      );
    }
  }
  dab(ctx, x, y - h * 0.97, h * 0.045, "#6ca171", 0.92, 1, 0.1, 1.4);
  dab(ctx, x - h * 0.02, y - h * 0.94, h * 0.035, "#a3cd8a", 0.72, 1, 0.2, 1.1);
}

function bigTree(ctx: Ctx, rng: Rng, x: number, y: number, r: number) {
  // soft ground shadow pooling under the trunk
  dab(ctx, x + r * 0.12, y + r * 0.08, r * 0.86, "#274f3d", 0.34, 1, 0, 1.7);
  dab(ctx, x + r * 0.3, y + r * 0.1, r * 0.62, "#274f3d", 0.24, 1, 0, 1.9);
  // trunk with root flare
  ctx.save();
  ctx.fillStyle = "#5a4032";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.2, y + r * 0.04);
  ctx.quadraticCurveTo(x - r * 0.11, y - r * 0.34, x - r * 0.085, y - r * 0.9);
  ctx.lineTo(x + r * 0.11, y - r * 0.9);
  ctx.quadraticCurveTo(x + r * 0.13, y - r * 0.34, x + r * 0.26, y + r * 0.04);
  ctx.closePath();
  ctx.fill();
  // bark: lit left flank, shaded right flank, grooves
  curve(ctx, [[x - r * 0.15, y], [x - r * 0.08, y - r * 0.42], [x - r * 0.07, y - r * 0.86]], "#8a6548", Math.max(1.6, r * 0.07), 0.85);
  curve(ctx, [[x + r * 0.13, y - r * 0.04], [x + r * 0.09, y - r * 0.44], [x + r * 0.085, y - r * 0.86]], "#3f2d24", Math.max(1.8, r * 0.1), 0.7);
  curve(ctx, [[x - r * 0.02, y - r * 0.06], [x - r * 0.01, y - r * 0.44], [x + r * 0.01, y - r * 0.8]], "#4a3428", Math.max(1, r * 0.035), 0.55);
  // main limbs reaching out under the crown
  const limbs: [number, number, number, number][] = [
    [-0.74, -1.08, 0.12, 0.07],
    [0.76, -1.12, 0.11, 0.065],
    [-0.42, -1.42, 0.095, 0.055],
    [0.5, -1.5, 0.09, 0.05],
    [0.06, -1.66, 0.08, 0.05],
    [-0.98, -1.34, 0.06, 0.04],
    [1.02, -1.4, 0.06, 0.04],
  ];
  for (const [tx, ty, tw, tw2] of limbs) {
    const ex = x + tx * r;
    const ey = y + ty * r;
    const mx = x + tx * r * 0.52 + range(rng, -r * 0.05, r * 0.05);
    const my = y - r * 0.78 + (ty + 1.1) * r * 0.2;
    curve(ctx, [[x + tx * r * 0.16, y - r * 0.64], [mx, my], [ex, ey]], "#5a4032", Math.max(1.8, r * tw), 0.95);
    curve(ctx, [[x + tx * r * 0.16, y - r * 0.66], [mx - 1, my - 1], [ex, ey - 1]], "rgba(146,106,74,0.7)", Math.max(1, r * tw2), 0.55);
    if (r > 26) {
      curve(
        ctx,
        [[mx, my], [mx + tx * r * 0.18 + range(rng, -r * 0.12, r * 0.12), my - r * 0.16]],
        "#5a4032",
        Math.max(1.2, r * 0.035),
        0.85,
      );
    }
  }
  ctx.restore();
  // layered crown around a crown centre above the trunk
  const cy = y - r * 1.34;
  const rx = r * 1.22;
  const ry = r * 0.86;
  // deep cool underside pockets
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * (0.06 + (i / 9) * 0.88);
    const dx = Math.cos(a) * rx * range(rng, 0.5, 0.86);
    const dy = Math.sin(a) * ry * range(rng, 0.26, 0.52) + ry * 0.28;
    dab(ctx, x + dx, cy + dy, r * range(rng, 0.34, 0.48), pick(rng, ["#2a5d47", "#2f664d", "#265642"]), 0.92, 1, range(rng, -0.4, 0.4), 1.16);
  }
  // mid foliage masses overlapping around the crown
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * 0.98;
    dab(
      ctx,
      x + Math.cos(a) * rx * d,
      cy + Math.sin(a) * ry * d,
      r * range(rng, 0.26, 0.42),
      pick(rng, ["#3f7c58", "#49865e", "#559366", "#4b8a5f", "#3a7654"]),
      0.93,
      1,
      a + range(rng, -0.5, 0.5),
      range(rng, 1.08, 1.32),
    );
  }
  // sunlit upper-left clusters
  for (let i = 0; i < 18; i++) {
    const a = -Math.PI * range(rng, 0.38, 1.12);
    const d = Math.sqrt(rng()) * 0.86;
    dab(
      ctx,
      x + Math.cos(a) * rx * d * 1.02,
      cy + Math.sin(a) * ry * d * 1.02,
      r * range(rng, 0.2, 0.34),
      pick(rng, ["#83b878", "#8fc17c", "#9dcc84", "#76ad70", "#aad28c"]),
      range(rng, 0.62, 0.88),
      1,
      a + range(rng, -0.4, 0.4),
      range(rng, 1.05, 1.25),
    );
  }
  // crisp warm rim clumps catching the light along the top-left edge
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * range(rng, 0.42, 1.02);
    dab(
      ctx,
      x + Math.cos(a) * rx * range(rng, 0.72, 1.02),
      cy + Math.sin(a) * ry * range(rng, 0.7, 1.02),
      r * range(rng, 0.1, 0.18),
      pick(rng, ["#c4e09d", "#d0e6a8", "#b9d995", "#e0efb4"]),
      range(rng, 0.66, 0.9),
      2,
      range(rng, -0.5, 0.2),
      1.15,
    );
  }
  // leaf accents breaking up the dome silhouette
  for (let i = 0; i < 8; i++) {
    const a = rng() * Math.PI * 2;
    dab(
      ctx,
      x + Math.cos(a) * rx * range(rng, 0.82, 1.05),
      cy + Math.sin(a) * ry * range(rng, 0.7, 1.02),
      r * range(rng, 0.1, 0.16),
      pick(rng, ["#5d9a68", "#6da872", "#4f8c61"]),
      range(rng, 0.7, 0.9),
      2,
      rng() * Math.PI,
      range(rng, 1.2, 1.6),
    );
  }
}

function orchardRow(ctx: Ctx, rng: Rng, x0: number, y0: number, x1: number, y1: number, count: number, blossom: boolean) {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = x0 + (x1 - x0) * t + range(rng, -6, 6);
    const y = y0 + (y1 - y0) * t + range(rng, -3, 3);
    const r = range(rng, 8, 12);
    // small trunk + ground shadow
    curve(ctx, [[x, y + 1], [x + range(rng, -1, 1), y - r * 0.6]], "#5f4b3a", Math.max(1.2, r * 0.16), 0.85);
    dab(ctx, x + r * 0.2, y + r * 0.2, r * 1.02, "#35664f", 0.34, 1, 0, 1.2);
    // layered canopy clusters
    dab(ctx, x + r * 0.12, y - r * 0.86, r * 0.94, pick(rng, ["#40795a", "#376f54", "#4a8460"]), 0.94, 0, range(rng, -0.2, 0.2), 1.14);
    for (let k = 0; k < 4; k++) {
      const a = rng() * Math.PI * 2;
      const d = r * range(rng, 0.12, 0.55);
      const tint = blossom
        ? pick(rng, ["#6ba676", "#7db578", "#8cc280", "#5f9c70"])
        : pick(rng, ["#4d8c61", "#5b996a", "#6da876", "#4a8560"]);
      dab(ctx, x + Math.cos(a) * d, y - r * 1.05 + Math.sin(a) * d * 0.62, r * range(rng, 0.42, 0.62), tint, 0.92, 1, rng() * 6, 1.15);
    }
    // sunlit upper-left foliage
    dab(ctx, x - r * 0.34, y - r * 1.42, r * 0.46, pick(rng, ["#8ec280", "#9dcc86"]), 0.72, 1, range(rng, -0.5, 0), 1.12);
    if (blossom) {
      const cn = r > 10 ? 2 : 1;
      for (let c = 0; c < cn; c++) {
        const bx = x + range(rng, -r * 0.5, r * 0.5);
        const by = y - r * range(rng, 0.72, 1.42);
        const col = pick(rng, ["#fff1f0", "#ffd9de", "#ffe8d8", "#ffffff"]);
        for (let k = 0; k < 3; k++) {
          dab(
            ctx,
            bx + range(rng, -r * 0.22, r * 0.22),
            by + range(rng, -r * 0.16, r * 0.16),
            range(rng, 1.5, 2.5),
            col,
            range(rng, 0.75, 0.95),
            2,
            rng() * 3,
            1.3,
          );
        }
      }
    } else {
      for (let k = 0; k < 3; k++) {
        dab(
          ctx,
          x + range(rng, -r * 0.5, r * 0.5),
          y - r * range(rng, 0.7, 1.35),
          range(rng, 1.4, 2.3),
          pick(rng, ["#f2a07e", "#e98064", "#f7c06f"]),
          0.85,
          2,
          rng() * 3,
          1.2,
        );
      }
    }
  }
}

function sheep(ctx: Ctx, rng: Rng, x: number, y: number, s = 1) {
  const face = rng() < 0.82 ? -1 : 1;
  // soft ground shadow
  dab(ctx, x + 0.5 * s, y + 2.7 * s, 3.4 * s, "#355f4a", 0.22, 1, 0, 1.9);
  // slender dark legs
  ctx.fillStyle = "rgba(62,52,43,0.88)";
  const legs: [number, number][] = [
    [-1.25, 0.2],
    [-0.55, 0.35],
    [0.7, 0.3],
    [1.35, 0.15],
  ];
  for (const [lx, lean] of legs) {
    ctx.save();
    ctx.translate(x + lx * s, y + 1.3 * s);
    ctx.rotate(lean * 0.16 * face);
    ctx.fillRect(-0.42 * s, 0, 0.84 * s, 2.1 * s);
    ctx.restore();
  }
  // woolly body: overlapping fleece clumps, cool belly, warm lit back
  dab(ctx, x + 0.25 * s, y + 0.4 * s, 2.9 * s, "#d8d2bf", 0.95, 1, 0.2, 1.42);
  dab(ctx, x - 0.1 * s, y - 0.1 * s, 2.7 * s, "#ece6d2", 0.96, 1, 0.15, 1.42);
  dab(ctx, x - 0.75 * s, y - 0.55 * s, 1.9 * s, "#f8f4e6", 0.9, 1, 0.1, 1.32);
  dab(ctx, x + 1.55 * s, y + 0.1 * s, 1.35 * s, "#f2eddc", 0.9, 1, 0.2, 1.25);
  dab(ctx, x + 0.9 * s, y + 0.75 * s, 1.5 * s, "#c2bca9", 0.5, 1, 0.1, 1.5);
  dab(ctx, x + 2.35 * s * -face, y - 0.05 * s, 0.8 * s, "#f5f0e0", 0.9, 1, 0, 1.1);
  // dark head with muzzle and ear on the facing side
  const hx = x + 2.55 * s * face;
  const hy = y - 0.55 * s;
  const rot = face < 0 ? 0.32 : Math.PI - 0.32;
  dab(ctx, hx, hy, 1.45 * s, "#4a4037", 0.96, 1, rot, 1.22);
  dab(ctx, hx + 0.55 * s * face, hy + 0.28 * s, 0.95 * s, "#39322b", 0.92, 1, rot, 1.15);
  dab(ctx, hx - 0.5 * s * face, hy - 0.9 * s, 0.55 * s, "#4a4037", 0.9, 1, rot, 1.25);
  // pale wool cap at the poll
  dab(ctx, x + 1.75 * s * face, y - 0.6 * s, 1.05 * s, "#f3eedf", 0.92, 1, 0, 1.05);
}

function windmill(ctx: Ctx, x: number, y: number, s: number, roofCol: string) {
  ctx.fillStyle = "rgba(126,120,104,0.75)";
  ctx.fillRect(x - 8.4 * s, y - 3 * s, 16.8 * s, 3 * s);
  ctx.fillStyle = "#f0e8d5";
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, y - 3 * s);
  ctx.lineTo(x - 3.4 * s, y - 24 * s);
  ctx.lineTo(x + 3.4 * s, y - 24 * s);
  ctx.lineTo(x + 7 * s, y - 3 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(86,88,80,0.28)";
  ctx.beginPath();
  ctx.moveTo(x + 1.1 * s, y - 3 * s);
  ctx.lineTo(x + 0.7 * s, y - 24 * s);
  ctx.lineTo(x + 3.4 * s, y - 24 * s);
  ctx.lineTo(x + 7 * s, y - 3 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,246,220,0.6)";
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, y - 3 * s);
  ctx.lineTo(x - 3.4 * s, y - 24 * s);
  ctx.lineTo(x - 2.4 * s, y - 24 * s);
  ctx.lineTo(x - 5.4 * s, y - 3 * s);
  ctx.closePath();
  ctx.fill();
  // door, window and wrap-around gallery
  ctx.fillStyle = "rgba(84,62,44,0.85)";
  ctx.fillRect(x - 1.4 * s, y - 7.6 * s, 2.8 * s, 4.8 * s);
  ctx.fillStyle = "rgba(255,232,170,0.9)";
  ctx.fillRect(x - 0.6 * s, y - 17.4 * s, 1.4 * s, 2.2 * s);
  ctx.fillStyle = "#7c6a55";
  ctx.fillRect(x - 5.8 * s, y - 22.4 * s, 11.6 * s, 1.3 * s);
  ctx.fillStyle = "rgba(255,240,214,0.5)";
  ctx.fillRect(x - 5.8 * s, y - 22.4 * s, 11.6 * s, 0.5 * s);
  // cap roof
  ctx.fillStyle = roofCol;
  ctx.beginPath();
  ctx.moveTo(x - 5 * s, y - 24 * s);
  ctx.lineTo(x, y - 31.5 * s);
  ctx.lineTo(x + 5 * s, y - 24 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,236,200,0.4)";
  ctx.beginPath();
  ctx.moveTo(x - 5 * s, y - 24 * s);
  ctx.lineTo(x, y - 31.5 * s);
  ctx.lineTo(x - 1.4 * s, y - 24 * s);
  ctx.closePath();
  ctx.fill();
  // tail pole
  ctx.strokeStyle = "#6b5540";
  ctx.lineWidth = Math.max(1, 1.4 * s);
  ctx.beginPath();
  ctx.moveTo(x + 2.6 * s, y - 25 * s);
  ctx.lineTo(x + 8.4 * s, y - 15 * s);
  ctx.stroke();
  // lattice sails
  ctx.save();
  ctx.translate(x - 5 * s, y - 24.6 * s);
  ctx.strokeStyle = "#6b5540";
  ctx.lineWidth = Math.max(1.1, 1.5 * s);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -16.5 * s);
    ctx.stroke();
    ctx.fillStyle = "rgba(247,241,225,0.92)";
    ctx.beginPath();
    ctx.moveTo(1.2 * s, -4 * s);
    ctx.lineTo(4.6 * s, -5.5 * s);
    ctx.lineTo(4.6 * s, -15.5 * s);
    ctx.lineTo(1.2 * s, -16.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(120,96,68,0.75)";
    ctx.lineWidth = Math.max(0.7, 0.7 * s);
    for (const sy of [-7.2, -10.4, -13.4]) {
      ctx.beginPath();
      ctx.moveTo(1.2 * s, sy * s);
      ctx.lineTo(4.6 * s, (sy - 0.8) * s);
      ctx.stroke();
    }
    ctx.strokeStyle = "#6b5540";
    ctx.lineWidth = Math.max(1.1, 1.5 * s);
  }
  ctx.restore();
  ctx.fillStyle = "#5a4736";
  ctx.beginPath();
  ctx.arc(x - 5 * s, y - 24.6 * s, 1.9 * s, 0, Math.PI * 2);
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
  // two small distant flocks of birds gliding high in the summer sky
  const flock = (cx: number, cy: number, count: number, s: number, seed: number) => {
    const rng = mulberry(seed);
    const col = "rgba(38,58,84,0.62)";
    for (let i = 0; i < count; i++) {
      const rank = Math.ceil(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const x = cx + i * range(rng, 15, 23) + range(rng, -5, 5);
      const y = cy + side * rank * range(rng, 6.5, 10.5) + Math.sin(i * 1.7) * 3.5;
      const bs = s * range(rng, 0.76, 1.16);
      const flap = range(rng, 0.35, 0.72);
      curve(ctx, [[x - bs * 2.1, y - bs * flap], [x - bs * 0.9, y - bs * 0.1], [x, y + bs * 0.34]], col, 1.05, 0.74);
      curve(ctx, [[x, y + bs * 0.34], [x + bs * 0.9, y - bs * 0.24], [x + bs * 2.2, y - bs * flap * 0.9]], col, 1.05, 0.74);
    }
  };
  flock(286, 158, 6, 3.3, 20260811);
  flock(1228, 236, 5, 2.7, 20260812);
}

function paintFieldFar(ctx: Ctx) {
  const w = stripW("fields", 0.16);
  const h = 300;
  const rng = mulberry(3111);

  // farthest pale ridge, a barely-there silhouette behind the valley wall
  const ridgeBack = (x: number) => 30 + Math.sin(x * 0.0014 + 0.3) * 9 + Math.sin(x * 0.0039 + 1.8) * 5;
  const gb = ctx.createLinearGradient(0, 10, 0, 120);
  gb.addColorStop(0, "rgba(196,216,218,0.72)");
  gb.addColorStop(0.6, "rgba(186,208,206,0.6)");
  gb.addColorStop(1, "rgba(172,198,192,0.24)");
  ridgeFill(ctx, w, ridgeBack, 130, gb);

  // pale mid-distance ridge with soft facets
  const ridge = (x: number) => 44 + Math.sin(x * 0.0018 + 1.1) * 13 + Math.sin(x * 0.0047 + 0.3) * 7;
  const gr = ctx.createLinearGradient(0, 20, 0, 170);
  gr.addColorStop(0, "rgba(184,208,212,0.9)");
  gr.addColorStop(0.55, "rgba(174,201,200,0.82)");
  gr.addColorStop(1, "rgba(160,192,186,0.5)");
  ridgeFill(ctx, w, ridge, 190, gr);
  for (let i = 0; i < 26; i++) {
    const x = range(rng, 0, w);
    const y = ridge(x) + range(rng, 6, 46);
    dab(
      ctx,
      x,
      y,
      range(rng, 22, 56),
      pick(rng, ["#a8c8ca", "#c0d9d2", "#92b8bc", "#d3e2d8"]),
      range(rng, 0.2, 0.38),
      1,
      range(rng, -0.16, 0.16),
      2.3,
    );
  }
  // warm light catching the pale ridge crest
  for (let x = 0; x < w; x += 26) {
    const y = ridge(x);
    dab(ctx, x + range(rng, -8, 8), y + range(rng, 2, 6), range(rng, 10, 22), pick(rng, ["#e6efdf", "#f2f2df"]), range(rng, 0.16, 0.3), 0, 0, 2.4);
  }
  // haze ribbons tucked between the ridge layers
  for (let i = 0; i < 16; i++) {
    const x = range(rng, 0, w);
    dab(ctx, x, range(rng, 56, 96), range(rng, 40, 92), pick(rng, ["#eef3e6", "#e3eee6", "#f4f3e2"]), range(rng, 0.14, 0.26), 0, 0, 3.4);
  }

  // main valley wall
  const crest = (x: number) => 82 + Math.sin(x * 0.0021 + 0.4) * 18 + Math.sin(x * 0.0053 + 1.1) * 10;
  const g = ctx.createLinearGradient(0, 40, 0, h);
  g.addColorStop(0, "#b4d0c8");
  g.addColorStop(0.35, "#97c2b2");
  g.addColorStop(0.7, "#7bb095");
  g.addColorStop(1, "#639c83");
  ridgeFill(ctx, w, crest, h, g);

  // sunlit crest edge
  for (let x = -10; x < w + 10; x += 5.5) {
    const y = crest(x);
    dab(ctx, x, y + range(rng, 2, 7), range(rng, 8, 16), pick(rng, ["#e3edc4", "#d3e5b6", "#edf2d2"]), range(rng, 0.34, 0.6), 1, 0, 1.9);
  }

  // patchwork of crop parcels receding toward the crest
  const palCols = ["#d3e4b2", "#c2dba6", "#acd09f", "#e2e9b8", "#98c29c", "#d7dfa2", "#bcd8a6", "#e8e4b4", "#a6cb9b", "#cddda6"];
  const rowCols = ["#a8c98f", "#93b97f", "#c3b874", "#86ad7e", "#b9a967"];
  const tiers = [
    { d0: 18, d1: 48, hedge: true },
    { d0: 48, d1: 86, hedge: true },
    { d0: 86, d1: 140, hedge: false },
  ];
  for (let r = 0; r < tiers.length; r++) {
    const tier = tiers[r];
    let x = -60 + r * 26;
    while (x < w + 60) {
      const span = range(rng, 68, 118) * (1 + r * 0.3);
      const x0 = x;
      const x1 = x + span;
      const skew = range(rng, -0.2, 0.2) * span;
      const topY = (xx: number) => crest(xx) + tier.d0 + Math.sin(xx * 0.004 + r * 1.7) * 5;
      const botY = (xx: number) => crest(xx) + tier.d1 + Math.sin(xx * 0.004 + r * 1.7) * 5;
      ctx.save();
      ctx.globalAlpha = 0.6 - r * 0.07;
      ctx.fillStyle = pick(rng, palCols);
      ctx.beginPath();
      ctx.moveTo(x0, topY(x0));
      ctx.lineTo(x1, topY(x1));
      ctx.lineTo(x1 + skew * 0.5, botY(x1));
      ctx.lineTo(x0 + skew * 0.3, botY(x0));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // crop rows combed across the parcel
      const rowCol = pick(rng, rowCols);
      const rows = 3 + r;
      for (let k = 1; k <= rows; k++) {
        const f = k / (rows + 1);
        const ax = x0 + span * f + skew * 0.1;
        const bx = x0 + span * f + skew * 0.34;
        curve(ctx, [[ax, topY(ax) + 2], [bx, botY(bx) - 1]], rowCol, 0.9 + r * 0.25, 0.34);
      }
      // hedgerow along the upper edge of the parcel
      if (tier.hedge) {
        const hedgeN = Math.max(3, Math.round(span / 26));
        for (let k = 0; k < hedgeN; k++) {
          const hx = x0 + (span * (k + 0.5)) / hedgeN;
          dab(
            ctx,
            hx,
            topY(hx) + 1,
            range(rng, 3.5, 6.2),
            pick(rng, ["#4e7f6d", "#5d8f77", "#437465"]),
            range(rng, 0.5, 0.74),
            1,
            rng() * 6,
            1.5 + r * 0.4,
          );
        }
      }
      x = x1 - 3;
    }
  }
  // field-boundary hedge clumps dividing the valley floor
  for (let x = 12; x < w; x += 38) {
    if (rng() < 0.68) {
      const y = crest(x) + range(rng, 66, 104);
      for (let k = 0; k < 2; k++) {
        dab(
          ctx,
          x + range(rng, -12, 12),
          y + k * 7 + range(rng, -2, 2),
          range(rng, 4.5, 8),
          pick(rng, ["#477666", "#568673", "#3f6f60"]),
          range(rng, 0.42, 0.64),
          1,
          rng() * 6,
          1.7,
        );
      }
    }
  }

  // soft cloud-shadow pools drifting over the valley
  for (let i = 0; i < 7; i++) {
    const cx = range(rng, 60, w - 60);
    const cy = crest(cx) + range(rng, 40, 130);
    const rw = range(rng, 38, 70);
    const col = pick(rng, ["#437566", "#4e806d", "#3d6f61"]);
    dab(ctx, cx, cy, rw, col, 0.13, 0, 0.04, 2.8);
    dab(ctx, cx + rw * 0.5, cy + range(rng, -4, 4), rw * 0.8, col, 0.11, 0, 0.02, 2.6);
    dab(ctx, cx - rw * 0.4, cy + range(rng, -3, 3), rw * 0.62, col, 0.09, 0, 0, 2.4);
  }

  // narrow river winding across the valley floor
  const riverAt = (t: number): [number, number] => {
    const x = w * (0.12 + 0.62 * t);
    return [x, crest(x) + 44 + Math.sin(t * 6.2 + 0.6) * 15 + t * 46];
  };
  const river: [number, number][] = [];
  for (let i = 0; i <= 18; i++) river.push(riverAt(i / 18));
  curve(ctx, river, "rgba(76,122,130,0.55)", 9, 0.6);
  curve(ctx, river, "#b4dbdd", 5.4, 0.95);
  curve(ctx, river.map(([x, y]) => [x, y - 0.9] as [number, number]), "#d9f0ee", 2.6, 0.95);
  curve(ctx, river.map(([x, y]) => [x - 0.6, y - 1.6] as [number, number]), "rgba(250,254,250,0.85)", 1.2, 0.9);
  for (let i = 0; i < 34; i++) {
    const p = river[Math.floor(rng() * river.length) % river.length];
    dab(ctx, p[0] + range(rng, -12, 12), p[1] + range(rng, -2.4, 2.4), range(rng, 1.2, 2.8), "#ffffff", range(rng, 0.55, 0.9), 0, 0, 2.1);
  }
  // tiny stone bridge crossing the river
  {
    const [bx, by] = riverAt(0.62);
    const [tx, ty] = riverAt(0.66);
    const ang = Math.atan2(ty - by, tx - bx) + Math.PI / 2;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.fillStyle = "#9c8a70";
    ctx.fillRect(-9, -2.8, 18, 5.6);
    ctx.fillStyle = "rgba(246,236,210,0.8)";
    ctx.fillRect(-9, -2.8, 18, 1.6);
    ctx.fillStyle = "rgba(70,58,46,0.8)";
    ctx.fillRect(-9.5, -6, 1.8, 8.8);
    ctx.fillRect(7.7, -6, 1.8, 8.8);
    ctx.strokeStyle = "rgba(110,92,70,0.9)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-9, -5.2);
    ctx.lineTo(9, -5.2);
    ctx.stroke();
    ctx.restore();
  }

  // orchards, poplar windbreaks and lone trees
  orchardRow(ctx, rng, w * 0.24, crest(w * 0.24) + 92, w * 0.34, crest(w * 0.34) + 104, 9, true);
  orchardRow(ctx, rng, w * 0.78, crest(w * 0.78) + 80, w * 0.88, crest(w * 0.88) + 94, 7, false);
  for (let i = 0; i < 7; i++) {
    const px = w * 0.44 + i * 13 + range(rng, -4, 4);
    poplar(ctx, rng, px, crest(px) + range(rng, 52, 76), range(rng, 20, 30));
  }
  for (let i = 0; i < 18; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 22, 140);
    dab(ctx, x + 3, y + 3, range(rng, 8, 15), "#3f705f", 0.3, 1, 0, 1.25);
    dab(ctx, x, y, range(rng, 8, 16), pick(rng, ["#4c8270", "#5c927a", "#44796a"]), 0.78, 1, rng() * 6, 1.3);
    dab(ctx, x - 3, y - 3, range(rng, 4, 8), pick(rng, ["#79a887", "#88b594"]), 0.6, 1, rng() * 6, 1.2);
  }
  // hazy tree rows along the crest
  for (let x = -10; x < w + 20; x += 15) {
    const y = crest(x) + range(rng, 2, 10);
    if (rng() < 0.72) {
      dab(ctx, x, y, range(rng, 7, 14), pick(rng, ["#558476", "#618f7f", "#4c7c70", "#6f9a86"]), range(rng, 0.56, 0.82), 1, rng() * 6, 1.4);
      if (rng() < 0.5) dab(ctx, x + 6, y + 6, range(rng, 8, 15), pick(rng, ["#4b7a6c", "#5b8a78"]), 0.56, 1, rng() * 6, 1.5);
    }
  }

  // distant village with a bell steeple, tucked into the right hillside
  const vx = w * 0.62;
  const vy = crest(vx) + 40;
  dab(ctx, vx + 4, vy - 6, 52, "rgba(226,236,216,0.34)", 0.5, 0, 0, 2.2);
  for (let i = 0; i < 13; i++) {
    const hx = vx + range(rng, -58, 70);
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
  // church with nave, tower and pointed steeple
  const tx = vx - 22;
  const ty = vy - 2;
  ctx.fillStyle = "#f3ecdc";
  ctx.fillRect(tx - 14, ty - 9, 24, 9);
  ctx.fillStyle = "#8a6a55";
  ctx.beginPath();
  ctx.moveTo(tx - 15, ty - 9);
  ctx.lineTo(tx - 2, ty - 15);
  ctx.lineTo(tx + 11, ty - 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,240,210,0.4)";
  ctx.beginPath();
  ctx.moveTo(tx - 15, ty - 9);
  ctx.lineTo(tx - 2, ty - 15);
  ctx.lineTo(tx - 1, ty - 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f4edde";
  ctx.fillRect(tx - 4.4, ty - 22, 8.8, 22);
  ctx.fillStyle = "rgba(80,86,96,0.24)";
  ctx.fillRect(tx + 0.6, ty - 22, 3.8, 22);
  ctx.fillStyle = "#6d7e89";
  ctx.beginPath();
  ctx.moveTo(tx - 5.4, ty - 22);
  ctx.lineTo(tx, ty - 36);
  ctx.lineTo(tx + 5.4, ty - 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,244,220,0.45)";
  ctx.beginPath();
  ctx.moveTo(tx - 5.4, ty - 22);
  ctx.lineTo(tx, ty - 36);
  ctx.lineTo(tx - 0.6, ty - 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(70,62,50,0.75)";
  ctx.fillRect(tx - 1.7, ty - 18, 3.4, 5.2);
  ctx.fillStyle = "rgba(255,226,150,0.85)";
  ctx.fillRect(tx - 1.1, ty - 17.4, 2.2, 4);
  ctx.strokeStyle = "rgba(96,84,66,0.9)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tx, ty - 36);
  ctx.lineTo(tx, ty - 40.5);
  ctx.moveTo(tx - 1.5, ty - 39.2);
  ctx.lineTo(tx + 1.5, ty - 39.2);
  ctx.stroke();

  // tiny specks of birds wheeling over the valley
  for (let i = 0; i < 6; i++) {
    const bx = vx + range(rng, -90, 50) + i * 7;
    const by = vy + range(rng, -44, -24);
    const bs = range(rng, 1.6, 2.5);
    curve(ctx, [[bx - bs * 1.8, by - bs * 0.5], [bx, by + bs * 0.2], [bx + bs * 1.8, by - bs * 0.7]], "rgba(52,74,92,0.55)", 0.9, 0.7);
  }

  // warm light wash over the sunlit faces
  for (let i = 0; i < 34; i++) {
    const x = range(rng, 0, w);
    dab(ctx, x, crest(x) + range(rng, 20, 150), range(rng, 28, 74), pick(rng, ["#e9f0cf", "#f4f2d8", "#f7efd2"]), range(rng, 0.06, 0.13), 0, 0, 3.4);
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
  for (let x = -20; x < w + 20; x += 6.5) {
    const y = crest(x);
    if (rng() < 0.9) {
      dab(ctx, x, y + range(rng, 2, 8), range(rng, 8, 16), pick(rng, ["#dceca8", "#cfe49a", "#e6f1b8"]), range(rng, 0.4, 0.75), 1, 0, 1.8);
    }
  }
  // terraced crop bands: green, rapeseed gold, barley, deep green, ripe wheat
  const bands = [
    { off: 22, col: "#b9d894", col2: "#a6cc88", row: "#8fbd7c" },
    { off: 54, col: "#e6d27e", col2: "#d9c067", row: "#c2a856" },
    { off: 90, col: "#cfe0a0", col2: "#bdd494", row: "#a9c383" },
    { off: 128, col: "#8fc184", col2: "#7fb477", row: "#5f9a6a" },
    { off: 168, col: "#e0d7a0", col2: "#d2c78c", row: "#b9aa6d" },
  ];
  for (const band of bands) {
    const yAt = (x: number) => crest(x) + band.off + Math.sin(x * 0.004 + band.off) * 8;
    // continuous ribbon of overlapping strokes so each terrace reads as one strip
    for (let x = -10; x < w + 10; x += 26) {
      const y = yAt(x);
      const t = 0.5 + 0.5 * Math.sin(x * 0.011 + band.off * 0.3);
      dab(ctx, x, y + 11, 15, t > 0.5 ? band.col : band.col2, 0.52, 0, range(rng, -0.05, 0.05), 2.5);
      if (rng() < 0.45) {
        dab(ctx, x + 7, y + 1, 5.5, pick(rng, [band.col, band.col2, "#f1f4c8"]), 0.42, 1, 0, 2.2);
      }
    }
    // crop rows combed along the slope
    for (let x = -10; x < w + 10; x += 15) {
      const y = yAt(x);
      if (rng() < 0.84) {
        blade(ctx, x + range(rng, -4, 4), y + range(rng, 9, 28), range(rng, 4, 7.5), range(rng, -1.4, 1.4), band.row, 1.1, 0.46);
      }
    }
  }
  // grassy terrace banks between the bands
  for (let b = 0; b < bands.length - 1; b++) {
    const off = (bands[b].off + bands[b + 1].off) / 2 + 5;
    for (let x = -10; x < w + 10; x += 24) {
      const y = crest(x) + off + Math.sin(x * 0.004 + off) * 7;
      if (rng() < 0.7) {
        dab(ctx, x, y, range(rng, 3.4, 6.2), pick(rng, ["#5e966b", "#6ea377", "#4f8762"]), 0.58, 1, range(rng, -0.2, 0.2), 2.2);
      }
    }
  }

  // winding stream with glints, reeds and a plank bridge
  const streamAt = (t: number): [number, number] => {
    const x = w * (0.36 + 0.5 * t);
    return [x, crest(x) + 40 + Math.sin(t * 5.2 + 0.3) * 12 + t * 84];
  };
  const stream: [number, number][] = [];
  for (let i = 0; i <= 18; i++) stream.push(streamAt(i / 18));
  curve(ctx, stream, "rgba(64,102,100,0.55)", 10, 0.55);
  curve(ctx, stream, "#a8d6dc", 6.2, 0.95);
  curve(ctx, stream, "#cbecec", 3.6, 0.95);
  curve(ctx, stream.map(([x, y]) => [x, y - 1.2] as [number, number]), "rgba(249,253,250,0.9)", 1.7, 0.9);
  for (let i = 0; i < 30; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    dab(ctx, p[0] + range(rng, -10, 10), p[1] + range(rng, -2.2, 2.2), range(rng, 1.3, 2.8), "#ffffff", range(rng, 0.55, 0.9), 0, 0, 2.1);
  }
  // bank shadow and soft green tufts
  for (let i = 0; i < 44; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    const side = i % 2 === 0 ? -1 : 1;
    const bx = p[0] + range(rng, -10, 10);
    const by = p[1] + side * range(rng, 4.5, 9);
    if (i % 2 === 0) dab(ctx, bx, by + 2, range(rng, 5, 9), "#3d7057", 0.34, 1, rng() * 6, 1.6);
    dab(ctx, bx, by, range(rng, 4.6, 8), pick(rng, ["#4a865e", "#5e9a6a", "#3f7857"]), 0.82, 1, rng() * 6, 1.35);
  }
  // reeds with seed heads along the banks
  for (let i = 0; i < 36; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    const side = rng() < 0.5 ? -1 : 1;
    const rx = p[0] + range(rng, -12, 12);
    const ry = p[1] + side * range(rng, 5, 8);
    const rh = range(rng, 7, 14);
    const lean = range(rng, -3, 3);
    blade(ctx, rx, ry, rh, lean, pick(rng, ["#6a9a63", "#7fae71", "#55875c"]), 1.25, 0.88);
    dab(ctx, rx + lean, ry - rh, range(rng, 1.4, 2.2), pick(rng, ["#8a6b45", "#a57f52", "#6e553a"]), 0.85, 1, 0.2, 1.8);
  }
  // little plank bridge with rail posts
  {
    const [bx, by] = streamAt(0.42);
    const [tx, ty] = streamAt(0.46);
    const ang = Math.atan2(ty - by, tx - bx) + Math.PI / 2;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.fillStyle = "rgba(40,70,64,0.4)";
    ctx.fillRect(-14, 1, 28, 5);
    ctx.fillStyle = "#98724c";
    ctx.fillRect(-15, -3, 30, 6);
    ctx.fillStyle = "#d9c094";
    ctx.fillRect(-15, -3, 30, 1.6);
    ctx.strokeStyle = "rgba(98,72,46,0.75)";
    ctx.lineWidth = 0.8;
    for (let k = -10; k <= 10; k += 5) {
      ctx.beginPath();
      ctx.moveTo(k, -3);
      ctx.lineTo(k, 3);
      ctx.stroke();
    }
    ctx.fillStyle = "#6d5338";
    for (const px of [-13, 11]) {
      ctx.fillRect(px, -8.5, 1.8, 11.5);
    }
    ctx.strokeStyle = "rgba(110,82,52,0.9)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-13, -8);
    ctx.lineTo(12, -8);
    ctx.stroke();
    ctx.restore();
  }

  // hamlet: clustered farmhouses, barn, silo, chimney smoke
  const cluster = (cx: number, n: number, barnAt = 0) => {
    const baseY = crest(cx) + 36;
    dab(ctx, cx, baseY - 10, 44, "rgba(228,238,214,0.28)", 0.5, 0, 0, 2.2);
    // garden hedge wall along the back
    for (let hx = cx - 48; hx <= cx + 50; hx += 9) {
      dab(ctx, hx, baseY - 1 + Math.sin(hx * 0.08) * 2, range(rng, 3.6, 5.8), pick(rng, ["#3c7258", "#4a8062", "#356a51"]), 0.72, 1, rng() * 6, 1.4);
    }
    for (let i = 0; i < n; i++) {
      const hx = cx + range(rng, -40, 42);
      const hy = baseY + range(rng, 0, 18);
      const hw = range(rng, 17, 24);
      const hh = range(rng, 11, 15);
      if (i === barnAt) {
        barn(ctx, hx, hy, hw * 1.5, hh * 1.2, pick(rng, ["#8f9aa0", "#7c8b93", "#a5644c"]), "#eadfc7");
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
      // wisps of chimney smoke rising from two houses
      if (i === 1 || i === 2) {
        for (let k = 0; k < 6; k++) {
          dab(
            ctx,
            hx + hw * 0.15 + k * 4.4 + range(rng, -1.6, 1.6),
            hy - hh * 1.4 - 4 - k * 6.5 + (i === 2 ? 8 : 0),
            range(rng, 3, 6.4),
            "rgba(248,246,236,0.52)",
            0.5 - k * 0.065,
            1,
            range(rng, -0.3, 0.3),
            1.5,
          );
        }
      }
    }
    // silo with dome cap and banding
    const sx = cx + 52;
    const sh = 30;
    ctx.fillStyle = "rgba(40,70,52,0.28)";
    ctx.fillRect(sx - 1.5, baseY - sh + 2, 14, sh);
    ctx.fillStyle = "#ddd8c8";
    ctx.fillRect(sx, baseY - sh, 10, sh);
    ctx.fillStyle = "rgba(84,92,88,0.34)";
    ctx.fillRect(sx + 5, baseY - sh, 5, sh);
    ctx.fillStyle = "rgba(255,246,222,0.5)";
    ctx.fillRect(sx, baseY - sh, 2.2, sh);
    ctx.fillStyle = "rgba(120,116,102,0.55)";
    for (let k = 1; k <= 2; k++) ctx.fillRect(sx, baseY - sh + (sh * k) / 3, 10, 1);
    ctx.fillStyle = "#98a4a8";
    ctx.beginPath();
    ctx.ellipse(sx + 5, baseY - sh, 5.6, 3.8, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "rgba(240,244,240,0.55)";
    ctx.beginPath();
    ctx.ellipse(sx + 3.4, baseY - sh - 0.6, 2.6, 1.8, 0, Math.PI, 0);
    ctx.fill();
  };
  cluster(w * 0.2, 5, 0);
  cluster(w * 0.74, 4, 1);

  // windmill on the ridge
  windmill(ctx, w * 0.52, crest(w * 0.52) + 16, 1.12, "#9b5d47");
  // winding dirt lane from the ridge into the valley
  const lane: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = w * (0.46 + 0.1 * Math.sin(t * 5)) + t * 90;
    lane.push([x, crest(x) + 28 + t * 140]);
  }
  curve(ctx, lane, "rgba(214,202,168,0.6)", 7, 0.6);
  curve(ctx, lane, "rgba(240,230,200,0.65)", 4.2, 0.75);
  curve(ctx, lane.map(([x, y]) => [x - 0.8, y - 0.8] as [number, number]), "rgba(252,244,218,0.5)", 1.6, 0.8);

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
  // grazing sheep, gathered in three loose groups
  const flocks: [number, number, number][] = [
    [w * 0.58, 54, 5],
    [w * 0.62, 78, 4],
    [w * 0.55, 94, 3],
  ];
  for (const [fx, fy, count] of flocks) {
    for (let i = 0; i < count; i++) {
      sheep(ctx, rng, fx + range(rng, -26, 26), crest(fx) + fy + range(rng, -7, 7), range(rng, 0.9, 1.12));
    }
  }
  // haystacks dotting the stubble
  for (let i = 0; i < 7; i++) {
    const hx = range(rng, 40, w - 40);
    const hy = crest(hx) + range(rng, 42, 110);
    haystack(ctx, rng, hx, hy, range(rng, 6, 8.5));
  }
  // post-and-rail fences along the lanes
  fenceRun(ctx, rng, w * 0.04, w * 0.3, (x) => crest(x) + 45 + Math.sin(x * 0.01) * 2, 22, 10, 0.8);
  fenceRun(ctx, rng, w * 0.66, w * 0.94, (x) => crest(x) + 64 + Math.sin(x * 0.012) * 2, 22, 10, 0.8);

  // tree clumps and bushes
  for (let i = 0; i < 18; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 14, 130);
    bush(ctx, rng, x, y, range(rng, 11, 22), rng() < 0.45);
  }
  // cloud shadows, wildflower drifts and warm wash
  for (let i = 0; i < 6; i++) {
    const cx = range(rng, 40, w - 40);
    const cy = crest(cx) + range(rng, 40, 140);
    const rw = range(rng, 40, 76);
    dab(ctx, cx, cy, rw, "#3b7258", 0.12, 0, 0.04, 2.8);
    dab(ctx, cx + rw * 0.5, cy + range(rng, -4, 4), rw * 0.7, "#467e60", 0.1, 0, 0, 2.5);
  }
  for (let i = 0; i < 14; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 8, 76);
    flowerCluster(ctx, rng, x, y, 0.62);
  }
  for (let i = 0; i < 26; i++) {
    const x = range(rng, 0, w);
    dab(ctx, x, crest(x) + range(rng, 20, 130), range(rng, 28, 70), pick(rng, ["#eaf2d3", "#f5f3dc"]), range(rng, 0.05, 0.11), 0, 0, 3.2);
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
  for (let x = -20; x < w + 20; x += 7.8) {
    const y = crest(x);
    if (rng() < 0.88) {
      dab(ctx, x, y + range(rng, 2, 8), range(rng, 9, 17), pick(rng, ["#d9eba6", "#cbe296", "#e3efb9"]), range(rng, 0.42, 0.76), 1, 0, 1.85);
    }
  }
  // soft contour swathes: sunlit fields and cool hollows
  for (let i = 0; i < 44; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 16, 150);
    const light = rng() < 0.5;
    dab(
      ctx,
      x,
      y,
      range(rng, 26, 64),
      light ? pick(rng, ["#aed38b", "#c4dd99", "#9cc987"]) : pick(rng, ["#5c9968", "#4e8b60", "#6aa672"]),
      range(rng, 0.2, 0.36),
      0,
      range(rng, -0.14, 0.14),
      range(rng, 2.4, 3.6),
    );
  }
  // crop strips: young green, golden wheat and pale clover, combed along the contours
  const strips: { off: number; col: string; col2: string; row: string; wheat: boolean }[] = [
    { off: 30, col: "#a9d18a", col2: "#bcd995", row: "#7fb074", wheat: false },
    { off: 66, col: "#e3d290", col2: "#d6c177", row: "#c2a45c", wheat: true },
    { off: 108, col: "#b7d596", col2: "#a3c98b", row: "#86b27a", wheat: false },
  ];
  for (const strip of strips) {
    const yAt = (x: number) => crest(x) + strip.off + Math.sin(x * 0.0045 + strip.off) * 9;
    for (let x = -10; x < w + 10; x += 38) {
      const y = yAt(x);
      const t = 0.5 + 0.5 * Math.sin(x * 0.01 + strip.off);
      dab(ctx, x, y + 13, 16, t > 0.5 ? strip.col : strip.col2, 0.5, 0, range(rng, -0.05, 0.05), 2.5);
    }
    if (strip.wheat) {
      for (let x = -10; x < w + 10; x += 16) {
        const y = yAt(x);
        blade(
          ctx,
          x + range(rng, -4, 4),
          y + range(rng, 10, 26),
          range(rng, 4, 7.5),
          range(rng, -1.4, 1.4),
          pick(rng, ["#c9b36b", "#f1e2a2", "#b59f5c"]),
          1.15,
          0.46,
        );
        if (rng() < 0.42) {
          dab(
            ctx,
            x + range(rng, -6, 6),
            y + range(rng, 2, 18),
            range(rng, 1.6, 2.5),
            pick(rng, ["#f5e6ad", "#e4cf84", "#fff0b8"]),
            0.8,
            2,
            range(rng, -0.4, 0.4),
            1.9,
          );
        }
      }
    } else {
      for (let x = -10; x < w + 10; x += 24) {
        const y = yAt(x);
        blade(
          ctx,
          x + range(rng, -5, 5),
          y + range(rng, 10, 24),
          range(rng, 4, 6.5),
          range(rng, -1.2, 1.2),
          strip.row,
          1.1,
          0.44,
        );
      }
    }
  }
  // hedgerows hugging the contours
  for (let rowIdx = 0; rowIdx < 3; rowIdx++) {
    const base = 22 + rowIdx * 44;
    for (let x = range(rng, -20, 20); x < w; x += range(rng, 24, 36)) {
      const y = crest(x) + base + Math.sin(x * 0.004 + rowIdx * 1.4) * 9 + range(rng, -3, 3);
      dab(
        ctx,
        x,
        y,
        range(rng, 7, 12),
        pick(rng, ["#3d7659", "#4a8462", "#346c52"]),
        range(rng, 0.58, 0.82),
        1,
        range(rng, -0.3, 0.3),
        1.55,
      );
      if (rng() < 0.35) {
        dab(ctx, x - 3, y - 4, range(rng, 3.5, 6), pick(rng, ["#6ea176", "#7cae80"]), 0.55, 1, 0, 1.3);
      }
    }
  }
  // stream meandering through the middle distance with reeds and a footbridge
  const streamAt = (t: number): [number, number] => {
    const x = w * (0.06 + 0.78 * t);
    return [x, crest(x) + 92 + Math.sin(t * 6 + 0.8) * 14 - t * 34];
  };
  const stream: [number, number][] = [];
  for (let i = 0; i <= 20; i++) stream.push(streamAt(i / 20));
  curve(ctx, stream, "rgba(60,100,100,0.58)", 11, 0.55);
  curve(ctx, stream, "#a8d6dc", 6.6, 0.95);
  curve(ctx, stream, "#cdeeee", 3.8, 0.95);
  curve(ctx, stream.map(([x, y]) => [x, y - 1.2] as [number, number]), "rgba(250,254,250,0.92)", 1.8, 0.95);
  for (let i = 0; i < 30; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    dab(ctx, p[0] + range(rng, -10, 10), p[1] + range(rng, -2.4, 2.4), range(rng, 1.4, 2.8), "#ffffff", range(rng, 0.55, 0.9), 0, 0, 2.1);
  }
  for (let i = 0; i < 34; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    const side = i % 2 === 0 ? -1 : 1;
    const bx = p[0] + range(rng, -12, 12);
    const by = p[1] + side * range(rng, 5.5, 10);
    if (i % 2 === 0) dab(ctx, bx, by + 2, range(rng, 5.5, 10), "#3a6e57", 0.34, 1, rng() * 6, 1.65);
    dab(ctx, bx, by, range(rng, 5.5, 10), pick(rng, ["#46835c", "#5b9868", "#3c7555"]), 0.84, 1, rng() * 6, 1.35);
  }
  for (let i = 0; i < 28; i++) {
    const p = stream[Math.floor(rng() * stream.length) % stream.length];
    const side = rng() < 0.5 ? -1 : 1;
    const rx = p[0] + range(rng, -12, 12);
    const ry = p[1] + side * range(rng, 5, 9);
    const rh = range(rng, 8, 15);
    const lean = range(rng, -3, 3);
    blade(ctx, rx, ry, rh, lean, pick(rng, ["#6a9a63", "#7fae71", "#55875c"]), 1.3, 0.88);
    dab(ctx, rx + lean, ry - rh, range(rng, 1.5, 2.4), pick(rng, ["#8a6b45", "#a57f52", "#6e553a"]), 0.85, 1, 0.2, 1.8);
  }
  // footbridge with posts and handrail over the stream
  {
    const [bx, by] = streamAt(0.34);
    const [tx, ty] = streamAt(0.38);
    const ang = Math.atan2(ty - by, tx - bx) + Math.PI / 2;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.fillStyle = "rgba(40,70,64,0.42)";
    ctx.fillRect(-16, 1.5, 32, 5.5);
    ctx.fillStyle = "#9b7048";
    ctx.fillRect(-17, -3.2, 34, 6.4);
    ctx.fillStyle = "#e8d3a8";
    ctx.fillRect(-17, -3.2, 34, 1.7);
    ctx.strokeStyle = "rgba(96,68,44,0.78)";
    ctx.lineWidth = 0.9;
    for (let k = -12; k <= 12; k += 6) {
      ctx.beginPath();
      ctx.moveTo(k, -3.2);
      ctx.lineTo(k, 3.2);
      ctx.stroke();
    }
    ctx.fillStyle = "#6d5338";
    for (const px of [-15, 13.2]) ctx.fillRect(px, -9.5, 1.9, 13);
    ctx.strokeStyle = "rgba(104,78,50,0.92)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-15, -9);
    ctx.lineTo(14, -9);
    ctx.moveTo(-15, -5.4);
    ctx.lineTo(14, -5.4);
    ctx.stroke();
    ctx.restore();
  }
  // irrigation channel with a sluice gate, glints and grassy banks
  const chanAt = (t: number): [number, number] => {
    const x = w * (0.68 + 0.28 * t);
    return [x, crest(x) + 26 + Math.sin(t * 4.6 + 0.5) * 6 - t * 12];
  };
  const chan: [number, number][] = [];
  for (let i = 0; i <= 12; i++) chan.push(chanAt(i / 12));
  curve(ctx, chan, "rgba(94,88,70,0.55)", 8.5, 0.6);
  curve(ctx, chan, "rgba(226,214,182,0.85)", 6.4, 0.9);
  curve(ctx, chan, "#8fc4cc", 4.2, 0.95);
  curve(ctx, chan.map(([x, y]) => [x, y - 0.6] as [number, number]), "rgba(248,253,250,0.9)", 1.5, 0.9);
  for (let i = 0; i < 14; i++) {
    const p = chan[Math.floor(rng() * chan.length) % chan.length];
    dab(ctx, p[0] + range(rng, -8, 8), p[1] + range(rng, -1.4, 1.4), range(rng, 1.1, 2.3), "#ffffff", range(rng, 0.55, 0.9), 0, 0, 1.9);
  }
  {
    const [gx, gy] = chanAt(0.24);
    ctx.fillStyle = "#7d5c3f";
    ctx.fillRect(gx - 3.4, gy - 8, 6.8, 12);
    ctx.fillStyle = "#b38f62";
    ctx.fillRect(gx - 3.4, gy - 8, 6.8, 2);
    ctx.fillStyle = "rgba(48,36,26,0.6)";
    ctx.fillRect(gx - 1.6, gy - 4.4, 3.2, 8);
  }

  // blossom orchard row
  orchardRow(ctx, rng, w * 0.48, crest(w * 0.48) + 118, w * 0.6, crest(w * 0.6) + 132, 7, true);

  // bigger tree clumps and two broad shade trees
  for (let i = 0; i < 12; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 12, 135);
    bush(ctx, rng, x, y, range(rng, 12, 24), rng() < 0.45);
  }
  bigTree(ctx, rng, w * 0.16, crest(w * 0.16) + 124, 24);
  bigTree(ctx, rng, w * 0.82, crest(w * 0.82) + 108, 21);

  // detailed farmhouses, barn and chimney smoke
  const hx0 = w * 0.34;
  const hy0 = crest(hx0) + 56;
  fieldHouse(ctx, hx0, hy0, 24, 13, "#b8674c", "#f2ead4");
  const hx1 = w * 0.44;
  const hy1 = crest(hx1) + 74;
  barn(ctx, hx1, hy1, 26, 14, "#6d7d88", "#efe6d0");
  const hx2 = w * 0.7;
  const hy2 = crest(hx2) + 58;
  fieldHouse(ctx, hx2, hy2, 21, 12, "#a5583f", "#f6efdc");
  // smoke wisps rising from two chimneys
  for (let i = 0; i < 7; i++) {
    dab(ctx, hx0 + 5 + i * 4.2 + range(rng, -1.4, 1.4), hy0 - 22 - i * 6.4, range(rng, 3, 6), "rgba(248,247,238,0.54)", 0.5 - i * 0.06, 1, range(rng, -0.3, 0.3), 1.5);
  }
  for (let i = 0; i < 5; i++) {
    dab(ctx, hx2 + 4 + i * 3.8 + range(rng, -1.4, 1.4), hy2 - 19 - i * 5.8, range(rng, 2.6, 5.2), "rgba(248,247,238,0.48)", 0.46 - i * 0.06, 1, range(rng, -0.3, 0.3), 1.5);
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
  // grazing sheep in loose groups
  const flocks: [number, number, number][] = [
    [w * 0.55, 76, 5],
    [w * 0.59, 98, 4],
    [w * 0.52, 104, 3],
  ];
  for (const [fx, fy, count] of flocks) {
    for (let i = 0; i < count; i++) {
      sheep(ctx, rng, fx + range(rng, -30, 30), crest(fx) + fy + range(rng, -8, 8), range(rng, 0.95, 1.25));
    }
  }
  // haystacks
  for (let i = 0; i < 6; i++) {
    const x = range(rng, 30, w - 30);
    const y = crest(x) + range(rng, 26, 110);
    haystack(ctx, rng, x, y, range(rng, 5.5, 8));
  }
  // post-and-rail fences
  fenceRun(ctx, rng, w * 0.02, w * 0.28, (x) => crest(x) + 96 + Math.sin(x * 0.01) * 2, 24, 11, 0.82);
  fenceRun(ctx, rng, w * 0.72, w * 0.98, (x) => crest(x) + 86 + Math.sin(x * 0.012) * 2, 24, 11, 0.82);
  // wildflower drifts
  for (let i = 0; i < 16; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 12, 100);
    flowerCluster(ctx, rng, x, y, 0.72);
  }
  // soft cloud shadows and warm light patches
  for (let i = 0; i < 6; i++) {
    const cx = range(rng, 40, w - 40);
    const cy = crest(cx) + range(rng, 40, 150);
    const rw = range(rng, 44, 82);
    dab(ctx, cx, cy, rw, "#376e55", 0.12, 0, 0.04, 2.8);
    dab(ctx, cx + rw * 0.5, cy + range(rng, -4, 4), rw * 0.7, "#427a5c", 0.1, 0, 0, 2.5);
  }
  for (let i = 0; i < 22; i++) {
    const x = range(rng, 0, w);
    dab(ctx, x, crest(x) + range(rng, 18, 128), range(rng, 28, 68), pick(rng, ["#eef4d4", "#f6f3d8"]), range(rng, 0.06, 0.12), 0, 0, 3.2);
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
  // strong sunlit rim light along the crest
  for (let x = -20; x < w + 20; x += 6) {
    const y = crest(x);
    if (rng() < 0.92) {
      dab(ctx, x, y + range(rng, 2, 8), range(rng, 10, 19), pick(rng, ["#e7f3bf", "#d8eba4", "#f3f8d2"]), range(rng, 0.52, 0.88), 1, range(rng, -0.12, 0.06), 1.95);
      if (rng() < 0.35) {
        dab(ctx, x + 3, y + range(rng, 4, 10), range(rng, 5, 9), pick(rng, ["#c6b56f", "#b9a862", "#d6c47c"]), range(rng, 0.34, 0.52), 0, 0, 2.0);
      }
    }
  }
  // grass texture and contour shadows
  for (let i = 0; i < 90; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 10, 150);
    const light = rng() < 0.5;
    dab(
      ctx,
      x,
      y,
      range(rng, 16, 46),
      light ? pick(rng, ["#a5cf88", "#b9d995", "#cbe2a1"]) : pick(rng, ["#4d8b62", "#5c976a", "#3f7c58"]),
      range(rng, 0.2, 0.42),
      1,
      range(rng, -0.2, 0.2),
      range(rng, 1.8, 3.2),
    );
  }
  // tall grass tufts and pampas plumes catching the light along the crest
  for (let i = 0; i < 34; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 0, 16);
    for (let k = 0; k < 3; k++) {
      blade(
        ctx,
        x + range(rng, -4, 4),
        y + range(rng, 0, 4),
        range(rng, 9, 20),
        range(rng, -6, 6),
        pick(rng, ["#d3e79f", "#bfdd8f", "#e6f2b8", "#9ccb85"]),
        range(rng, 1.2, 2),
        0.85,
      );
    }
  }
  for (let i = 0; i < 16; i++) {
    const x = range(rng, 20, w - 20);
    pampas(ctx, rng, x, crest(x) + range(rng, 8, 34), range(rng, 0.9, 1.35));
  }
  // field boundaries / hedgerows with blossoms
  const hedgeRows = 3;
  for (let row = 0; row < hedgeRows; row++) {
    const base = crest(0) + 26 + row * 44;
    const col = pick(rng, ["#3b7457", "#47825f", "#356d52"]);
    for (let x = range(rng, -20, 30); x < w; x += range(rng, 26, 40)) {
      const y = crest(x) + (base - crest(0)) + Math.sin(x * 0.005 + row * 1.3) * 12 + range(rng, -4, 4);
      if (rng() < 0.86) {
        dab(ctx, x + 3, y + 4, range(rng, 8, 14), "#2f6049", 0.34, 1, range(rng, -0.2, 0.2), 1.5);
        dab(ctx, x, y, range(rng, 8, 15), col, range(rng, 0.62, 0.84), 1, range(rng, -0.3, 0.3), 1.5);
        dab(ctx, x - 3, y - 4, range(rng, 4, 7.5), pick(rng, ["#7eb078", "#8fc07e", "#6da36f"]), 0.62, 1, 0, 1.3);
        if (rng() < 0.32) {
          const bx = x + range(rng, -5, 5);
          const by = y - range(rng, 3, 8);
          const bcol = pick(rng, ["#fff1f0", "#ffdbe0", "#fff7e6", "#ffe9a8"]);
          for (let k = 0; k < 3; k++) {
            dab(ctx, bx + range(rng, -4, 4), by + range(rng, -3, 3), range(rng, 1.5, 2.4), bcol, 0.88, 2, rng() * 3, 1.3);
          }
        }
      }
    }
  }

  // old stone wall: individual mossy stones following the slope
  {
    const x0 = w * 0.4;
    const x1 = w * 0.58;
    const wallY = (x: number) => crest(x) + 44 + Math.sin(x * 0.01) * 3;
    ctx.save();
    // wall shadow base
    for (let x = x0; x < x1; x += 16) {
      dab(ctx, x, wallY(x) + 5, 10, "#2f5d48", 0.28, 0, 0, 1.9);
    }
    const cols = ["#b7b2a3", "#c9c4b4", "#9c988c", "#d3cdb9", "#aaa596"];
    for (let course = 0; course < 2; course++) {
      for (let x = x0 + course * 6; x < x1; x += 13) {
        const y = wallY(x) - course * 7 + range(rng, -1.5, 1.5);
        const sw = range(rng, 5.4, 7.6);
        const sh = range(rng, 3.4, 4.8);
        // shade under stone
        ctx.fillStyle = "rgba(58,66,58,0.55)";
        ctx.beginPath();
        ctx.ellipse(x + 1, y + 1.6, sw, sh, range(rng, -0.15, 0.15), 0, Math.PI * 2);
        ctx.fill();
        // stone body
        ctx.fillStyle = pick(rng, cols);
        ctx.beginPath();
        ctx.ellipse(x, y, sw * 0.92, sh * 0.86, range(rng, -0.18, 0.18), 0, Math.PI * 2);
        ctx.fill();
        // sunlit cap
        ctx.strokeStyle = "rgba(250,244,224,0.78)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(x - 0.8, y - 1, sw * 0.66, sh * 0.52, -0.25, Math.PI * 1.05, Math.PI * 1.9);
        ctx.stroke();
      }
    }
    // moss cushions and tiny flowers tucked between the stones
    for (let x = x0 + 4; x < x1; x += 15) {
      if (rng() < 0.72) {
        const y = wallY(x) - 10 + range(rng, -2, 1.5);
        dab(ctx, x, y, range(rng, 3.4, 5.8), pick(rng, ["#6ea36a", "#84b676", "#5e9462", "#93c07c"]), range(rng, 0.72, 0.92), 1, range(rng, -0.4, 0.4), 1.25);
      }
      if (rng() < 0.3) {
        const fx = x + range(rng, -5, 5);
        const fy = wallY(x) + range(rng, -6, 4);
        dab(ctx, fx, fy, range(rng, 1.5, 2.2), pick(rng, ["#fffaf0", "#fbe28a", "#f7b8c4", "#ffe9a0"]), 0.88, 2, rng() * 3, 1.25);
      }
    }
    ctx.restore();
  }

  // tree clumps and bushes on the slope
  for (let i = 0; i < 14; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 8, 120);
    bush(ctx, rng, x, y, range(rng, 15, 30), rng() < 0.42);
  }
  // hero trees with visible branching and layered crowns
  bigTree(ctx, rng, w * 0.2, crest(w * 0.2) + 62, 42);
  bigTree(ctx, rng, w * 0.8, crest(w * 0.8) + 78, 34);

  // red-roof barn and a small farmhouse tucked into the ridge
  const bx = w * 0.6;
  const by = crest(bx) + 58;
  barn(ctx, bx, by, 52, 28, "#a9563f", "#f0e7d0");
  const fx2 = w * 0.66;
  const fy2 = crest(fx2) + 66;
  fieldHouse(ctx, fx2, fy2, 34, 20, "#b9644a", "#f5ecd8");
  for (let i = 0; i < 8; i++) {
    dab(
      ctx,
      bx + 12 + i * 5.4 + range(rng, -1.8, 1.8),
      by - 30 - i * 7.4,
      range(rng, 3.6, 7),
      "rgba(249,247,238,0.55)",
      0.52 - i * 0.05,
      1,
      range(rng, -0.3, 0.3),
      1.55,
    );
  }
  for (let i = 0; i < 5; i++) {
    dab(ctx, fx2 + 8 + i * 4.4, fy2 - 30 - i * 6.4, range(rng, 3, 5.6), "rgba(249,247,238,0.48)", 0.46 - i * 0.06, 1, 0.2, 1.5);
  }
  // poplars and pines accenting the slope
  for (let i = 0; i < 4; i++) {
    const px = w * 0.44 + i * 16;
    poplar(ctx, rng, px, crest(px) + 34, range(rng, 46, 62));
  }
  for (let i = 0; i < 3; i++) {
    const px = w * 0.69 + i * 17 + range(rng, -3, 3);
    pineTree(ctx, rng, px, crest(px) + 58, range(rng, 48, 64));
  }

  // pebbled path winding across the slope
  const pathY = (x: number) => crest(x) + 62 + Math.sin(x * 0.006 + 1.2) * 12;
  ctx.save();
  ctx.strokeStyle = "rgba(120,104,74,0.45)";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-20, pathY(-20));
  for (let x = 0; x <= w + 20; x += 40) ctx.lineTo(x, pathY(x));
  ctx.stroke();
  ctx.strokeStyle = "rgba(244,234,204,0.72)";
  ctx.lineWidth = 6.4;
  ctx.beginPath();
  ctx.moveTo(-20, pathY(-20) - 0.6);
  for (let x = 0; x <= w + 20; x += 40) ctx.lineTo(x, pathY(x) - 0.6);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,247,222,0.55)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-20, pathY(-20) - 1.6);
  for (let x = 0; x <= w + 20; x += 40) ctx.lineTo(x, pathY(x) - 1.6);
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 46; i++) {
    const px = range(rng, 0, w);
    const py = pathY(px) + range(rng, -2.4, 2.6);
    dab(
      ctx,
      px,
      py,
      range(rng, 1.1, 2.2),
      pick(rng, ["#9a927f", "#c3bba6", "#7d7868", "#e3dcc6", "#b1a88f"]),
      range(rng, 0.55, 0.85),
      2,
      rng() * 3,
      1.3,
    );
  }
  // proper post-and-rail fences flanking the path
  fenceRun(ctx, rng, w * 0.06, w * 0.34, (x) => pathY(x) - 10, 26, 15, 0.9);
  fenceRun(ctx, rng, w * 0.66, w * 0.96, (x) => pathY(x) + 8, 26, 15, 0.9);

  // wildflower drifts with stems and leaves
  for (let i = 0; i < 16; i++) {
    const x = range(rng, 0, w);
    const y = crest(x) + range(rng, 6, 62);
    flowerCluster(ctx, rng, x, y, range(rng, 0.88, 1.15));
  }
  // mossy boulders scattered along the slope
  for (let i = 0; i < 7; i++) {
    const x = range(rng, 30, w - 30);
    const y = crest(x) + range(rng, 26, 70);
    boulder(ctx, rng, x, y, range(rng, 6, 11));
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

function paintSeaIslands(ctx: Ctx) {
  const baseY = 164;
  const islands: [number, number, number, number][] = [
    // cx, halfW, height, seed
    [250, 215, 42, 401],
    [690, 135, 26, 402],
    [1180, 255, 54, 403],
    [1660, 155, 32, 404],
    [1900, 110, 20, 405],
    [2120, 125, 26, 406],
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
    { x0: 2660, x1: 2940, top: 196, seed: 434 },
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
    strips: [
      { key: "islands", w: stripW("sea", 0.14), h: 200, y: 370, f: 0.14, paint: (ctx) => paintSeaIslands(ctx) },
      { key: "water", w: stripW("sea", 0.2), h: 176, y: 532, f: 0.2, paint: (ctx) => paintSeaWater(ctx) },
      { key: "cliffs", w: stripW("sea", 0.32), h: 370, y: 340, f: 0.32, paint: (ctx) => paintSeaCliffs(ctx) },
      { key: "ridge", w: stripW("sea", 0.42), h: 380, y: 330, f: 0.42, paint: (ctx) => paintSeaRidge(ctx) },
    ],
  },
];
export { CLOUD_H, CLOUD_W };

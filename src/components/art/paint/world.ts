import { blade, curve, dab, mulberry, pick, range, smooth, type Ctx, type Rng } from "./engine";
import {
  HERO_W,
  heroTrackY,
  paintCloud,
  paintFlower,
  paintGrassTuft,
  paintRock,
  paintShrub,
  paintTreeClump,
} from "./hero";

/** Logical width of the painted railway world (zone 0 home = 0..1600). */
export const WORLD_W = 7600;
export const WORLD_H = 900;
/** Furthest camera x for a 1600-wide view. */
export const CAM_MAX = WORLD_W - HERO_W;
/** Wider foreground layer (it travels 1.22× faster than the land). */
export const FG_W = 9400;
export const CLOUD_W = 2400;
export const CLOUD_H = 620;

export const LAND_CHUNKS: { x0: number; x1: number; seed: number }[] = [];
for (let i = 0; i < 6; i++) {
  const x0 = 1000 + i * 1100;
  LAND_CHUNKS.push({ x0, x1: Math.min(WORLD_W, x0 + 1100), seed: 3101 + i * 37 });
}
export const FG_CHUNKS: { x0: number; x1: number; seed: number }[] = [];
for (let i = 0; i < 8; i++) {
  const x0 = 900 + i * 1062.5;
  FG_CHUNKS.push({ x0, x1: Math.min(FG_W, x0 + 1062.5), seed: 5207 + i * 53 });
}

const fgCrestY = (x: number) => 764 + Math.sin(x * 0.0016 + 0.4) * 15 + Math.sin(x * 0.0007 + 2.1) * 12;

function groundPoints(): [number, number][] {
  const pts: [number, number][] = [];
  for (let x = -120; x <= WORLD_W + 80; x += 110) {
    const loft = smooth(3980, 4700, x) * (1 - smooth(5250, 5750, x));
    const y = 654 + Math.sin(x * 0.0023) * 24 + Math.sin(x * 0.0009 + 1.4) * 12 - loft * 58;
    pts.push([x, y]);
  }
  return pts;
}

export function groundYAt(pts: [number, number][], x: number) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const t = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
      return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
    }
  }
  return pts[pts.length - 1][1];
}

function smoothPath(ctx: Ctx, pts: [number, number][]) {
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
}

const groundPts = groundPoints();

/* ------------------------------------------------------------------ */
/*  Clouds (move slowly with a separate parallax)                      */
/* ------------------------------------------------------------------ */

export function paintRideClouds(ctx: Ctx) {
  ctx.clearRect(0, 0, CLOUD_W, CLOUD_H);
  const defs: [number, number, number, number][] = [
    [230, 470, 0.56, 21],
    [620, 440, 0.44, 22],
    [1010, 490, 0.68, 23],
    [1400, 430, 0.48, 24],
    [1790, 466, 0.56, 25],
    [2180, 448, 0.4, 26],
  ];
  for (const [cx, cy, s, seed] of defs) paintCloud(ctx, cx, cy, s, seed);
}

/* ------------------------------------------------------------------ */
/*  Conifer tree (for the winding-road hill)                           */
/* ------------------------------------------------------------------ */

function paintPine(ctx: Ctx, rng: Rng, x: number, y: number, h: number) {
  ctx.fillStyle = "rgba(18, 40, 30, 0.3)";
  ctx.beginPath();
  ctx.ellipse(x + h * 0.08, y + 3, h * 0.34, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  curve(ctx, [[x, y], [x + 1, y - h * 0.9]], "#4a3627", Math.max(2, h * 0.07), 0.95);
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const ty = y - h * (0.22 + t * 0.7);
    const tw = h * (0.3 - t * 0.2);
    ctx.fillStyle = ["#1f5144", "#25604a", "#2c6d50", "#357b56", "#458c5d"][i];
    ctx.beginPath();
    ctx.moveTo(x + 1, ty - h * 0.24);
    ctx.quadraticCurveTo(x + tw * 0.4, ty - h * 0.05, x + tw, ty + h * 0.05);
    ctx.lineTo(x - tw, ty + h * 0.05);
    ctx.quadraticCurveTo(x - tw * 0.4, ty - h * 0.05, x + 1, ty - h * 0.24);
    ctx.closePath();
    ctx.fill();
  }
  // sunlit left needles
  for (let i = 0; i < 10; i++) {
    const t = rng();
    const ty = y - h * (0.25 + t * 0.56);
    const tw = h * (0.26 - t * 0.18) * range(rng, 0.4, 0.95);
    dab(ctx, x - tw, ty + h * 0.02, range(rng, 2, 4), pick(rng, ["#78b073", "#93c17f", "#5c9c68"]), 0.75, 2, rng() * Math.PI, 1.4);
  }
}

/* ------------------------------------------------------------------ */
/*  Track across the whole world (side view, matching zone 0)          */
/* ------------------------------------------------------------------ */

function paintWorldTrack(ctx: Ctx, rng: Rng, x0: number, x1: number) {
  const strokeLine = (offset: number, color: string, width: number, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 10) {
      const y = heroTrackY(x) + offset;
      if (x === x0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  // ballast embankment face
  ctx.save();
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 10) {
    const y = heroTrackY(x) - 2;
    if (x === x0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let x = x1; x >= x0; x -= 10) ctx.lineTo(x, heroTrackY(x) + 11);
  ctx.closePath();
  const bed = ctx.createLinearGradient(0, 610, 0, 740);
  bed.addColorStop(0, "#cfbfa0");
  bed.addColorStop(0.55, "#b5a486");
  bed.addColorStop(1, "#8c7f68");
  ctx.fillStyle = bed;
  ctx.fill();
  ctx.restore();
  strokeLine(14, "rgba(18, 44, 32, 0.4)", 7, 1);
  strokeLine(-0.5, "#e8dabc", 3.4, 0.95);
  strokeLine(1.8, "#b8a586", 5, 0.55);

  const stones = ["#a99b82", "#b6a68c", "#c2b296", "#94866f", "#8b7d66", "#cfc0a4", "#7a6d59"];
  for (let x = x0; x <= x1; x += 2.3) {
    const ry = heroTrackY(x);
    for (let k = 0; k < 2; k++) {
      const dy = range(rng, 1.2, 11);
      dab(
        ctx,
        x + range(rng, -1.2, 1.2),
        ry + dy,
        range(rng, 0.8, 1.9),
        pick(rng, stones),
        range(rng, 0.3, 0.6),
        1,
        rng() * 6,
        range(rng, 1.15, 1.5),
      );
    }
  }
  // sleepers end-on
  for (let x = Math.ceil(x0 / 12.5) * 12.5; x <= x1; x += 12.5) {
    const y = heroTrackY(x);
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(38, 30, 24, 0.55)";
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(x - 0.4, y + 1.8);
    ctx.lineTo(x - 0.4, y + 6.4);
    ctx.stroke();
    ctx.strokeStyle = pick(rng, ["#6f533c", "#7d5f44", "#86664a", "#5f4734", "#96755a"]);
    ctx.lineWidth = range(rng, 3.8, 4.6);
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    ctx.lineTo(x, y + range(rng, 4.6, 5.8));
    ctx.stroke();
    ctx.restore();
  }
  // far rail + glints
  strokeLine(-2.4, "rgba(40, 36, 33, 0.9)", 2.4);
  strokeLine(-2.7, "rgba(150, 140, 125, 0.6)", 1.1);
  strokeLine(2.3, "rgba(20, 17, 14, 0.55)", 4.8);
  strokeLine(0.4, "#39342f", 3.8);
  strokeLine(0, "#7b7165", 2.3);
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#f6eedc";
  ctx.lineWidth = 1.2;
  let gx = x0;
  while (gx < x1) {
    const len = range(rng, 24, 120);
    const gx2 = Math.min(x1, gx + len);
    ctx.globalAlpha = range(rng, 0.5, 0.95);
    ctx.beginPath();
    for (let x = gx; x <= gx2; x += 8) {
      const y = heroTrackY(x) - 0.9;
      if (x === gx) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    gx = gx2 + range(rng, 8, 28);
  }
  ctx.restore();
  for (let jx = Math.ceil(x0 / 186) * 186; jx < x1; jx += 186) {
    const y = heroTrackY(jx);
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2b2723";
    ctx.lineWidth = 4.2;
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
}

/* ------------------------------------------------------------------ */
/*  Zone landmarks                                                     */
/* ------------------------------------------------------------------ */

function paintShed(ctx: Ctx, rng: Rng, x: number, y: number, w: number, h: number) {
  // base y is the ground line; simple timber farm shed
  const top = y - h;
  const wood = ctx.createLinearGradient(0, top, 0, y);
  wood.addColorStop(0, "#9a7652");
  wood.addColorStop(1, "#6b5139");
  ctx.fillStyle = wood;
  ctx.fillRect(x - w / 2, top + h * 0.3, w, h * 0.7);
  for (let i = 1; i < 9; i++) {
    curve(ctx, [[x - w / 2 + (w * i) / 9, top + h * 0.32], [x - w / 2 + (w * i) / 9, y - 2]], "rgba(52, 36, 24, 0.35)", 1, 0.8);
  }
  // roof
  ctx.fillStyle = "#8b5540";
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 8, top + h * 0.34);
  ctx.lineTo(x - w * 0.28, top);
  ctx.lineTo(x + w * 0.28, top);
  ctx.lineTo(x + w / 2 + 8, top + h * 0.34);
  ctx.closePath();
  ctx.fill();
  curve(ctx, [[x - w / 2 - 6, top + h * 0.33], [x - w * 0.28, top + 1], [x + w * 0.28, top + 1]], "#c98e6c", 2, 0.65);
  // door + shadow
  ctx.fillStyle = "#3d2e21";
  ctx.fillRect(x - w * 0.1, y - h * 0.34, w * 0.2, h * 0.34);
  ctx.fillStyle = "rgba(20, 36, 28, 0.28)";
  ctx.beginPath();
  ctx.ellipse(x + w * 0.18, y + 2, w * 0.62, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 10; i++) dab(ctx, x + range(rng, -w / 2, w / 2), y - range(rng, 2, h * 0.7), range(rng, 3, 6), pick(rng, ["#b89368", "#5b4632"]), 0.35, 2, rng() * 3, 1.5);
}

function paintHay(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = "rgba(30, 48, 34, 0.25)";
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 2, r * 1.25, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y);
  g.addColorStop(0, "#e0c274");
  g.addColorStop(1, "#a98342");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y - r * 0.8, r, 0, Math.PI * 2);
  ctx.fill();
  curve(ctx, [[x - r * 0.85, y - r * 0.9], [x, y - r * 1.7], [x + r * 0.85, y - r * 0.9]], "rgba(255, 244, 208, 0.5)", 1.4, 0.8);
  for (let k = 0; k < 4; k++) curve(ctx, [[x - r * 0.6 + k * r * 0.35, y - r * 1.6], [x - r * 0.65 + k * r * 0.35, y - r * 0.3]], "rgba(128, 94, 44, 0.35)", 1, 0.7);
}

function paintWorldPoles(ctx: Ctx) {
  // telegraph poles along the far side of the line, with sagging wires
  const xs: number[] = [];
  for (let x = 1740; x < WORLD_W - 80; x += 342) xs.push(x);
  const tops: [number, number][] = [];
  for (const x of xs) {
    const base = heroTrackY(x) - 20;
    const top = base - 112;
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = "#5c4634";
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(x, top);
    ctx.stroke();
    ctx.lineWidth = 3.6;
    for (const cy of [top + 8, top + 21]) {
      ctx.beginPath();
      ctx.moveTo(x - 14, cy);
      ctx.lineTo(x + 14, cy);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(196, 160, 118, 0.55)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x - 1.4, base - 4);
    ctx.lineTo(x - 1.4, top + 8);
    ctx.stroke();
    ctx.restore();
    tops.push([x, top + 8]);
    tops.push([x, top + 21]);
  }
  ctx.save();
  ctx.strokeStyle = "rgba(52, 48, 42, 0.5)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < xs.length - 1; i++) {
    for (const off of [8, 21]) {
      const a: [number, number] = [xs[i], heroTrackY(xs[i]) - 20 - 112 + off];
      const b: [number, number] = [xs[i + 1], heroTrackY(xs[i + 1]) - 20 - 112 + off];
      const sag = Math.min(26, 0.000045 * (b[0] - a[0]) ** 2 + 6);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, b[0], b[1]);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintStoneBridge(ctx: Ctx, x: number, rng: Rng) {
  const y = heroTrackY(x);
  const w = 190;
  const top = y - 10;
  const bottom = y + 62;
  // stone wall face
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, "#d3c7ad");
  g.addColorStop(0.6, "#b3a589");
  g.addColorStop(1, "#8a7e68");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, top);
  ctx.lineTo(x + w / 2, top);
  ctx.lineTo(x + w / 2 + 14, bottom);
  ctx.lineTo(x - w / 2 - 14, bottom);
  ctx.closePath();
  ctx.fill();
  // arch
  ctx.fillStyle = "#243b3a";
  ctx.beginPath();
  ctx.moveTo(x - 46, bottom);
  ctx.quadraticCurveTo(x - 46, bottom - 54, x, bottom - 54);
  ctx.quadraticCurveTo(x + 46, bottom - 54, x + 46, bottom);
  ctx.closePath();
  ctx.fill();
  // arch stones
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI - (i / 8) * Math.PI;
    const px = x + Math.cos(a) * 48;
    const py = bottom - 54 + Math.sin(a) * 54;
    dab(ctx, px, py, 5.2, i % 2 ? "#a79a80" : "#c5b89d", 0.9, 1, a, 1.2);
  }
  // stone joints
  for (let i = 0; i < 26; i++) {
    const sx = x + range(rng, -w / 2, w / 2);
    const sy = range(rng, top + 4, bottom - 4);
    if (Math.abs(sx - x) < 52 && sy > bottom - 58) continue;
    dab(ctx, sx, sy, range(rng, 3, 6.5), pick(rng, ["#e2d7bd", "#9c9079", "#bfb298"]), range(rng, 0.4, 0.7), 1, rng() * 6, 1.3);
  }
  curve(ctx, [[x - w / 2, top + 2], [x + w / 2, top + 2]], "#f3e9d2", 2.2, 0.7);
  // moss at the foot
  for (let i = 0; i < 18; i++) {
    dab(ctx, x + range(rng, -w / 2 - 10, w / 2 + 10), bottom - range(rng, 0, 12), range(rng, 3, 6.5), pick(rng, ["#4f8a70", "#6aa27c", "#3f7a6a"]), 0.65, 2, rng() * 3, 1.5);
  }
}

function paintStream(ctx: Ctx, x0: number, x1: number, rng: Rng) {
  const pts: [number, number][] = [];
  for (let x = x0; x <= x1; x += 40) {
    const t = (x - x0) / (x1 - x0);
    pts.push([x, 704 + Math.sin(t * Math.PI) * 20 + Math.sin(x * 0.01) * 4]);
  }
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [w, col, a] of [
    [24, "#6f8f7b", 0.55],
    [17, "#5b9cb4", 0.95],
    [7, "#8fc4d4", 0.8],
  ] as [number, string, number][]) {
    ctx.globalAlpha = a;
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
  }
  ctx.restore();
  // ripples + reeds
  for (let i = 0; i < 70; i++) {
    const t = rng();
    const x = x0 + t * (x1 - x0);
    const y = 704 + Math.sin(t * Math.PI) * 20 + range(rng, -6, 6);
    curve(ctx, [[x, y], [x + range(rng, 6, 16), y + range(rng, -1, 1)]], pick(rng, ["#e9f4f4", "#bfe0e8", "#4c7f98"]), range(rng, 0.8, 1.6), range(rng, 0.4, 0.8));
  }
  for (let i = 0; i < 40; i++) {
    const x = range(rng, x0, x1);
    const y = 704 + Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 20 + 11;
    for (let k = 0; k < 3; k++) blade(ctx, x + range(rng, -4, 4), y, range(rng, 12, 26), range(rng, -4, 6), pick(rng, ["#4f8a70", "#6aa27c", "#3f7a6a", "#7fb271"]), range(rng, 1.2, 2), 0.85);
  }
}

function paintRoad(ctx: Ctx, rng: Rng) {
  // winding pale road over the lofted hill in zone 3
  const roadPts: [number, number][] = [
    [4270, 790],
    [4420, 748],
    [4640, 706],
    [4830, 664],
    [4760, 612],
    [4890, 566],
    [5060, 540],
    [5180, 512],
  ];
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [w, col, a] of [
    [22, "#7d8a62", 0.5],
    [16, "#d8c79c", 0.95],
    [5, "#efe2bd", 0.7],
  ] as [number, string, number][]) {
    ctx.globalAlpha = a;
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    roadPts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.stroke();
  }
  ctx.restore();
  // wheel ruts + little stones
  for (let i = 0; i < 46; i++) {
    const t = rng() * (roadPts.length - 1);
    const i0 = Math.floor(t);
    const f = t - i0;
    const px = roadPts[i0][0] + (roadPts[Math.min(i0 + 1, roadPts.length - 1)][0] - roadPts[i0][0]) * f + range(rng, -8, 8);
    const py = roadPts[i0][1] + (roadPts[Math.min(i0 + 1, roadPts.length - 1)][1] - roadPts[i0][1]) * f + range(rng, -4, 4);
    dab(ctx, px, py, range(rng, 1.4, 3.2), pick(rng, ["#b9a47a", "#f4e7c6", "#8e7c5a"]), 0.55, 1, rng() * 3, 1.4);
  }
  // milestone posts along the road
  for (const [mx, my] of [
    [4500, 728],
    [4790, 636],
    [5020, 546],
  ] as [number, number][]) {
    ctx.fillStyle = "#f1e9d6";
    ctx.beginPath();
    ctx.roundRect(mx - 3.4, my - 17, 6.8, 17, 2);
    ctx.fill();
    ctx.fillStyle = "rgba(110, 96, 74, 0.55)";
    ctx.fillRect(mx - 3.4, my - 17, 2.4, 17);
    ctx.fillStyle = "#5c5040";
    ctx.fillRect(mx - 2, my - 12, 4, 1.2);
    ctx.fillRect(mx - 1.6, my - 9, 3, 3.4);
  }
}

function paintPostBox(ctx: Ctx, x: number, y: number) {
  // little red post box for the final halt
  curve(ctx, [[x, y], [x, y - 16]], "#4a3828", 3.2, 0.95);
  ctx.fillStyle = "#b9483a";
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 40, 16, 24, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  ctx.fillRect(x - 6, y - 38, 4, 19);
  ctx.fillStyle = "#2f2420";
  ctx.fillRect(x - 5, y - 34, 10, 2.2);
  ctx.fillStyle = "#7e2e24";
  ctx.beginPath();
  ctx.ellipse(x, y - 40, 8.6, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

/* ------------------------------------------------------------------ */
/*  Land base + chunked details                                        */
/* ------------------------------------------------------------------ */


/** Soft drifted cloud shadows pooled over the fields. */
function paintCloudShadows(ctx: Ctx, rng: Rng) {
  for (let i = 0; i < 18; i++) {
    const cx = range(rng, 1100, WORLD_W - 600);
    const cy = range(rng, 648, 830);
    const rx = range(rng, 170, 420);
    const ry = range(rng, 26, 58);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(range(rng, -0.12, 0.12));
    ctx.scale(1, ry / rx);
    const gr = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
    gr.addColorStop(0, "rgba(34, 76, 58, 0.2)");
    gr.addColorStop(0.6, "rgba(34, 76, 58, 0.12)");
    gr.addColorStop(1, "rgba(34, 76, 58, 0)");
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Flooded rice paddies: sky-reflecting water with rows of young rice. */
function paintPaddies(ctx: Ctx, rng: Rng) {
  const plots: [number, number, number, number][] = [
    [1390, 1750, 678, 742],
    [1780, 2070, 684, 750],
    [2290, 2660, 696, 760],
    [5960, 6300, 676, 726],
  ];
  for (const [x0, x1, yTop, yBottom] of plots) {
    ctx.save();
    const h = yBottom - yTop;
    const skew = range(rng, -26, 26);
    ctx.beginPath();
    ctx.moveTo(x0 + skew, yTop);
    ctx.lineTo(x1 + skew, yTop);
    ctx.lineTo(x1, yBottom);
    ctx.lineTo(x0, yBottom);
    ctx.closePath();
    const wg = ctx.createLinearGradient(0, yTop, 0, yBottom);
    wg.addColorStop(0, "#c7e4df");
    wg.addColorStop(0.45, "#9ccdd0");
    wg.addColorStop(1, "#6da8ae");
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.strokeStyle = "rgba(104, 112, 78, 0.85)";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.clip();
    // sky reflections + ripples
    for (let i = 0; i < 26; i++) {
      const rx = range(rng, x0, x1 + skew);
      const ry = range(rng, yTop + 3, yBottom - 2);
      curve(ctx, [[rx, ry], [rx + range(rng, 14, 46), ry + range(rng, -1, 1)]], pick(rng, ["rgba(240,248,238,0.5)", "rgba(190,224,226,0.55)", "rgba(88,142,152,0.45)"]), range(rng, 1, 2.2), 0.7);
    }
    // rice rows
    for (let y = yTop + 7; y < yBottom - 3; y += 8.5) {
      const inset = ((y - yTop) / h) * 8;
      for (let x = x0 + 8 + inset; x < x1 - 4; x += 11) {
        blade(ctx, x + skew * (1 - (y - yTop) / h) + range(rng, -1.5, 1.5), y, range(rng, 5, 9), range(rng, -1, 2), pick(rng, ["#5c9c5a", "#73b065", "#8bc074", "#498a55"]), range(rng, 1, 1.6), 0.9);
      }
    }
    ctx.restore();
  }
}

/** Small irrigation pond with sky reflection, lilies and reeds. */
function paintPond(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, rng: Rng) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 9, ry + 5, 0.05, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(196, 190, 154, 0.95)";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0.05, 0, Math.PI * 2);
  const wg = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
  wg.addColorStop(0, "#c6e4e2");
  wg.addColorStop(0.5, "#8bc3ca");
  wg.addColorStop(1, "#5b9aa8");
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 34; i++) {
    const x = range(rng, cx - rx, cx + rx);
    const y = range(rng, cy - ry, cy + ry);
    curve(ctx, [[x, y], [x + range(rng, 10, 34), y + range(rng, -1, 1)]], pick(rng, ["rgba(246,250,238,0.55)", "rgba(196,228,228,0.5)", "rgba(74,124,138,0.45)"]), range(rng, 1, 2), 0.7);
  }
  // floating lily pads
  for (let i = 0; i < 12; i++) {
    const a = range(rng, 0, Math.PI * 2);
    const d = range(rng, 0.2, 0.8);
    ctx.save();
    ctx.translate(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d);
    ctx.rotate(rng() * 3);
    ctx.fillStyle = pick(rng, ["#4f8f5d", "#65a368", "#3e7b54"]);
    ctx.beginPath();
    ctx.ellipse(0, 0, range(rng, 5, 9), range(rng, 3, 5.4), 0, 0.3, Math.PI * 2 - 0.2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // reeds around the bank
  for (let i = 0; i < 40; i++) {
    const a = range(rng, 0, Math.PI * 2);
    const x = cx + Math.cos(a) * (rx + range(rng, -4, 8));
    const y = cy + Math.sin(a) * (ry + range(rng, -2, 4));
    blade(ctx, x, y, range(rng, 12, 26), range(rng, -8, 8), pick(rng, ["#4f8a63", "#6aa274", "#3d7656", "#86b77c"]), range(rng, 1.2, 2), 0.85);
  }
}

export function paintRideLandBase(ctx: Ctx, withTrack = true) {
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);
  const rng = mulberry(8111);

  // far mountain ridges + horizon haze
  ctx.save();
  // far hazy ridge layer (matches the zone0 horizon painter)
  const ridgeA = ctx.createLinearGradient(0, 450, 0, 660);
  ridgeA.addColorStop(0, "rgba(157, 185, 216, 0.94)");
  ridgeA.addColorStop(0.55, "rgba(157, 185, 216, 0.78)");
  ridgeA.addColorStop(1, "rgba(196, 214, 208, 0.18)");
  ctx.beginPath();
  ctx.moveTo(-40, 560);
  for (let x = -40; x <= WORLD_W + 40; x += 120) {
    ctx.lineTo(x, 486 + Math.sin(x * 0.0016 + 0.7) * 22 + Math.sin(x * 0.0007) * 14);
  }
  ctx.lineTo(WORLD_W + 40, 680);
  ctx.lineTo(-40, 680);
  ctx.closePath();
  ctx.fillStyle = ridgeA;
  ctx.fill();
  const ridgeB = ctx.createLinearGradient(0, 490, 0, 690);
  ridgeB.addColorStop(0, "rgba(136, 171, 196, 0.95)");
  ridgeB.addColorStop(0.6, "rgba(136, 171, 196, 0.72)");
  ridgeB.addColorStop(1, "rgba(186, 208, 194, 0.18)");
  ctx.beginPath();
  ctx.moveTo(-40, 600);
  for (let x = -40; x <= WORLD_W + 40; x += 100) {
    ctx.lineTo(x, 524 + Math.sin(x * 0.0021 + 2) * 18 + Math.sin(x * 0.0009 + 0.4) * 10);
  }
  ctx.lineTo(WORLD_W + 40, 700);
  ctx.lineTo(-40, 700);
  ctx.closePath();
  ctx.fillStyle = ridgeB;
  ctx.fill();
  // soft dapple patches in the far hills
  for (let i = 0; i < 260; i++) {
    const x = range(rng, -40, WORLD_W + 40);
    const y = range(rng, 470, 620);
    dab(ctx, x, y, range(rng, 30, 90), pick(rng, ["#8eaaca", "#a8c0d9", "#c0d2e3", "#7f9fc1"]), range(rng, 0.05, 0.13), 1, 0, range(rng, 2.4, 4));
  }
  // distant forest line along the horizon of the fields (softer, matching zone0)
  for (let x = -20; x < WORLD_W + 40; x += 16) {
    const baseY = 566 + Math.sin(x * 0.013) * 8 + Math.sin(x * 0.041 + 1.2) * 4;
    const forestCols = ["#5d8f86", "#52857c", "#4a7d70", "#61958a"];
    dab(ctx, x, baseY + range(rng, -8, 8), range(rng, 16, 32), pick(rng, forestCols), 0.86, 1, rng() * 6, 1.5);
    dab(ctx, x + range(rng, -20, 20), baseY + 22, range(rng, 20, 34), pick(rng, forestCols), 0.88, 1, rng() * 6, 1.6);
  }
  for (let i = 0; i < 90; i++) {
    dab(ctx, range(rng, 0, WORLD_W), range(rng, 560, 600), range(rng, 50, 110), "#f6edd6", range(rng, 0.04, 0.1), 1, 0, 3.2);
  }
  // third near ridge: soft blue-green rolling hills with tree clumps
  const ridgeC = ctx.createLinearGradient(0, 560, 0, 690);
  ridgeC.addColorStop(0, "rgba(126, 168, 144, 0.94)");
  ridgeC.addColorStop(0.55, "rgba(118, 162, 142, 0.86)");
  ridgeC.addColorStop(1, "rgba(128, 172, 144, 0.32)");
  ctx.beginPath();
  ctx.moveTo(-40, 620);
  for (let x = -40; x <= WORLD_W + 40; x += 80) {
    const y = 584 + Math.sin(x * 0.0027 + 1.5) * 17 + Math.sin(x * 0.0011 + 0.3) * 8;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(WORLD_W + 40, 700);
  ctx.lineTo(-40, 700);
  ctx.closePath();
  ctx.fillStyle = ridgeC;
  ctx.fill();
  for (let x = -20; x < WORLD_W + 40; x += 27) {
    const y = 590 + Math.sin(x * 0.0027 + 1.5) * 17 + Math.sin(x * 0.0011 + 0.3) * 8;
    dab(ctx, x + range(rng, -8, 8), y + range(rng, -3, 12), range(rng, 12, 24), pick(rng, ["#5c8f7e", "#699c85", "#4f8272", "#7aaa8f"]), 0.85, 1, rng() * 6, 1.45);
  }
  // hazy band blending ridges into the fields
  const haze = ctx.createLinearGradient(0, 560, 0, 680);
  haze.addColorStop(0, "rgba(240, 240, 218, 0)");
  haze.addColorStop(0.55, "rgba(240, 238, 214, 0.32)");
  haze.addColorStop(1, "rgba(230, 236, 214, 0.62)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 560, WORLD_W, 120);
  ctx.restore();

  // rolling field ground
  ctx.save();
  ctx.beginPath();
  smoothPath(ctx, groundPts);
  ctx.lineTo(WORLD_W + 80, 950);
  ctx.lineTo(-120, 950);
  ctx.closePath();
  const gg = ctx.createLinearGradient(0, 560, 0, 900);
  gg.addColorStop(0, "#b4d49b");
  gg.addColorStop(0.28, "#8fbe82");
  gg.addColorStop(0.55, "#71a873");
  gg.addColorStop(0.8, "#528d68");
  gg.addColorStop(1, "#3d7b5a");
  ctx.fillStyle = gg;
  ctx.fill();
  ctx.restore();

  // cloud-shadow pools drifting across the fields (painted)
  paintCloudShadows(ctx, rng);
  // flooded rice paddies + irrigation pond near the home-to-countryside transition
  paintPaddies(ctx, rng);
  paintPond(ctx, 2740, 716, 132, 30, rng);

  // zone 2: stream + stone bridge
  paintStream(ctx, 3020, 4260, rng);
  paintStoneBridge(ctx, 3640, rng);

  // zone 3: winding road + conifers
  paintRoad(ctx, rng);

  // trees, shrubs scattered across the zones (behind the track)
  const trees: [number, number, number, boolean][] = [
    [1700, 632, 30, true],
    [1960, 618, 24, true],
    [2280, 634, 34, false],
    [2620, 622, 28, true],
    [2860, 610, 22, true],
    [3120, 630, 26, true],
    [3340, 608, 20, true],
    [4020, 624, 28, false],
    [4260, 610, 23, true],
    [4680, 596, 26, true],
    [5120, 590, 30, true],
    [5380, 606, 26, false],
    [5620, 622, 30, false],
    [5880, 608, 25, true],
    [6140, 618, 31, false],
    [6400, 606, 24, true],
    [6660, 620, 30, true],
    [7060, 612, 34, false],
    [7300, 624, 26, true],
  ];
  for (const [tx, ty, tr, dark] of trees) paintTreeClump(ctx, rng, tx, ty, tr, dark);
  // conifers on the road hill
  for (const [px, py, ph] of [
    [4460, 648, 74],
    [4620, 632, 58],
    [4900, 610, 86],
    [5010, 588, 66],
    [5240, 566, 78],
    [4700, 590, 54],
    [5340, 600, 60],
  ] as [number, number, number][]) {
    paintPine(ctx, rng, px, py, ph);
  }

  // zone 1 village: farm shed, hay bales, fence
  paintShed(ctx, rng, 2030, 668, 106, 60);
  paintShed(ctx, rng, 2186, 656, 72, 42);
  for (const [hx, hy, hr] of [
    [1892, 664, 12],
    [1922, 666, 11],
    [1862, 668, 10],
    [2286, 660, 11],
  ] as [number, number, number][]) {
    paintHay(ctx, hx, hy, hr);
  }
  // split-rail fence along the field
  for (let x = 2330; x < 2640; x += 46) {
    const fy = groundYAt(groundPts, x) + 12;
    curve(ctx, [[x, fy], [x, fy - 22]], "#6d5138", 2.8, 0.95);
  }
  for (const off of [8, 16]) {
    curve(
      ctx,
      Array.from({ length: 8 }, (_, i) => {
        const x = 2320 + i * 44;
        return [x, groundYAt(groundPts, x) + 12 - off] as [number, number];
      }),
      "#8b6a4a",
      2.1,
      0.9,
    );
  }

  // zone 4 orchard: replanted small fruit trees + ladder + crates + shed
  for (let x = 5500; x <= 6430; x += 86) {
    const gy = groundYAt(groundPts, x) + 12;
    paintTreeClump(ctx, rng, x + range(rng, -16, 16), gy, range(rng, 17, 24), rng() < 0.35);
    for (let k = 0; k < 5; k++) {
      dab(ctx, x + range(rng, -16, 16), gy - range(rng, 26, 46), range(rng, 2, 3.6), pick(rng, ["#f4a58c", "#f8d7c4", "#fff0e2"]), 0.8, 2, rng() * 3, 1.3);
    }
  }
  // leaning ladder
  ctx.save();
  ctx.strokeStyle = "#a17b52";
  ctx.lineCap = "round";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(5902, 646);
  ctx.lineTo(5936, 586);
  ctx.moveTo(5916, 648);
  ctx.lineTo(5950, 588);
  ctx.stroke();
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(5904 + i * 6, 640 - i * 9.6);
    ctx.lineTo(5918 + i * 6, 642 - i * 9.6);
    ctx.stroke();
  }
  ctx.restore();
  paintShed(ctx, rng, 6330, 660, 82, 48);

  // zone 5 sunset halt: small open shelter + bench + post box + lone tree
  {
    const hx = 6250;
    const gy = groundYAt(groundPts, 6250) + 6;
    // platform
    ctx.fillStyle = "#cfc6b3";
    ctx.beginPath();
    ctx.roundRect(hx - 110, gy - 4, 240, 12, 2);
    ctx.fill();
    ctx.fillStyle = "#a39a87";
    ctx.fillRect(hx - 110, gy + 5, 240, 4);
    // posts + shallow roof
    for (const px of [hx - 70, hx + 64]) {
      ctx.fillStyle = "#e7e0cf";
      ctx.fillRect(px - 3.5, gy - 54, 7, 50);
      ctx.fillStyle = "rgba(92, 84, 70, 0.35)";
      ctx.fillRect(px + 1, gy - 54, 3, 50);
    }
    ctx.fillStyle = "#8e9ca0";
    ctx.beginPath();
    ctx.moveTo(hx - 96, gy - 50);
    ctx.lineTo(hx - 40, gy - 68);
    ctx.lineTo(hx + 40, gy - 68);
    ctx.lineTo(hx + 96, gy - 50);
    ctx.lineTo(hx + 96, gy - 45);
    ctx.lineTo(hx - 96, gy - 45);
    ctx.closePath();
    ctx.fill();
    curve(ctx, [[hx - 96, gy - 50], [hx - 40, gy - 68], [hx + 40, gy - 68], [hx + 96, gy - 50]], "#eef2ea", 1.8, 0.75);
    // bench
    ctx.fillStyle = "#8b6a4a";
    ctx.fillRect(hx - 34, gy - 20, 70, 4.6);
    ctx.fillStyle = "#6d5138";
    ctx.fillRect(hx - 28, gy - 16, 4, 12);
    ctx.fillRect(hx + 26, gy - 16, 4, 12);
    // hanging lamp
    curve(ctx, [[hx, gy - 68], [hx, gy - 54]], "#4f483d", 1.4, 0.9);
    ctx.fillStyle = "#4f483d";
    ctx.beginPath();
    ctx.moveTo(hx - 9, gy - 46);
    ctx.lineTo(hx + 9, gy - 46);
    ctx.lineTo(hx + 4, gy - 54);
    ctx.lineTo(hx - 4, gy - 54);
    ctx.closePath();
    ctx.fill();
    dab(ctx, hx, gy - 46, 4.6, "#fff1c8", 0.95, 0);
    paintPostBox(ctx, hx + 122, gy);
    paintTreeClump(ctx, rng, hx + 190, gy + 4, 42, false);
    // pale sea band on the horizon beyond the halt
    const sea = ctx.createLinearGradient(0, 552, 0, 590);
    sea.addColorStop(0, "rgba(150, 190, 210, 0.85)");
    sea.addColorStop(1, "rgba(108, 156, 186, 0.85)");
    ctx.fillStyle = sea;
    ctx.fillRect(6040, 552, WORLD_W - 5980, 36);
    for (let i = 0; i < 46; i++) {
      const sx = range(rng, 6080, WORLD_W);
      const sy = range(rng, 558, 584);
      curve(ctx, [[sx, sy], [sx + range(rng, 8, 22), sy]], pick(rng, ["#d7ebf0", "#eaf5f6", "#7faac4"]), range(rng, 0.9, 1.5), range(rng, 0.35, 0.7));
    }
  }

  // more shrubs and fence posts along the fields
  for (let x = 1760; x < WORLD_W - 120; x += 410) {
    const gy = groundYAt(groundPts, x) + 10;
    if (x > 5480 && x < 6460) continue; // orchard has its own
    paintShrub(ctx, rng, x + range(rng, -40, 40), gy, range(rng, 9, 14), rng() < 0.5);
  }

  if (withTrack) {
    paintWorldPoles(ctx);
    paintWorldTrack(ctx, rng, 0, WORLD_W);
  }

  // light wash towards the bottom of the land (behind the foreground layer)
  const bottom = ctx.createLinearGradient(0, 760, 0, 900);
  bottom.addColorStop(0, "rgba(30, 70, 60, 0)");
  bottom.addColorStop(1, "rgba(24, 60, 56, 0.55)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, 760, WORLD_W, 140);
}

/** Fine grass, verge tufts and wildflowers for one x-chunk of the world land. */
export function paintRideLandChunk(ctx: Ctx, index: number) {
  const chunk = LAND_CHUNKS[index];
  if (!chunk) return;
  const rng = mulberry(chunk.seed);
  const { x0, x1 } = chunk;

  // field grass texture on the rolling ground
  for (let i = 0; i < 1500; i++) {
    const x = range(rng, x0, x1);
    const gy = groundYAt(groundPts, x);
    const tx = heroTrackY(x);
    const yMin = gy + 4;
    const yMax = Math.min(tx - 10, gy + 120);
    if (yMax <= yMin) continue;
    const y = range(rng, yMin, yMax);
    const d = (y - yMin) / Math.max(1, yMax - yMin);
    const swath = Math.sin(x * 0.011 + y * 0.02) * 0.55 + Math.sin(x * 0.024 - y * 0.014) * 0.45;
    const col =
      d < 0.45
        ? swath > -0.1
          ? pick(rng, ["#cfe38c", "#bdd97f", "#e2ee9f", "#a9cd7a"])
          : pick(rng, ["#7fb273", "#6aa56c", "#8cbe7c"])
        : swath > 0.1
          ? pick(rng, ["#6aa56c", "#5b9a66", "#7fb273"])
          : pick(rng, ["#3f805e", "#478967", "#2f7056"]);
    blade(ctx, x, y, range(rng, 5, 11) + d * 4, range(rng, 0.4, 4.2), col, range(rng, 1.1, 2.0), range(rng, 0.35, 0.72));
  }

  // verge under the railway embankment
  for (let i = 0; i < 340; i++) {
    const x = range(rng, x0, x1);
    const d = rng();
    const y = heroTrackY(x) + 12 + d * 15;
    const swath = Math.sin(x * 0.021 + d * 2.6) * 0.5 + 0.5;
    const col =
      d < 0.34
        ? swath > 0.6
          ? pick(rng, ["#d3e78c", "#aed274"])
          : pick(rng, ["#7fb067", "#6da264", "#5c9563"])
        : d < 0.72
          ? swath > 0.64
            ? pick(rng, ["#c2dd7f", "#9bc66c"])
            : pick(rng, ["#6da264", "#5c9563", "#4e8860"])
          : pick(rng, ["#2f6d63", "#39796a", "#27635f"]);
    blade(ctx, x, y, range(rng, 8, 14) + d * 9, range(rng, 0.8, 5.8), col, range(rng, 1.1, 1.9), range(rng, 0.5, 0.85));
  }
  for (let x = Math.ceil(x0 / 32) * 32; x < x1; x += 32) {
    const jx = x + range(rng, -10, 10);
    const y = heroTrackY(jx) + range(rng, 14, 22);
    const pal = rng() < 0.55 ? ["#c2dd7f", "#9bc66c", "#aed274", "#7fb067", "#6da264"] : ["#6da264", "#5c9563", "#4e8860", "#39796a"];
    paintGrassTuft(ctx, rng, jx, y, range(rng, 13, 22), Math.round(range(rng, 6, 9)), pal, rng() < 0.6);
  }
  // occasional wildflower drift along the line
  if (rng() < 0.8) {
    const cx = range(rng, x0 + 40, x1 - 40);
    const col = pick(rng, ["#fffaf0", "#f8e28c", "#e8654f", "#f4a58c"]);
    for (let k = 0; k < 7; k++) {
      const fx = cx + range(rng, -52, 52);
      paintFlower(ctx, rng, fx, heroTrackY(fx) + range(rng, 11, 18), range(rng, 2.0, 2.8), rng() < 0.8 ? col : pick(rng, ["#fffaf0", "#f8e28c", "#f4a58c"]));
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Foreground meadow (own faster layer, x 0..FG_W)                    */
/* ------------------------------------------------------------------ */

export function paintRideForegroundBase(ctx: Ctx) {
  ctx.clearRect(0, 0, FG_W, WORLD_H);
  const rng = mulberry(6401);
  const pts: [number, number][] = [];
  for (let x = -120; x <= FG_W + 60; x += 90) pts.push([x, fgCrestY(x)]);
  ctx.save();
  ctx.beginPath();
  smoothPath(ctx, pts);
  ctx.lineTo(FG_W + 60, 950);
  ctx.lineTo(-120, 950);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 730, 0, 920);
  g.addColorStop(0, "#9eca73");
  g.addColorStop(0.28, "#7fb267");
  g.addColorStop(0.55, "#5b9963");
  g.addColorStop(0.78, "#38776e");
  g.addColorStop(1, "#265e69");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  // crest sunlit strokes across the world
  for (let x = -60; x < FG_W + 20; x += 4.6) {
    const top = fgCrestY(x);
    blade(ctx, x, top + range(rng, 2, 14), range(rng, 5, 11), range(rng, 0.4, 4.2), pick(rng, ["#e3f0a4", "#d3e78d", "#c2dd7f", "#eaf3b4", "#b6d678"]), range(rng, 1.2, 2.0), range(rng, 0.55, 0.85));
    if (rng() < 0.4) blade(ctx, x, top + range(rng, 14, 30), range(rng, 7, 14), range(rng, 1, 5), pick(rng, ["#6aa865", "#4f9169", "#7fb26c", "#5b9966"]), range(rng, 1.3, 2.2), range(rng, 0.45, 0.72));
  }
}

export function paintRideForegroundChunk(ctx: Ctx, index: number) {
  const chunk = FG_CHUNKS[index];
  if (!chunk) return;
  const rng = mulberry(chunk.seed);
  const { x0, x1 } = chunk;
  const lights = ["#dcea92", "#cfe181", "#bdd773", "#a9cd6d"];
  const mids = ["#8fbd6c", "#7cae68", "#6aa265", "#5b9866"];
  const shadows = ["#3f8274", "#34766f", "#2c6f6e", "#28656b", "#215a64"];
  const farGreens = ["#6aa865", "#82b76b", "#99c675", "#b0d27f", "#c8dd8c", "#dbe993"];
  const nearGreens = ["#26646a", "#2c6f6e", "#34786f", "#3d7f6e", "#4c8d70", "#5d9c70"];

  // combed grass strokes
  for (let i = 0; i < 520; i++) {
    const x = range(rng, x0, x1);
    const top = fgCrestY(x);
    const y = top + 2 + rng() * (930 - top);
    const depth = (y - top) / (930 - top);
    const swath = Math.sin(x * 0.011 + y * 0.02) * 0.55 + Math.sin(x * 0.024 - y * 0.014 + 1.3) * 0.45;
    let color: string;
    if (depth < 0.42) color = swath > -0.15 ? pick(rng, lights) : pick(rng, mids);
    else if (depth < 0.7) color = swath > 0.1 ? pick(rng, mids) : swath < -0.3 ? pick(rng, shadows) : pick(rng, ["#7cae68", "#6aa265", "#5b9866", "#4c8f79"]);
    else color = swath > 0.25 ? pick(rng, ["#4c8f79", "#5d9c7d"]) : pick(rng, shadows);
    blade(ctx, x, y, range(rng, 5, 12) + depth * range(rng, 0, 7), range(rng, 0.4, 6.5), color, range(rng, 1.1, 2.1), range(rng, 0.4, 0.8));
  }
  // wind-combed long strokes
  for (let band = 0; band < 4; band++) {
    const baseY = 794 + band * 26;
    const lightBand = band % 2 === 0;
    for (let i = 0; i < 42; i++) {
      const x = range(rng, x0, x1);
      const wave = Math.sin(x * 0.0085 + band * 1.6) * 12;
      const top = fgCrestY(x);
      const y = Math.max(top + 4, baseY + wave + range(rng, -7, 7));
      const depth = (y - top) / Math.max(1, 930 - top);
      const col = lightBand ? pick(rng, depth < 0.55 ? ["#c9e085", "#dceb98", "#b3d67c"] : mids) : pick(rng, depth < 0.5 ? ["#4f9169", "#5b9966", "#3f8274"] : ["#2f716f", "#3b8074", "#27666b"]);
      blade(ctx, x, y, range(rng, 16, 30) * (0.72 + depth * 0.4), range(rng, 2.6, 10), col, range(rng, 1.1, 2.1), range(rng, 0.22, 0.42));
    }
  }
  // fan tufts
  for (let i = 0; i < 22; i++) {
    const x = range(rng, x0, x1);
    const top = fgCrestY(x);
    const y = range(rng, top + 6, 908);
    const depth = smooth(760, 900, y);
    paintGrassTuft(ctx, rng, x, y, range(rng, 18, 32) * (0.75 + depth * 0.6), Math.round(range(rng, 6, 10)), depth < 0.4 ? farGreens : depth < 0.7 ? farGreens.slice(1).concat(nearGreens.slice(2)) : nearGreens, depth > 0.22);
  }
  // flower drift every chunk
  const cx = range(rng, x0 + 60, x1 - 60);
  const col = pick(rng, ["#fffaf0", "#f8e28c", "#e8654f", "#f4a58c"]);
  for (let k = 0; k < 8; k++) {
    const fx = cx + range(rng, -70, 70);
    const fy = Math.min(906, fgCrestY(fx) + range(rng, 10, 58));
    paintFlower(ctx, rng, fx, fy, range(rng, 2.8, 4.4) * (0.85 + smooth(760, 900, fy) * 0.4), rng() < 0.8 ? col : pick(rng, ["#fffaf0", "#f8e28c", "#f4a58c"]));
  }
  // seed heads
  for (let i = 0; i < 14; i++) {
    const x = range(rng, x0, x1);
    const y = Math.min(904, fgCrestY(x) + range(rng, 16, 90));
    const lean = range(rng, 1.5, 6);
    const h = range(rng, 8, 14);
    blade(ctx, x, y, h, lean, pick(rng, ["#c9e085", "#b6d678", "#9bc66c"]), range(rng, 0.9, 1.4), 0.6);
    if (rng() < 0.6) dab(ctx, x + lean, y - h, range(rng, 1.2, 1.9), pick(rng, ["#f6ecd0", "#e9d9a4", "#fff6df"]), 0.8, 2, 1.15, 1.7);
  }
  // occasional rock
  if (rng() < 0.55) {
    const rx = range(rng, x0 + 60, x1 - 60);
    paintRock(ctx, rng, rx, fgCrestY(rx) + range(rng, 30, 60), range(rng, 9, 14));
  }
}

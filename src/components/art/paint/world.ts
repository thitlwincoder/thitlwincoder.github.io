import { blade, curve, dab, mulberry, pick, range, smooth, type Ctx, type Rng } from "./engine";
import { paintForegroundBase, paintForegroundChunk } from "./foreground";
import {
  HERO_W,
  heroTrackY,
  paintGrassTuft,
  paintTreeClump,
} from "./hero";

/** Logical width of the painted railway world (zone 0 home = 0..1600). */
export const WORLD_W = 7600;
export const WORLD_H = 900;
/** Furthest camera x for a 1600-wide view. */
export const CAM_MAX = WORLD_W - HERO_W;
/** Wider foreground layer (it travels 1.22× faster than the land). */
export const FG_W = 9400;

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

export function paintRideLandBase(ctx: Ctx, withTrack = true) {
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);
  const rng = mulberry(8111);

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
  for (const [tx, ty, tr, dark] of trees) {
    if (ty <= heroTrackY(tx)) paintTreeClump(ctx, rng, tx, ty, tr, dark);
  }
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
    if (py <= heroTrackY(px)) paintPine(ctx, rng, px, py, ph);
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
}

/* ------------------------------------------------------------------ */
/*  Foreground meadow (own faster layer, x 0..FG_W)                    */
/* ------------------------------------------------------------------ */

export function paintRideForegroundBase(ctx: Ctx) {
  paintForegroundBase(ctx, FG_W);
}

export function paintRideForegroundChunk(ctx: Ctx, index: number) {
  const chunk = FG_CHUNKS[index];
  if (!chunk) return;
  paintForegroundChunk(ctx, chunk.x0, chunk.x1, chunk.seed, index);
}

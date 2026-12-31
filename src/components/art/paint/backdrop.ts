import { curve, dab, mulberry, pick, range, type Ctx, type Rng } from "./engine";

/* ------------------------------------------------------------------ */
/*  Ghibli-style backdrop: sky, clouds, alpine peaks, mist, foothills  */
/* ------------------------------------------------------------------ */

/** Tileable sky strips. */
export const CLOUD_W = 2400;
export const CLOUD_H = 620;

/** Alpine peak range (travels at 0.16×). */
export const PEAK_W = 3800;
export const PEAK_H = 560;
export const PEAK_Y = 80;

/** Sea of clouds wrapping the mountain bases (0.24×). */
export const MIST_W = 4200;
export const MIST_H = 400;
export const MIST_Y = 280;

/** Green foothill ridge that joins the peaks to the fields (0.34×). */
export const FOOTHILL_W = 4800;
export const FOOTHILL_H = 380;
export const FOOTHILL_Y = 330;

/** x offsets needed so a brush stamp or cluster tiles seamlessly across `wrapW`. */
function wrapOffsets(x: number, reach: number, wrapW: number) {
  const out = [x];
  if (x - reach < 0) out.push(x + wrapW);
  if (x + reach > wrapW) out.push(x - wrapW);
  return out;
}

/* ------------------------------------------------------------------ */
/*  Sky: vivid Ghibli azure fading to a warm luminous horizon          */
/* ------------------------------------------------------------------ */

export function paintSky(
  ctx: Ctx,
  w: number,
  h: number,
  stops: [number, string][],
  bands: string[],
  seed: number,
  haze: [number, string][],
) {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const rng = mulberry(seed);
  for (let i = 0; i < 150; i++) {
    const y = range(rng, 0, 640);
    const band = Math.min(bands.length - 2, Math.floor((y / 640) * (bands.length - 1)));
    dab(
      ctx,
      range(rng, -80, w + 80),
      y,
      range(rng, 50, 150),
      pick(rng, [bands[band], bands[band + 1]]),
      range(rng, 0.04, 0.1),
      0,
      0,
      range(rng, 2.6, 5.2),
    );
  }
  const lift = ctx.createLinearGradient(0, 380, 0, 660);
  for (const [at, color] of haze) lift.addColorStop(at, color);
  ctx.fillStyle = lift;
  ctx.fillRect(0, 380, w, 300);
}

export function paintGhibliSky(ctx: Ctx, w: number, h: number) {
  paintSky(
    ctx,
    w,
    h,
    [
      [0, "#1a5fb4"],
      [0.16, "#2f7fcb"],
      [0.36, "#57a3dc"],
      [0.54, "#8cc4e5"],
      [0.68, "#c6e1e8"],
      [0.8, "#eaf0dc"],
      [0.92, "#f6efd7"],
      [1, "#f8e6c2"],
    ],
    ["#1c63b7", "#2f7fcb", "#4b97d6", "#6fb0e0", "#93c6e6", "#c1dfea", "#e5eee0", "#f4ecd4"],
    20260731,
    [
      [0, "rgba(240,244,224,0)"],
      [0.6, "rgba(240,244,224,0.28)"],
      [1, "rgba(248,238,208,0.5)"],
    ],
  );
}

export type BackdropVariant = "mountain" | "field" | "sea";

/* ------------------------------------------------------------------ */
/*  High cirrus streaks                                                */
/* ------------------------------------------------------------------ */

export function paintGhibliCirrus(ctx: Ctx) {
  ctx.clearRect(0, 0, CLOUD_W, CLOUD_H);
  const defs: [number, number, number, number, number, number][] = [
    // x, y, length, angle(rad), width, alpha
    [180, 70, 540, -0.08, 18, 0.3],
    [760, 120, 450, -0.05, 14, 0.25],
    [1260, 64, 620, -0.09, 20, 0.28],
    [1820, 130, 490, -0.06, 15, 0.24],
    [2240, 88, 400, -0.07, 17, 0.22],
    [540, 210, 380, 0.04, 11, 0.18],
    [1540, 230, 420, 0.03, 11, 0.16],
    [300, 300, 300, -0.02, 9, 0.14],
    [1080, 320, 340, 0.02, 9, 0.14],
    [2000, 290, 320, -0.03, 9, 0.13],
  ];
  for (let d = 0; d < defs.length; d++) {
    const [x0, y0, len, ang, width, alpha] = defs[d];
    const rng = mulberry(9100 + d * 17);
    const n = Math.round(len / 7);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const taper = Math.sin(Math.PI * t);
      const x = x0 + Math.cos(ang) * len * t;
      const y = y0 + Math.sin(ang) * len * t + Math.sin(t * 7 + d) * 9;
      const r = width * (0.35 + 0.65 * taper) * range(rng, 0.8, 1.2);
      const a = alpha * taper * range(rng, 0.35, 1);
      const offs = wrapOffsets(((x % CLOUD_W) + CLOUD_W) % CLOUD_W, r * 5, CLOUD_W);
      for (const ox of offs) {
        dab(ctx, ox, y, r, pick(rng, ["#ffffff", "#f8fbff", "#eef6fd"]), a, 0, ang, range(rng, 4.2, 6.4));
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Cumulus clouds (far bank + towering main layer)                    */
/* ------------------------------------------------------------------ */

function paintCloudMound(
  ctx: Ctx,
  cx: number,
  baseY: number,
  s: number,
  seed: number,
  pal: { body: string[]; shadow: string[]; hi: string[] },
  wrapW = CLOUD_W,
) {
  const rng = mulberry(seed);
  const spans: [number, number, number][] = [
    [-128, 2, 36],
    [-84, -12, 42],
    [-34, -26, 46],
    [20, -32, 44],
    [72, -18, 42],
    [118, 0, 36],
    [-152, 12, 28],
    [148, 14, 28],
    [-60, -46, 32],
    [12, -58, 34],
    [58, -44, 30],
  ];
  const lobes = spans.map(([dx, dy, r]) => ({
    x: cx + dx * s + range(rng, -6, 6) * s,
    y: baseY + dy * s + range(rng, -4, 4) * s,
    r: r * s * range(rng, 0.88, 1.12),
  }));
  const xs = wrapOffsets(cx, 190 * s, wrapW);
  for (const shift of xs) {
    const dx = shift - cx;
    for (const p of lobes) {
      dab(ctx, p.x + dx + p.r * 0.14, p.y + p.r * 0.16, p.r * 1.02, pick(rng, pal.shadow), 0.72, 1, rng() * 6, 1.15);
    }
    for (const p of lobes) {
      dab(ctx, p.x + dx, p.y, p.r * 0.95, pick(rng, pal.body), 0.94, 1, rng() * 6, range(rng, 1.02, 1.16));
      for (let k = 0; k < 2; k++) {
        const a = -Math.PI * range(rng, 0.55, 0.98);
        dab(
          ctx,
          p.x + dx + Math.cos(a) * p.r * 0.28,
          p.y + Math.sin(a) * p.r * 0.26,
          p.r * range(rng, 0.38, 0.58),
          pick(rng, pal.hi),
          range(rng, 0.55, 0.86),
          1,
          rng() * 6,
          1.1,
        );
      }
    }
  }
}

/** Low, pale distant cumulus sitting along the horizon. */
export function paintGhibliCloudBank(ctx: Ctx, variant: BackdropVariant = "mountain") {
  ctx.clearRect(0, 0, CLOUD_W, CLOUD_H);
  const pal =
    variant === "field"
      ? {
          body: ["#eef3f2", "#f5f7f4", "#fbfaf5"],
          shadow: ["#c4d6e2", "#d0dee7", "#d9e5eb"],
          hi: ["#ffffff", "#fcfdf8", "#f6f8f2"],
        }
      : variant === "sea"
        ? {
            body: ["#eef2ef", "#f6f6f0", "#fcf8ee"],
            shadow: ["#bfd2df", "#cddde7", "#d9e4e9"],
            hi: ["#ffffff", "#fffaf0", "#fdf7e8"],
          }
        : {
            body: ["#e6eef2", "#eef4f4", "#f4f7f4"],
            shadow: ["#b9cddd", "#c6d8e4", "#d2e0e9"],
            hi: ["#ffffff", "#f8fbfb", "#f3faf5"],
          };
  const defs: [number, number, number, number][] =
    variant === "field"
      ? [
          [150, 532, 1.2, 151],
          [560, 522, 1.0, 152],
          [1000, 534, 1.34, 153],
          [1450, 522, 1.12, 154],
          [1880, 534, 1.28, 155],
          [2240, 520, 1.04, 156],
          [2380, 538, 0.86, 157],
        ]
      : variant === "sea"
        ? [
            [150, 548, 1.14, 161],
            [580, 538, 0.96, 162],
            [1030, 550, 1.26, 163],
            [1470, 538, 1.06, 164],
            [1900, 550, 1.2, 165],
            [2270, 536, 1.0, 166],
            [40, 554, 0.82, 167],
          ]
        : [
            [170, 520, 1.05, 51],
            [540, 508, 0.78, 52],
            [980, 524, 1.2, 53],
            [1430, 512, 0.9, 54],
            [1850, 526, 1.12, 55],
            [2220, 510, 0.84, 56],
            [60, 532, 0.62, 57],
            [1230, 540, 0.52, 58],
          ];
  for (const [cx, cy, s, seed] of defs) paintCloudMound(ctx, cx, cy, s, seed, pal);
  // soft haze under the bank so it merges into the horizon
  const haze = ctx.createLinearGradient(0, 470, 0, 600);
  const hz = variant === "sea" ? "244,242,230" : variant === "field" ? "242,246,238" : "236,242,238";
  haze.addColorStop(0, `rgba(${hz},0)`);
  haze.addColorStop(0.7, `rgba(${hz},0.24)`);
  haze.addColorStop(1, `rgba(${hz},0.46)`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, 470, CLOUD_W, 150);
}

function paintCumulusTower(ctx: Ctx, cx: number, baseY: number, s: number, seed: number, wrapW = CLOUD_W) {
  const rng = mulberry(seed);
  const defs: [number, number, number][] = [
    [-216, -14, 48],
    [-176, -44, 58],
    [-134, -82, 68],
    [-88, -116, 74],
    [-42, -148, 78],
    [8, -176, 80],
    [58, -200, 68],
    [24, -228, 56],
    [104, -140, 70],
    [144, -96, 66],
    [182, -58, 60],
    [214, -22, 48],
    [-152, -104, 52],
    [104, -190, 48],
    [-12, -86, 74],
    [70, -74, 72],
    [-72, -48, 64],
    [132, -30, 56],
    [-6, -30, 68],
    // smaller cauliflower lobes breaking up the outline
    [-246, -4, 26],
    [-226, -58, 28],
    [240, -4, 28],
    [222, -54, 28],
    [-196, -108, 30],
    [204, -104, 30],
    [-146, -152, 32],
    [162, -160, 30],
    [-66, -206, 30],
    [92, -232, 30],
    [-18, -262, 26],
    [34, -256, 28],
    [70, -146, 34],
    [-104, -178, 30],
  ];
  const lobes = defs.map(([dx, dy, r]) => ({
    x: cx + dx * s + range(rng, -7, 7) * s,
    y: baseY + dy * s + range(rng, -5, 5) * s,
    r: r * s * range(rng, 0.92, 1.08),
  }));
  for (const shift of wrapOffsets(cx, 310 * s, wrapW)) {
    const dx = shift - cx;
    // cool shadow silhouette, pushed down-right
    for (const p of lobes) {
      dab(
        ctx,
        p.x + dx + p.r * 0.16,
        p.y + p.r * 0.2,
        p.r * 1.04,
        pick(rng, ["#98b0cd", "#a4bad5", "#b0c4dc"]),
        0.74,
        1,
        rng() * 6,
        1.15,
      );
    }
    // warm sunlit body
    for (const p of lobes) {
      dab(ctx, p.x + dx, p.y, p.r * 0.97, pick(rng, ["#f5f1e5", "#f9f5ea", "#fcf9f0"]), 0.97, 1, rng() * 6, range(rng, 1.02, 1.18));
      for (let k = 0; k < 2; k++) {
        const a = -Math.PI * range(rng, 0.55, 0.96);
        dab(
          ctx,
          p.x + dx + Math.cos(a) * p.r * 0.3,
          p.y + Math.sin(a) * p.r * 0.28,
          p.r * range(rng, 0.42, 0.62),
          pick(rng, ["#ffffff", "#fdfaf0", "#fffdf6"]),
          range(rng, 0.6, 0.9),
          1,
          rng() * 6,
          1.1,
        );
      }
    }
    // blue-lavender underside
    const sorted = [...lobes].sort((a, b) => b.y - a.y);
    for (const p of sorted) {
      if (p.y > baseY - 165 * s || rng() < 0.45) {
        dab(
          ctx,
          p.x + dx + p.r * 0.28,
          p.y + p.r * 0.34,
          p.r * 0.52,
          pick(rng, ["#b8c8dc", "#aac0d6", "#c4d2e3"]),
          range(rng, 0.3, 0.52),
          1,
          rng() * 6,
          1.2,
        );
      }
    }
    // warm bounce along the flat base
    for (let i = 0; i < 5; i++) {
      dab(
        ctx,
        cx + dx + range(rng, -180, 180) * s,
        baseY + range(rng, -16, 8) * s,
        range(rng, 30, 52) * s,
        pick(rng, ["#e8e5dc", "#f0ece1"]),
        range(rng, 0.3, 0.5),
        0,
        0,
        2.0,
      );
    }
    // crisp bright rim on the upper crowns
    for (const p of lobes) {
      if (p.y > baseY - 110 * s) continue;
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI * range(rng, 0.55, 1.05);
        dab(
          ctx,
          p.x + dx + Math.cos(a) * p.r * 0.82,
          p.y + Math.sin(a) * p.r * 0.78,
          range(rng, 9, 18) * s,
          pick(rng, ["#ffffff", "#fffef8", "#fdf8ea"]),
          range(rng, 0.7, 0.95),
          1,
          rng() * 6,
          1.3,
        );
      }
    }
  }
}

/** Towering summer cumulus: bright crowns, blue-grey bellies, flat warm bases. */
export function paintGhibliCumulus(ctx: Ctx, variant: BackdropVariant = "mountain") {
  ctx.clearRect(0, 0, CLOUD_W, CLOUD_H);
  const defs: [number, number, number, number][] =
    variant === "field"
      ? [
          [300, 506, 1.08, 141],
          [840, 492, 1.4, 142],
          [1460, 504, 1.0, 143],
          [2000, 494, 1.26, 144],
          [2330, 510, 0.82, 145],
        ]
      : variant === "sea"
        ? [
            [260, 522, 0.66, 241],
            [700, 514, 0.82, 242],
            [1180, 524, 0.7, 243],
            [1620, 512, 0.94, 244],
            [2060, 522, 0.68, 245],
            [2320, 514, 0.58, 246],
          ]
        : [
            [230, 512, 0.92, 41],
            [650, 500, 1.26, 42],
            [1130, 510, 0.84, 43],
            [1520, 494, 1.16, 44],
            [1970, 512, 0.98, 45],
            [2280, 502, 0.76, 46],
          ];
  for (const [cx, baseY, s, seed] of defs) paintCumulusTower(ctx, cx, baseY, s, seed);
}

/* ------------------------------------------------------------------ */
/*  Alpine peaks                                                       */
/* ------------------------------------------------------------------ */

type PeakSpec = { x: number; y: number; w: number; seed: number };

type SubPeak = { x: number; y: number; hw: number };

type Massif = { pts: [number, number][]; subs: SubPeak[]; rng: Rng };

const PEAK_BASE = 552;

/** Multi-summit jagged skyline: main summit + lower shoulders, sampled with crag noise. */
function makeMassif(spec: PeakSpec): Massif {
  const H = PEAK_BASE - spec.y;
  const subs: SubPeak[] = [
    { x: spec.x, y: spec.y, hw: spec.w },
    { x: spec.x - spec.w * 0.45, y: spec.y + H * 0.34, hw: spec.w * 0.48 },
    { x: spec.x + spec.w * 0.44, y: spec.y + H * 0.28, hw: spec.w * 0.45 },
    { x: spec.x - spec.w * 0.78, y: spec.y + H * 0.64, hw: spec.w * 0.34 },
    { x: spec.x + spec.w * 0.77, y: spec.y + H * 0.6, hw: spec.w * 0.34 },
  ];
  const rng = mulberry(spec.seed);
  const pts: [number, number][] = [];
  const n = 60;
  const x0 = spec.x - spec.w - 6;
  const x1 = spec.x + spec.w + 6;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    let hmax = 0;
    for (const s of subs) {
      const d = Math.abs(x - s.x);
      if (d < s.hw) {
        const hh = (PEAK_BASE - s.y) * Math.pow(1 - d / s.hw, 1.14);
        if (hh > hmax) hmax = hh;
      }
    }
    let y = PEAK_BASE - hmax;
    if (hmax > 4) {
      const k = hmax / H;
      // serrated crags: alternating notches plus sparse noise
      y += (i % 2 === 0 ? 1 : -1) * (0.012 + 0.022 * k) * H;
      y += (rng() - 0.5) * 0.03 * H * k;
      y = Math.max(spec.y - 4, Math.min(PEAK_BASE, y));
    }
    pts.push([x, y]);
  }
  return { pts, subs, rng: mulberry(spec.seed + 101) };
}

function tracePoly(ctx: Ctx, pts: [number, number][]) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function paintBackPeak(ctx: Ctx, spec: PeakSpec) {
  const m = makeMassif(spec);
  const rng = m.rng;
  ctx.save();
  tracePoly(ctx, m.pts);
  const g = ctx.createLinearGradient(0, spec.y, 0, PEAK_BASE);
  g.addColorStop(0, "#b8cbdc");
  g.addColorStop(0.45, "#a5bbd1");
  g.addColorStop(1, "#c4d6d9");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  // shaded right-hand faces of the shoulders
  for (const sp of m.subs.slice(1)) {
    const h = PEAK_BASE - sp.y;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    ctx.lineTo(sp.x + sp.hw * 0.3, sp.y + h * 0.3);
    ctx.lineTo(sp.x + sp.hw * 0.42, PEAK_BASE);
    ctx.lineTo(sp.x + sp.hw * 0.04, PEAK_BASE);
    ctx.lineTo(sp.x, sp.y + h * 0.4);
    ctx.closePath();
    ctx.fillStyle = "rgba(126,152,181,0.34)";
    ctx.fill();
  }
  // faint snow streaks on the upper faces
  for (const sp of m.subs) {
    const h = PEAK_BASE - sp.y;
    for (let i = 0; i < 5; i++) {
      const x = sp.x + range(rng, -0.3, 0.16) * sp.hw;
      const y = sp.y + range(rng, 0.03, 0.3) * h;
      const len = range(rng, 0.08, 0.22) * h;
      curve(
        ctx,
        [
          [x, y],
          [x + range(rng, -8, 8), y + len * 0.5],
          [x + range(rng, -14, 14), y + len],
        ],
        pick(rng, ["rgba(242,247,248,0.55)", "rgba(228,238,244,0.5)", "rgba(250,252,250,0.5)"]),
        range(rng, 1.6, 3.6),
        range(rng, 0.5, 0.85),
      );
    }
  }
  ctx.restore();
}

function snowPatch(ctx: Ctx, rng: Rng, x: number, y: number, w: number, h: number) {
  // jagged wedge hugging a rock face (no round blobs)
  const n = 7;
  const pts: [number, number][] = [];
  pts.push([x - w * 0.5, y]);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    pts.push([x - w * 0.5 + w * t + range(rng, -w * 0.12, w * 0.12), y + Math.sin(t * Math.PI) * h * 0.9 + range(rng, -h * 0.2, h * 0.2)]);
  }
  pts.push([x + w * 0.5, y]);
  for (let i = n - 1; i >= 0; i--) {
    const t = i / (n - 1);
    pts.push([x - w * 0.42 + w * 0.84 * t + range(rng, -w * 0.1, w * 0.1), y + h * 0.34 * Math.sin(t * Math.PI) + range(rng, -h * 0.16, h * 0.16)]);
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = pick(rng, ["rgba(250,251,246,0.92)", "rgba(240,246,247,0.88)", "rgba(255,253,244,0.9)"]);
  ctx.fill();
}

function paintMainPeak(ctx: Ctx, spec: PeakSpec) {
  const m = makeMassif(spec);
  const rng = m.rng;
  ctx.save();
  tracePoly(ctx, m.pts);
  const base = ctx.createLinearGradient(0, spec.y, 0, PEAK_BASE);
  base.addColorStop(0, "#e2dac5");
  base.addColorStop(0.34, "#c0b8a6");
  base.addColorStop(0.7, "#97a8b9");
  base.addColorStop(1, "#a9bdc5");
  ctx.fillStyle = base;
  ctx.fill();
  ctx.clip();

  // angular lit / shaded rock faces radiating from every sub-summit
  for (let k = 0; k < m.subs.length; k++) {
    const sp = m.subs[k];
    const h = PEAK_BASE - sp.y;
    const hw = sp.hw;
    // cool shadow face on the right
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    ctx.lineTo(sp.x + hw * 0.13, sp.y + h * 0.1);
    ctx.lineTo(sp.x + hw * 0.3, sp.y + h * 0.34);
    ctx.lineTo(sp.x + hw * 0.46, sp.y + h * 0.62);
    ctx.lineTo(sp.x + hw * 0.4, PEAK_BASE);
    ctx.lineTo(sp.x + hw * 0.05, PEAK_BASE);
    ctx.lineTo(sp.x + hw * 0.02, sp.y + h * 0.42);
    ctx.closePath();
    const sg = ctx.createLinearGradient(sp.x, sp.y, sp.x + hw * 0.45, PEAK_BASE);
    sg.addColorStop(0, "rgba(96,114,142,0.55)");
    sg.addColorStop(0.6, "rgba(84,102,132,0.48)");
    sg.addColorStop(1, "rgba(116,138,160,0.3)");
    ctx.fillStyle = sg;
    ctx.fill();
    // warm sunlit face on the left
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    ctx.lineTo(sp.x - hw * 0.15, sp.y + h * 0.14);
    ctx.lineTo(sp.x - hw * 0.33, sp.y + h * 0.42);
    ctx.lineTo(sp.x - hw * 0.46, sp.y + h * 0.7);
    ctx.lineTo(sp.x - hw * 0.34, PEAK_BASE);
    ctx.lineTo(sp.x - hw * 0.05, PEAK_BASE);
    ctx.lineTo(sp.x - hw * 0.01, sp.y + h * 0.38);
    ctx.closePath();
    const lg = ctx.createLinearGradient(sp.x, sp.y, sp.x - hw * 0.4, PEAK_BASE);
    lg.addColorStop(0, "rgba(255,248,228,0.48)");
    lg.addColorStop(0.55, "rgba(236,224,196,0.34)");
    lg.addColorStop(1, "rgba(205,196,172,0.12)");
    ctx.fillStyle = lg;
    ctx.fill();
  }

  // ridge ribs running down the faces
  for (let k = 0; k < m.subs.length; k++) {
    const sp = m.subs[k];
    const h = PEAK_BASE - sp.y;
    for (let s = 0; s < 3; s++) {
      const dir = s === 0 ? 0 : s === 1 ? -1 : 1;
      const spread = dir * sp.hw * range(rng, 0.18, 0.44);
      const pts: [number, number][] = [[sp.x, sp.y + h * 0.04]];
      for (let i = 1; i <= 4; i++) {
        const t = i / 4;
        pts.push([sp.x + spread * Math.pow(t, 1.25) + range(rng, -10, 10), sp.y + h * t * 0.94 + range(rng, -6, 6)]);
      }
      curve(
        ctx,
        pts,
        dir < 0 ? "rgba(255,250,232,0.4)" : "rgba(54,70,96,0.34)",
        range(rng, 1.8, 3.8),
        range(rng, 0.55, 0.85),
      );
    }
  }

  // rock striations following the fall line
  for (let i = 0; i < 70; i++) {
    const sp = pick(rng, m.subs);
    const h = PEAK_BASE - sp.y;
    const t = range(rng, 0.08, 0.9);
    const side = rng() < 0.52 ? -1 : 1;
    const x = sp.x + side * range(rng, 0.04, 0.42) * sp.hw * (0.4 + t);
    const y = sp.y + h * t;
    const len = range(rng, 18, 58);
    curve(
      ctx,
      [
        [x, y],
        [x + side * range(rng, 4, 16), y + len * 0.55],
        [x + side * range(rng, 6, 24), y + len],
      ],
      side < 0
        ? pick(rng, ["rgba(255,247,226,0.34)", "rgba(240,229,205,0.3)", "rgba(250,246,235,0.26)"])
        : pick(rng, ["rgba(58,74,102,0.32)", "rgba(74,90,118,0.28)", "rgba(46,62,88,0.28)"]),
      range(rng, 1.4, 3.4),
      range(rng, 0.5, 0.85),
    );
  }

  // snowfields hugging the upper faces + gullies
  for (let k = 0; k < m.subs.length; k++) {
    const sp = m.subs[k];
    const h = PEAK_BASE - sp.y;
    const count = k === 0 ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const off = range(rng, -0.26, 0.13) * sp.hw;
      const y = sp.y + range(rng, 0.02, 0.24) * h;
      snowPatch(ctx, rng, sp.x + off, y, range(rng, 0.16, 0.32) * sp.hw, range(rng, 0.05, 0.13) * h);
    }
    // snow spilling down shadowed gullies
    for (let i = 0; i < 3; i++) {
      const x = sp.x + range(rng, -0.05, 0.28) * sp.hw;
      const y = sp.y + range(rng, 0.08, 0.3) * h;
      const len = range(rng, 0.14, 0.34) * h;
      const drift = range(rng, 4, 30);
      curve(
        ctx,
        [
          [x, y],
          [x + drift * 0.5 + range(rng, -6, 6), y + len * 0.4],
          [x + drift + range(rng, -10, 10), y + len * 0.75],
          [x + drift * 1.3, y + len],
        ],
        pick(rng, ["rgba(247,250,246,0.72)", "rgba(226,236,242,0.62)", "rgba(255,253,246,0.68)"]),
        range(rng, 2.2, 5.4),
        range(rng, 0.55, 0.9),
      );
    }
  }

  // sunlit left skyline, cooler right skyline
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(m.pts[0][0], m.pts[0][1]);
  for (let i = 1; i < m.pts.length; i++) {
    ctx.lineTo(m.pts[i][0], m.pts[i][1]);
    if (m.pts[i][0] >= spec.x) break;
  }
  ctx.strokeStyle = "rgba(255,250,232,0.5)";
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  // subtle cool outline on the whole silhouette
  tracePoly(ctx, m.pts);
  ctx.strokeStyle = "rgba(60,78,104,0.26)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

/** Jagged snow-dusted alpine range, taller than the old horizon band. */
export function paintAlpinePeaks(ctx: Ctx) {
  ctx.clearRect(0, 0, PEAK_W, PEAK_H);
  const back: PeakSpec[] = [
    { x: 120, y: 178, w: 430, seed: 71 },
    { x: 760, y: 150, w: 480, seed: 72 },
    { x: 1450, y: 196, w: 460, seed: 73 },
    { x: 2150, y: 158, w: 500, seed: 74 },
    { x: 2850, y: 186, w: 480, seed: 75 },
    { x: 3520, y: 150, w: 440, seed: 76 },
    { x: 330, y: 210, w: 380, seed: 77 },
  ];
  for (const spec of back) paintBackPeak(ctx, spec);

  // hazy base mass fills the gaps between the peaks
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-20, PEAK_BASE);
  for (let x = -20; x <= PEAK_W + 20; x += 40) {
    ctx.lineTo(x, 448 + Math.sin(x * 0.004 + 0.5) * 14 + Math.sin(x * 0.011 + 1.7) * 8);
  }
  ctx.lineTo(PEAK_W + 20, PEAK_BASE);
  ctx.closePath();
  const mass = ctx.createLinearGradient(0, 430, 0, PEAK_BASE);
  mass.addColorStop(0, "rgba(124,152,172,0.86)");
  mass.addColorStop(0.6, "rgba(138,163,178,0.9)");
  mass.addColorStop(1, "rgba(168,188,186,0.92)");
  ctx.fillStyle = mass;
  ctx.fill();
  ctx.restore();

  const main: PeakSpec[] = [
    { x: 430, y: 72, w: 340, seed: 81 },
    { x: 1040, y: 26, w: 410, seed: 82 },
    { x: 1730, y: 96, w: 370, seed: 83 },
    { x: 2440, y: 44, w: 430, seed: 84 },
    { x: 3160, y: 88, w: 390, seed: 85 },
    { x: 3620, y: 120, w: 300, seed: 86 },
  ];
  for (const spec of main) paintMainPeak(ctx, spec);

  // let the bottoms dissolve into the mist / foothill layers
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  const fade = ctx.createLinearGradient(0, 468, 0, PEAK_BASE);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(0.65, "rgba(0,0,0,0.55)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 468, PEAK_W, PEAK_H - 468);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Sea of clouds wrapping the mountain bases                          */
/* ------------------------------------------------------------------ */

export function paintAlpineMist(ctx: Ctx) {
  ctx.clearRect(0, 0, MIST_W, MIST_H);
  const rng = mulberry(6631);
  const bandY = (x: number) => 218 + Math.sin(x * 0.005 + 0.4) * 24 + Math.sin(x * 0.013 + 1.3) * 14;

  // soft blue-grey belly under the cloud sea
  for (let i = 0; i < 150; i++) {
    const x = range(rng, -80, MIST_W + 80);
    const y = bandY(x) + range(rng, 34, 104);
    dab(
      ctx,
      x,
      y,
      range(rng, 54, 128),
      pick(rng, ["#b6cbde", "#c3d5e5", "#a9c0d8", "#cfdeea"]),
      range(rng, 0.2, 0.42),
      1,
      rng() * 6,
      range(rng, 1.5, 2.3),
    );
  }
  // billowing white cloud sea
  for (let i = 0; i < 320; i++) {
    const x = range(rng, -120, MIST_W + 120);
    const y = bandY(x) + range(rng, -34, 54);
    dab(
      ctx,
      x,
      y,
      range(rng, 34, 104),
      pick(rng, ["#f7f8f4", "#ffffff", "#eef3f1", "#fbfaf5"]),
      range(rng, 0.4, 0.78),
      1,
      rng() * 6,
      range(rng, 1.25, 1.95),
    );
  }
  // bright crests where the clouds catch the sun
  for (let i = 0; i < 130; i++) {
    const x = range(rng, -80, MIST_W + 80);
    const y = bandY(x) + range(rng, -52, -4);
    dab(
      ctx,
      x,
      y,
      range(rng, 18, 52),
      pick(rng, ["#ffffff", "#fffdf6", "#fbfaf0"]),
      range(rng, 0.45, 0.8),
      1,
      rng() * 6,
      range(rng, 1.2, 1.9),
    );
  }
  // thin wisps curling up into the peaks
  for (let i = 0; i < 44; i++) {
    const x = range(rng, 0, MIST_W);
    const y = bandY(x) + range(rng, -124, -34);
    dab(ctx, x, y, range(rng, 34, 78), pick(rng, ["#f4f6f2", "#ffffff", "#e9f0f1"]), range(rng, 0.12, 0.32), 0, rng() * 0.4, range(rng, 2.2, 3.6));
  }
  // feather the bottom edge
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  const fade = ctx.createLinearGradient(0, 320, 0, MIST_H);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,0.85)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 320, MIST_W, MIST_H - 320);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Green alpine foothills joining peaks to the fields                 */
/* ------------------------------------------------------------------ */

function ridgeFill(ctx: Ctx, W: number, yAt: (x: number) => number, bottom: number, fill: CanvasGradient | string) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, bottom);
  for (let x = -40; x <= W + 40; x += 24) ctx.lineTo(x, yAt(x));
  ctx.lineTo(W + 40, bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

export function paintAlpineFoothills(ctx: Ctx) {
  ctx.clearRect(0, 0, FOOTHILL_W, FOOTHILL_H);
  const rng = mulberry(4481);
  const bottom = FOOTHILL_H + 30;
  const backY = (x: number) => 152 + Math.sin(x * 0.0013 + 0.7) * 28 + Math.sin(x * 0.0031 + 2.1) * 16 + Math.sin(x * 0.007 + 0.2) * 7;
  const frontY = (x: number) => 236 + Math.sin(x * 0.0017 + 1.9) * 32 + Math.sin(x * 0.0041 + 0.3) * 18 + Math.sin(x * 0.009 + 1.1) * 6;

  // distant blue-green ridge
  const gb = ctx.createLinearGradient(0, 110, 0, FOOTHILL_H);
  gb.addColorStop(0, "rgba(134,171,152,0.94)");
  gb.addColorStop(0.5, "rgba(108,150,134,0.95)");
  gb.addColorStop(1, "rgba(79,124,106,0.96)");
  ridgeFill(ctx, FOOTHILL_W, backY, bottom, gb);
  for (let x = -20; x < FOOTHILL_W + 20; x += 22) {
    const y = backY(x);
    if (rng() < 0.55) {
      dab(ctx, x + range(rng, -12, 12), y + range(rng, 8, 44), range(rng, 12, 26), pick(rng, ["#5d917f", "#6a9c86", "#4f8272", "#7aaa8e"]), range(rng, 0.55, 0.85), 1, rng() * 6, 1.45);
    }
  }
  // mist seam between the two ridges
  for (let i = 0; i < 70; i++) {
    const x = range(rng, 0, FOOTHILL_W);
    dab(ctx, x, 190 + Math.sin(x * 0.004) * 16, range(rng, 40, 96), pick(rng, ["#e9f0e8", "#f3f5ec", "#dfeae4"]), range(rng, 0.16, 0.34), 0, 0, 2.4);
  }

  // nearer sunlit green ridge
  const gf = ctx.createLinearGradient(0, 190, 0, FOOTHILL_H);
  gf.addColorStop(0, "rgba(176,211,140,0.97)");
  gf.addColorStop(0.32, "rgba(132,180,122,0.97)");
  gf.addColorStop(0.68, "rgba(94,148,108,0.98)");
  gf.addColorStop(1, "rgba(62,116,88,0.98)");
  ridgeFill(ctx, FOOTHILL_W, frontY, bottom, gf);
  // sunlit crest strokes
  for (let x = -20; x < FOOTHILL_W + 20; x += 5) {
    const y = frontY(x);
    if (rng() < 0.7) {
      dab(ctx, x, y + range(rng, 2, 9), range(rng, 8, 18), pick(rng, ["#d7e8a6", "#cbe193", "#e4efb8"]), range(rng, 0.45, 0.8), 1, 0, 1.7);
    }
  }
  // dappled tree clumps and cool hollows on the slope
  for (let i = 0; i < 240; i++) {
    const x = range(rng, -20, FOOTHILL_W + 20);
    const top = frontY(x);
    const y = top + range(rng, 14, 150);
    const dark = rng() < 0.58;
    dab(
      ctx,
      x,
      y,
      range(rng, 12, 34),
      dark ? pick(rng, ["#3f7a57", "#49845f", "#356e50"]) : pick(rng, ["#8fc27f", "#a4d08c", "#78b274"]),
      range(rng, 0.24, 0.52),
      1,
      rng() * 6,
      range(rng, 1.2, 1.9),
    );
  }
  // scattered alpine boulders
  for (let i = 0; i < 46; i++) {
    const x = range(rng, 0, FOOTHILL_W);
    const y = frontY(x) + range(rng, 8, 70);
    dab(ctx, x, y, range(rng, 4, 10), pick(rng, ["#c9c5b5", "#b3b0a2", "#dedacb"]), range(rng, 0.55, 0.85), 1, rng() * 3, 1.25);
    dab(ctx, x + 3, y + 3, range(rng, 3, 7), "#6f7f86", range(rng, 0.3, 0.5), 1, 0, 1.1);
  }
  // tiny wildflower flecks near the crest
  for (let i = 0; i < 90; i++) {
    const x = range(rng, 0, FOOTHILL_W);
    const y = frontY(x) + range(rng, 6, 50);
    dab(ctx, x, y, range(rng, 1.4, 2.6), pick(rng, ["#fffaf0", "#f9e9a0", "#f6c9b0", "#fff2b8"]), range(rng, 0.55, 0.85), 2, rng() * 3, 1.3);
  }
  // darker root line before the land layer covers it
  const root = ctx.createLinearGradient(0, 290, 0, FOOTHILL_H);
  root.addColorStop(0, "rgba(40,84,66,0)");
  root.addColorStop(1, "rgba(34,74,58,0.55)");
  ctx.fillStyle = root;
  ctx.fillRect(0, 290, FOOTHILL_W, FOOTHILL_H - 290);
}


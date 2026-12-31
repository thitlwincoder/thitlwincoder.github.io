import { blade, curve, dab, mulberry, pick, range, smooth, type Ctx, type Rng } from "./engine";

/* ------------------------------------------------------------------ */
/*  Shared foreground meadow: one dialect for zone 0 and the world     */
/* ------------------------------------------------------------------ */

/** Crest of the foreground meadow (logical y). */
export const fgCrestY = (x: number) => 764 + Math.sin(x * 0.0016 + 0.4) * 15 + Math.sin(x * 0.0007 + 2.1) * 12;

const BOTTOM = 950;

const LIGHTS = ["#dcea92", "#cfe181", "#bdd773", "#a9cd6d", "#e6f2a8"];
const MIDS = ["#8fbd6c", "#7cae68", "#6aa265", "#5b9866"];
const SHADOWS = ["#3f8274", "#34766f", "#2c6f6e", "#28656b", "#215a64"];
const FAR_GREENS = ["#6aa865", "#82b76b", "#99c675", "#b0d27f", "#c8dd8c", "#dbe993"];
const NEAR_GREENS = ["#26646a", "#2c6f6e", "#34786f", "#3d7f6e", "#4c8d70", "#5d9c70"];

type Species = "daisy" | "buttercup" | "poppy" | "cosmos" | "forget" | "clover";
type Task = { y: number; draw: () => void };

const depthOf = (y: number) => smooth(760, 900, y);

function smoothRidge(ctx: Ctx, width: number, yAt: (x: number) => number, bottom: number) {
  ctx.beginPath();
  ctx.moveTo(-140, yAt(-140));
  for (let x = -140; x <= width + 140; x += 80) ctx.lineTo(x, yAt(x));
  ctx.lineTo(width + 140, bottom);
  ctx.lineTo(-140, bottom);
  ctx.closePath();
}

function fgTuft(ctx: Ctx, rng: Rng, x: number, y: number, len: number, blades: number, palette: string[], rim = true) {
  const leanBase = range(rng, 5, 16);
  for (let pass = 0; pass < 2; pass++) {
    const count = pass === 0 ? Math.round(blades * 0.55) : blades;
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const spread = (t - 0.5) * 2;
      const lenMul = (pass === 0 ? range(rng, 0.55, 0.82) : range(rng, 0.78, 1.14)) * (1 - Math.abs(spread) * 0.2);
      const lean = leanBase + spread * len * range(rng, 0.45, 0.72);
      const color = pass === 0 ? pick(rng, palette.slice(0, Math.max(2, palette.length - 2))) : pick(rng, palette);
      blade(
        ctx,
        x + range(rng, -5, 5) + spread * 4,
        y + range(rng, -3, 4),
        len * lenMul,
        lean,
        color,
        range(rng, 1.4, pass === 0 ? 2.3 : 2.8),
        pass === 0 ? range(rng, 0.6, 0.8) : range(rng, 0.78, 0.97),
      );
    }
  }
  if (rim && rng() < 0.55) {
    blade(ctx, x + range(rng, -4, 4), y, len * range(rng, 0.85, 1.06), leanBase + range(rng, 1, 11), "#d6e796", range(rng, 1.2, 1.8), 0.78);
  }
}

function blossom(ctx: Ctx, rng: Rng, x: number, y: number, size: number, species: Species, color: string) {
  const rot = rng() * Math.PI * 2;
  if (species === "daisy") {
    for (let i = 0; i < 10; i++) {
      const a = rot + (i / 10) * Math.PI * 2;
      dab(ctx, x + Math.cos(a) * size * 0.56, y + Math.sin(a) * size * 0.42, size * 0.42, pick(rng, ["#fffdf4", "#fffaf0", "#f8f4e8"]), 0.95, 2, a, 1.9);
    }
    dab(ctx, x, y, size * 0.36, "#f2c24e", 0.97, 0);
    dab(ctx, x - size * 0.09, y - size * 0.09, size * 0.17, "#fbe28e", 0.85, 0);
  } else if (species === "buttercup") {
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * Math.PI * 2;
      dab(ctx, x + Math.cos(a) * size * 0.42, y + Math.sin(a) * size * 0.34, size * 0.44, color, 0.95, 2, a, 1.35);
    }
    dab(ctx, x, y, size * 0.26, "#e8a23c", 0.95, 0);
    dab(ctx, x - size * 0.07, y - size * 0.07, size * 0.12, "#ffe9a6", 0.85, 0);
  } else if (species === "poppy") {
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * Math.PI * 2;
      dab(ctx, x + Math.cos(a) * size * 0.4, y + Math.sin(a) * size * 0.34, size * 0.55, color, 0.95, 2, a, 1.45);
    }
    dab(ctx, x, y, size * 0.3, "#3d2a22", 0.95, 0);
    dab(ctx, x - size * 0.06, y - size * 0.06, size * 0.11, "#8a644c", 0.75, 0);
  } else if (species === "cosmos") {
    for (let i = 0; i < 8; i++) {
      const a = rot + (i / 8) * Math.PI * 2;
      dab(ctx, x + Math.cos(a) * size * 0.46, y + Math.sin(a) * size * 0.38, size * 0.48, color, 0.94, 2, a, 1.55);
    }
    dab(ctx, x, y, size * 0.28, "#f2c24e", 0.96, 0);
    dab(ctx, x - size * 0.06, y - size * 0.06, size * 0.13, "#fbe28e", 0.85, 0);
  } else if (species === "forget") {
    for (let i = 0; i < 5; i++) {
      const a = rot + (i / 5) * Math.PI * 2;
      dab(ctx, x + Math.cos(a) * size * 0.38, y + Math.sin(a) * size * 0.32, size * 0.42, color, 0.94, 2, a, 1.3);
    }
    dab(ctx, x, y, size * 0.2, "#fff4c6", 0.92, 0);
  } else {
    // clover head
    dab(ctx, x, y, size * 0.62, color, 0.93, 1, rot, 1.15);
    dab(ctx, x - size * 0.18, y - size * 0.16, size * 0.34, "#fffdf4", 0.75, 1, rng() * 4, 1.1);
  }
}

function fgFlower(ctx: Ctx, rng: Rng, x: number, y: number, size: number, species: Species, color: string) {
  const stemLen = size * range(rng, 2.2, 3.4);
  const lean = range(rng, -size * 0.85, size * 0.85);
  blade(ctx, x, y, stemLen, lean, pick(rng, ["#4c8b5f", "#5d9b68", "#3f7c58"]), Math.max(1.05, size * 0.32), 0.9);
  for (let i = 0; i < 2; i++) {
    const t = range(rng, 0.15, 0.58);
    blade(
      ctx,
      x + lean * t,
      y - stemLen * t,
      range(rng, 2.2, 4.2) * size * 0.58,
      range(rng, -1, 1) * size * 1.3,
      pick(rng, ["#5d9b68", "#6faa74", "#4c8b5f", "#7db27a"]),
      Math.max(1.15, size * 0.3),
      0.85,
    );
  }
  // a small unopened bud sometimes shares the stem
  if (rng() < 0.28) {
    dab(ctx, x + lean * 0.55 + size * 0.45, y - stemLen * 0.62, size * 0.26, pick(rng, ["#6faa74", "#8fbd6c"]), 0.9, 2, 0.9, 1.6);
  }
  blossom(ctx, rng, x + lean, y - stemLen, size, species, color);
}

const FLOWER_COLORS: Record<Species, string[]> = {
  daisy: ["#fffdf6", "#fffaf0", "#f8f4e8"],
  buttercup: ["#f8e07a", "#fbe89a", "#f5d45f"],
  poppy: ["#e8654f", "#f07a5f", "#d95745"],
  cosmos: ["#f4a7bd", "#f7c3d1", "#f28fae"],
  forget: ["#9fc3f2", "#b6d3f7", "#86b0ea"],
  clover: ["#f5c9d6", "#fffaf0", "#f0b8c8"],
};

function flowerDrift(ctx: Ctx, rng: Rng, cx: number, cy: number, species: Species, count: number, spread: number, size: number) {
  for (let i = 0; i < count; i++) {
    const fx = cx + range(rng, -spread, spread);
    const fy = Math.min(906, cy + range(rng, -9, 10));
    const depth = depthOf(fy);
    const sz = size * (0.78 + depth * 0.62) * range(rng, 0.82, 1.16);
    const col = pick(rng, FLOWER_COLORS[species]);
    fgFlower(ctx, rng, fx, fy, sz, species, col);
  }
}

/** Tall lupine flower spike with stacked small blooms. */
function lupine(ctx: Ctx, rng: Rng, x: number, y: number, h: number, depth: number) {
  const lean = range(rng, -0.22, 0.22) * h;
  const col = pick(rng, depth < 0.45 ? ["#b59be6", "#c7a8ec", "#e3a7cf", "#9aa8e8"] : ["#7d69c4", "#927bd6", "#b48ad0", "#6f7fc9"]);
  blade(ctx, x, y, h, lean, pick(rng, ["#4c8b5f", "#5d9b68", "#3f7c58"]), Math.max(1.4, h * 0.045), 0.92);
  // basal leaves
  for (let i = 0; i < 3; i++) {
    blade(ctx, x + range(rng, -4, 4), y, range(rng, 11, 18) * (0.7 + depth * 0.5), range(rng, -1, 1) * 12, pick(rng, ["#5d9b68", "#6faa74", "#4c8b5f"]), 1.8, 0.85);
  }
  const tiers = 11;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const px = x + lean * (0.35 + t * 0.65) + Math.sin(t * 7 + i) * 1.6;
    const py = y - h * (0.42 + t * 0.58);
    const taper = 1 - t * 0.62;
    const r = (2.3 + depth * 1.4) * taper;
    dab(ctx, px - r * 0.85, py + range(rng, -1, 1), r, col, 0.9, 2, -0.7, 1.3);
    dab(ctx, px + r * 0.85, py + range(rng, -1, 1), r, col, 0.9, 2, 0.7, 1.3);
    if (rng() < 0.5) dab(ctx, px - r * 0.35, py - r * 0.3, r * 0.55, pick(rng, ["#fff0fb", "#f4e6ff", "#ffe9f2"]), 0.78, 1, rng() * 4, 1.1);
  }
  dab(ctx, x + lean, y - h, 2.2 * (0.8 + depth * 0.4), col, 0.9, 2, 1.5, 1.7);
}

function cloverPatch(ctx: Ctx, rng: Rng, cx: number, cy: number, spread: number, count: number) {
  for (let i = 0; i < count; i++) {
    const x = cx + range(rng, -spread, spread);
    const y = cy + range(rng, -spread * 0.32, spread * 0.32);
    const depth = depthOf(y);
    const r = range(rng, 2.3, 4.3) * (0.75 + depth * 0.55);
    for (let k = 0; k < 3; k++) {
      const a = rng() * Math.PI * 2;
      dab(
        ctx,
        x + Math.cos(a) * r * 0.55,
        y + Math.sin(a) * r * 0.4 - r * 0.3,
        r * 0.62,
        pick(rng, depth < 0.45 ? ["#8fbd6c", "#7cae68", "#a6cd78", "#6aa265"] : ["#2f716f", "#3b8074", "#4c8d70", "#2b6968"]),
        range(rng, 0.55, 0.82),
        2,
        rng() * 3,
        1.4,
      );
    }
    if (rng() < 0.24) {
      const c = pick(rng, ["#f5c9d6", "#fffaf0", "#f0b8c8", "#f8e3ea"]);
      dab(ctx, x, y - r * 0.9, r * 0.8, c, 0.88, 1, rng() * 4, 1.1);
      dab(ctx, x - r * 0.16, y - r * 1.05, r * 0.4, "#fffdf4", 0.7, 1, 0, 1.05);
    }
  }
}

function pampas(ctx: Ctx, rng: Rng, x: number, y: number, h: number, depth: number) {
  const stalks = Math.round(range(rng, 5, 8));
  for (let i = 0; i < stalks; i++) {
    const lean = range(rng, -h * 0.28, h * 0.36);
    const len = h * range(rng, 0.72, 1.08);
    const sx = x + range(rng, -8, 8);
    const col = pick(rng, ["#5e9c68", "#4c8b5f", "#74ae70", "#3f7c58"]);
    blade(ctx, sx, y, len, lean, col, range(rng, 1.4, 2.2), 0.92);
    const tx = sx + lean;
    const ty = y - len;
    for (let k = 0; k < 6; k++) {
      const t = k / 5;
      const px = tx - lean * 0.15 * t + range(rng, -3, 3);
      const py = ty + t * len * 0.26 + range(rng, -2, 2);
      dab(
        ctx,
        px,
        py,
        range(rng, 4, 7),
        pick(rng, depth < 0.5 ? ["#f3ead4", "#fbf3df", "#ecdfc2", "#fff8e6"] : ["#e6d9bc", "#efe4cc", "#dccdab"]),
        range(rng, 0.52, 0.78),
        2,
        Math.atan2(len, lean + 0.001) + range(rng, -0.5, 0.5),
        range(rng, 2.2, 3.4),
      );
    }
  }
  for (let i = 0; i < 4; i++) {
    blade(ctx, x + range(rng, -5, 5), y + range(rng, -2, 4), range(rng, 12, 22), range(rng, -4, 6), pick(rng, ["#34766f", "#3f8274", "#2c6f6e"]), range(rng, 1.6, 2.4), 0.72);
  }
}

function fern(ctx: Ctx, rng: Rng, x: number, y: number, len: number, depth: number) {
  const fronds = Math.round(range(rng, 4, 7));
  for (let f = 0; f < fronds; f++) {
    const ang = range(rng, -1.15, 1.15);
    const flen = len * range(rng, 0.65, 1.05);
    const pts: [number, number][] = [[x, y]];
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      pts.push([x + Math.sin(ang) * flen * t * 0.9, y - Math.cos(ang) * flen * t + t * t * flen * 0.16]);
    }
    curve(ctx, pts, depth < 0.5 ? "#4f9169" : "#34786f", 1.5, 0.85);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i];
      const t = i / (pts.length - 1);
      const lr = (5.5 - t * 3.6) * (0.85 + depth * 0.4);
      const col = pick(rng, depth < 0.5 ? ["#7fb06c", "#8fbd6c", "#a6cd78", "#6aa265"] : ["#4c8d70", "#5d9c70", "#3b8074", "#2f716f"]);
      const lx = Math.cos(ang) * lr * 1.2;
      const ly = Math.sin(ang) * lr * 0.9;
      dab(ctx, px - lx, py - Math.abs(ly) * 0.4 + 1.2, lr, col, 0.88, 2, ang - 1.0, 1.5);
      dab(ctx, px + lx, py + Math.abs(ly) * 0.4 + 1.2, lr, col, 0.88, 2, ang + 1.0, 1.5);
    }
  }
}

function bush(ctx: Ctx, rng: Rng, x: number, y: number, r: number, depth: number) {
  const dark = depth < 0.5 ? ["#34766f", "#3b8074", "#2f716f", "#28656b"] : ["#1f5a60", "#265f66", "#2b6968", "#235a62"];
  const light = depth < 0.5 ? ["#8fbd6c", "#a6cd78", "#7cae68", "#c2dd7f"] : ["#5d9c70", "#74ae70", "#4c8d70", "#86bb78"];
  dab(ctx, x + r * 0.15, y + r * 0.12, r * 0.9, "#1c5058", 0.34, 1, 0, 1.75);
  for (let i = 0; i < 14; i++) {
    const t = (i / 13) * 2 - 1;
    dab(ctx, x + t * r * 1.35 + range(rng, -4, 4), y - r * 0.32 * (1 - t * t) + range(rng, 0, r * 0.24), r * range(rng, 0.32, 0.52), pick(rng, dark), 0.88, 1, rng() * 6, 1.25);
  }
  for (let i = 0; i < 11; i++) {
    const t = (i / 10) * 2 - 1;
    dab(ctx, x + t * r * 1.05 - r * 0.28 + range(rng, -4, 4), y - r * 0.52 * (1 - t * t * 0.8) + range(rng, -r * 0.12, r * 0.12), r * range(rng, 0.24, 0.4), pick(rng, light), range(rng, 0.5, 0.78), 2, rng() * 6, 1.4);
  }
  // a few berries or tiny blossoms tucked in the crown
  for (let i = 0; i < 5; i++) {
    dab(ctx, x + range(rng, -r, r), y - r * range(rng, 0.3, 0.85), range(rng, 1.5, 2.5), pick(rng, ["#fffaf0", "#f5c9d6", "#f8e08a"]), 0.85, 0, 0, 1.1);
  }
}

function rockCluster(ctx: Ctx, rng: Rng, x: number, y: number, r: number) {
  const rock = (rx: number, ry: number, rr: number) => {
    ctx.fillStyle = "rgba(18, 40, 30, 0.4)";
    ctx.beginPath();
    ctx.ellipse(rx + rr * 0.25, ry + rr * 0.35, rr * 1.25, rr * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createLinearGradient(rx - rr, ry - rr, rx + rr, ry + rr);
    g.addColorStop(0, "#b7b19f");
    g.addColorStop(0.55, "#8a8778");
    g.addColorStop(1, "#56584f");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(rx - rr, ry + rr * 0.32);
    ctx.bezierCurveTo(rx - rr * 1.05, ry - rr * 0.2, rx - rr * 0.45, ry - rr * 0.8, rx + rr * 0.08, ry - rr * 0.78);
    ctx.bezierCurveTo(rx + rr * 0.65, ry - rr * 0.76, rx + rr * 1.05, ry - rr * 0.22, rx + rr, ry + rr * 0.34);
    ctx.closePath();
    ctx.fill();
    curve(ctx, [[rx - rr * 0.72, ry - rr * 0.34], [rx - rr * 0.15, ry - rr * 0.68], [rx + rr * 0.36, ry - rr * 0.62]], "#e7dfc7", 1.8, 0.55);
    curve(ctx, [[rx + rr * 0.1, ry - rr * 0.2], [rx + rr * 0.34, ry + rr * 0.05]], "#4c4d45", 1.2, 0.45);
  };
  rock(x, y, r);
  rock(x + r * 1.35, y + r * 0.42, r * range(rng, 0.42, 0.66));
  rock(x - r * 1.15, y + r * 0.52, r * range(rng, 0.32, 0.52));
  for (let i = 0; i < 9; i++) {
    dab(ctx, x + range(rng, -r * 1.7, r * 1.8), y + range(rng, r * 0.3, r * 0.95), range(rng, 1.6, 3.2), pick(rng, ["#c2bca8", "#9e9a89", "#d8d2be", "#7f8074"]), range(rng, 0.65, 0.9), 1, rng() * 6, 1.2);
  }
  for (let i = 0; i < 9; i++) {
    dab(ctx, x + range(rng, -r * 1.4, r * 1.4), y + range(rng, -r * 0.55, r * 0.35), range(rng, 2.8, 5.4), pick(rng, ["#4f8a70", "#6aa27c", "#3f7a6a", "#5d9b68"]), range(rng, 0.5, 0.8), 2, rng() * 3, 1.4);
  }
}

function butterfly(ctx: Ctx, rng: Rng, x: number, y: number, size: number, color: string) {
  const tilt = range(rng, -0.5, 0.5);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  dab(ctx, -size * 0.62, -size * 0.15, size * 0.72, color, 0.92, 2, -0.5, 1.25);
  dab(ctx, size * 0.62, -size * 0.15, size * 0.72, color, 0.92, 2, 0.5, 1.25);
  dab(ctx, -size * 0.46, size * 0.42, size * 0.46, pick(rng, ["#fffaf0", "#f8e9c8"]), 0.85, 2, -0.3, 1.15);
  dab(ctx, size * 0.46, size * 0.42, size * 0.46, pick(rng, ["#fffaf0", "#f8e9c8"]), 0.85, 2, 0.3, 1.15);
  dab(ctx, 0, 0.1, size * 0.18, "#4a3b2c", 0.95, 0, 0, 2.4);
  ctx.restore();
}

function ladybug(ctx: Ctx, rng: Rng, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(range(rng, -0.4, 0.4));
  dab(ctx, 0, 0, 2.3 * s, "#d95849", 0.95, 1, 0, 1.15);
  dab(ctx, -1.3 * s, -0.5 * s, 0.5 * s, "#2c2622", 0.9, 0);
  dab(ctx, 1.2 * s, 0.7 * s, 0.5 * s, "#2c2622", 0.9, 0);
  dab(ctx, -0.4 * s, 1.2 * s, 0.45 * s, "#2c2622", 0.9, 0);
  dab(ctx, 0, -2 * s, 1.2 * s, "#2c2622", 0.95, 0);
  ctx.restore();
}

function log(ctx: Ctx, rng: Rng, x: number, y: number, len: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(range(rng, -0.08, 0.08));
  curve(ctx, [[-len / 2, 0], [0, 4], [len / 2, 0]], "#5e4835", 12, 0.95);
  curve(ctx, [[-len / 2, -3], [0, 1], [len / 2, -3]], "#8a6e4e", 4.4, 0.85);
  curve(ctx, [[-len / 2, 0.2], [0, 4.4], [len / 2, 0.2]], "#3d2f24", 3, 0.6);
  for (const ex of [-len / 2, len / 2]) {
    ctx.fillStyle = "#a98862";
    ctx.beginPath();
    ctx.ellipse(ex, 0, 3.6, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(93,66,44,0.65)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(ex, 0, 1.8, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    dab(ctx, range(rng, -len * 0.4, len * 0.4), range(rng, -8, -3), range(rng, 4, 8), pick(rng, ["#4f8a70", "#6aa27c", "#3f7a6a"]), range(rng, 0.55, 0.85), 2, rng() * 3, 1.6);
  }
  for (let i = 0; i < 3; i++) {
    const mx = range(rng, -len * 0.28, len * 0.28);
    dab(ctx, mx, -10, 2.4, "#f1e7d2", 0.92, 0, 0, 1.1);
    dab(ctx, mx, -12.4, 3.4, pick(rng, ["#d97b62", "#e4a35c", "#c96755"]), 0.88, 1, 0, 1.2);
  }
  ctx.restore();
}

function snail(ctx: Ctx, rng: Rng, x: number, y: number, s: number) {
  dab(ctx, x - 2 * s, y + 1 * s, 2.8 * s, "#b8aa8a", 0.9, 2, 0.2, 1.8);
  dab(ctx, x + 2.2 * s, y + 0.4 * s, 2.3 * s, "#c9a06a", 0.95, 1, rng() * 3, 1.05);
  ctx.strokeStyle = "rgba(110,78,44,0.7)";
  ctx.lineWidth = 0.7 * s;
  ctx.beginPath();
  ctx.arc(x + 2.2 * s, y + 0.4 * s, 1.2 * s, 0, Math.PI * 1.6);
  ctx.stroke();
  curve(ctx, [[x - 3.2 * s, y], [x - 5 * s, y - 2.4 * s]], "#8c7a5e", 0.9 * s, 0.9);
  curve(ctx, [[x - 2.2 * s, y - 0.4 * s], [x - 3.6 * s, y - 3 * s]], "#8c7a5e", 0.9 * s, 0.9);
}

/** Shallow pebble brook with glints, stones and reeds (natural, no structures). */
function brook(ctx: Ctx, rng: Rng, cx: number, cy: number, len: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(range(rng, -0.06, 0.06));
  const pts: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push([-len / 2 + len * t, Math.sin(t * 4.2 + 0.6) * 7 - t * 12]);
  }
  curve(ctx, pts, "rgba(38,84,86,0.55)", 32, 0.55);
  curve(ctx, pts, "rgba(88,140,150,0.75)", 22, 0.7);
  curve(ctx, pts, "#9fd0d8", 15, 0.86);
  curve(ctx, pts.map(([x, y]) => [x, y - 2] as [number, number]), "rgba(240,252,250,0.82)", 2.2, 0.85);
  for (let i = 0; i < 18; i++) {
    const p = pts[Math.floor(rng() * pts.length) % pts.length];
    dab(ctx, p[0] + range(rng, -18, 18), p[1] + range(rng, -4, 5), range(rng, 1.8, 4), pick(rng, ["#ffffff", "#e9f8f6", "#c4e8e8"]), range(rng, 0.5, 0.88), 0, range(rng, -0.2, 0.2), range(rng, 2.0, 4.0));
  }
  for (let i = 0; i < 16; i++) {
    const p = pts[Math.floor(rng() * pts.length) % pts.length];
    const side = rng() < 0.5 ? -1 : 1;
    dab(ctx, p[0] + range(rng, -16, 16), p[1] + side * range(rng, 9, 15), range(rng, 3, 6.5), pick(rng, ["#a9a393", "#c8c2b1", "#8d8c7f", "#d9d4c2"]), range(rng, 0.75, 0.95), 1, rng() * 4, 1.3);
  }
  for (let i = 0; i < 12; i++) {
    const p = pts[Math.floor(rng() * pts.length) % pts.length];
    const side = rng() < 0.5 ? -1 : 1;
    blade(ctx, p[0] + range(rng, -12, 12), p[1] + side * range(rng, 8, 14), range(rng, 12, 26), range(rng, -5, 5), pick(rng, ["#4c8b5f", "#5d9b68", "#6faa74", "#3f7c58"]), range(rng, 1.4, 2.1), 0.85);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/*  Base fill + crest rim + wind waves                                 */
/* ------------------------------------------------------------------ */

export function paintForegroundBase(ctx: Ctx, width: number) {
  ctx.clearRect(0, 0, width, 900);
  const rng = mulberry(6401);
  const g = ctx.createLinearGradient(0, 730, 0, 930);
  g.addColorStop(0, "#9eca73");
  g.addColorStop(0.26, "#82b56a");
  g.addColorStop(0.52, "#5f9d64");
  g.addColorStop(0.76, "#3c7c70");
  g.addColorStop(1, "#22596a");
  smoothRidge(ctx, width, fgCrestY, BOTTOM);
  ctx.fillStyle = g;
  ctx.fill();

  // broad sunlit / shaded swales across the slope
  for (let i = 0; i < Math.ceil(width / 50); i++) {
    const x = range(rng, -40, width + 40);
    const top = fgCrestY(x);
    const y = top + range(rng, 20, 150);
    const light = rng() < 0.5;
    dab(
      ctx,
      x,
      y,
      range(rng, 30, 74) * (0.7 + depthOf(y) * 0.55),
      light ? pick(rng, ["#b6d67a", "#a6cd74", "#c6de88"]) : pick(rng, ["#3f8274", "#34766f", "#2c6f6e"]),
      range(rng, 0.12, 0.24),
      1,
      range(rng, -0.16, 0.16),
      range(rng, 2.4, 3.8),
    );
  }

  // crest sunlit rim strokes across the whole layer
  for (let x = -60; x < width + 40; x += 3.6) {
    const top = fgCrestY(x);
    blade(ctx, x, top + range(rng, 2, 13), range(rng, 5, 11), range(rng, 0.4, 4.2), pick(rng, ["#e3f0a4", "#d3e78d", "#c2dd7f", "#eaf3b4", "#b6d678"]), range(rng, 1.2, 2.0), range(rng, 0.55, 0.88));
    if (rng() < 0.42) {
      blade(ctx, x, top + range(rng, 12, 30), range(rng, 7, 14), range(rng, 1, 5), pick(rng, ["#6aa865", "#4f9169", "#7fb26c", "#5b9966"]), range(rng, 1.3, 2.2), range(rng, 0.42, 0.72));
    }
  }

  // sweeping wind-combed grass waves (continuous across chunks)
  for (let band = 0; band < 7; band++) {
    const baseY = 782 + band * 22;
    const lightBand = band % 2 === 0;
    const pal = lightBand ? ["#c9e085", "#dceb98", "#b3d67c", "#e6f1ad"] : ["#2f716f", "#3b8074", "#27666b", "#4a8d74"];
    const count = Math.ceil(width / 8.5);
    for (let i = 0; i < count; i++) {
      const x = range(rng, -30, width + 30);
      const wave = Math.sin(x * 0.0085 + band * 1.6) * 12 + Math.sin(x * 0.021 - band * 0.9) * 5;
      const top = fgCrestY(x);
      const y = Math.max(top + 4, baseY + wave + range(rng, -7, 7));
      const depth = (y - top) / Math.max(1, 930 - top);
      const len = range(rng, 16, 34) * (0.72 + depth * 0.5);
      const col = lightBand
        ? pick(rng, depth < 0.55 ? pal : ["#8fbd6c", "#7cae68", "#6aa265", "#b3d67c"])
        : pick(rng, depth < 0.5 ? ["#4f9169", "#5b9966", "#3f8274", ...pal] : pal);
      blade(ctx, x, y, len, range(rng, 2.6, 11), col, range(rng, 1.1, 2.2), range(rng, 0.2, 0.44));
    }
  }
  // deep cool wash strokes toward the bottom edge
  for (let i = 0; i < Math.ceil(width / 6); i++) {
    const x = range(rng, -20, width + 20);
    const top = fgCrestY(x);
    const y = Math.min(932, top + range(rng, 80, 160));
    blade(ctx, x, y, range(rng, 18, 36), range(rng, 3, 10), pick(rng, ["#194e5a", "#1e5861", "#236169", "#164851"]), range(rng, 1.6, 3), range(rng, 0.14, 0.3));
  }
}

/* ------------------------------------------------------------------ */
/*  One foreground chunk: meadow features inside [x0, x1]              */
/* ------------------------------------------------------------------ */

export function paintForegroundChunk(ctx: Ctx, x0: number, x1: number, seed: number, index = 0) {
  const rng = mulberry(seed);
  const tasks: Task[] = [];
  const add = (y: number, draw: () => void) => tasks.push({ y, draw });
  const px = (margin = 70) => range(rng, x0 + margin, x1 - margin);
  const at = (x: number, offMin: number, offMax: number) => Math.min(912, fgCrestY(x) + range(rng, offMin, offMax));

  // fine combed grass strokes
  const combedCount = Math.round(520 * ((x1 - x0) / 1062.5));
  for (let i = 0; i < combedCount; i++) {
    const x = range(rng, x0, x1);
    const top = fgCrestY(x);
    const y = top + 2 + rng() * (930 - top);
    const depth = (y - top) / (930 - top);
    const swath = Math.sin(x * 0.011 + y * 0.02) * 0.55 + Math.sin(x * 0.024 - y * 0.014 + 1.3) * 0.45;
    let color: string;
    if (depth < 0.42) color = swath > -0.15 ? pick(rng, LIGHTS) : pick(rng, MIDS);
    else if (depth < 0.7) color = swath > 0.1 ? pick(rng, MIDS) : swath < -0.3 ? pick(rng, SHADOWS) : pick(rng, ["#7cae68", "#6aa265", "#5b9866", "#4c8f79"]);
    else color = swath > 0.25 ? pick(rng, ["#4c8f79", "#5d9c7d"]) : pick(rng, SHADOWS);
    blade(ctx, x, y, range(rng, 5, 12) + depth * range(rng, 0, 7), range(rng, 0.4, 6.5), color, range(rng, 1.1, 2.1), range(rng, 0.38, 0.8));
  }
  // long wind combed strokes inside the chunk
  for (let band = 0; band < 4; band++) {
    const baseY = 794 + band * 26;
    const lightBand = band % 2 === 0;
    const count = Math.round(42 * ((x1 - x0) / 1062.5));
    for (let i = 0; i < count; i++) {
      const x = range(rng, x0, x1);
      const wave = Math.sin(x * 0.0085 + band * 1.6) * 12;
      const top = fgCrestY(x);
      const y = Math.max(top + 4, baseY + wave + range(rng, -7, 7));
      const depth = (y - top) / Math.max(1, 930 - top);
      const col = lightBand ? pick(rng, depth < 0.55 ? ["#c9e085", "#dceb98", "#b3d67c"] : MIDS) : pick(rng, depth < 0.5 ? ["#4f9169", "#5b9966", "#3f8274"] : ["#2f716f", "#3b8074", "#27666b"]);
      blade(ctx, x, y, range(rng, 16, 30) * (0.72 + depth * 0.4), range(rng, 2.6, 10), col, range(rng, 1.1, 2.1), range(rng, 0.2, 0.42));
    }
  }

  // natural rill in a couple of chunks, painted early so plants overlap its banks
  if (index === 2 || index === 6) {
    const bx = range(rng, x0 + 260, x1 - 260);
    const by = Math.min(882, fgCrestY(bx) + range(rng, 98, 122));
    add(by - 12, () => brook(ctx, rng, bx, by, range(rng, 200, 260)));
  }

  // tall grass fan tufts
  for (let i = 0; i < 28; i++) {
    const x = px();
    const y = at(x, 8, 140);
    const depth = depthOf(y);
    const len = range(rng, 18, 34) * (0.74 + depth * 0.6);
    const blades = Math.round(range(rng, 6, 10));
    const pal = depth < 0.4 ? FAR_GREENS : depth < 0.7 ? FAR_GREENS.slice(1).concat(NEAR_GREENS.slice(2)) : NEAR_GREENS;
    add(y, () => fgTuft(ctx, rng, x, y, len, blades, pal, depth > 0.22));
  }

  // pampas / reed clumps
  for (let i = 0; i < 3; i++) {
    const x = px(100);
    const y = at(x, 34, 96);
    const depth = depthOf(y);
    const h = range(rng, 42, 70) * (0.7 + depth * 0.55);
    add(y, () => pampas(ctx, rng, x, y, h, depth));
  }

  // wildflower drifts of mixed species
  // main drifts: 3 clusters with different species
  const kinds: Species[] = ["daisy", "buttercup", "poppy", "cosmos", "forget", "clover"];
  const picks = [pick(rng, kinds)];
  picks.push(pick(rng, kinds.filter((k) => k !== picks[0])));
  picks.push(pick(rng, kinds));
  for (let d = 0; d < 3; d++) {
    const cx = px(110);
    const cy = at(cx, 12 + d * 22, 46 + d * 26);
    const count = Math.round(range(rng, 9, 15));
    const spread = range(rng, 58, 92);
    const size = d === 0 ? range(rng, 3.0, 4.0) : range(rng, 3.6, 4.9);
    add(cy, () => flowerDrift(ctx, rng, cx, cy, picks[d], count, spread, size));
  }
  // scattered singles
  for (let i = 0; i < 8; i++) {
    const x = px(50);
    const y = at(x, 12, 105);
    const sp = pick(rng, kinds);
    const sz = range(rng, 2.6, 4.2) * (0.8 + depthOf(y) * 0.55);
    const col = pick(rng, FLOWER_COLORS[sp]);
    add(y, () => fgFlower(ctx, rng, x, y, sz, sp, col));
  }
  // lupine spires in two small groups
  for (let g = 0; g < 2; g++) {
    const gx = px(120);
    const gy = at(gx, 32, 92);
    for (let i = 0; i < 4; i++) {
      const lx = gx + range(rng, -26, 26);
      const ly = Math.min(908, gy + range(rng, -8, 10));
      const lh = range(rng, 30, 46) * (0.75 + depthOf(ly) * 0.55);
      const depth = depthOf(ly);
      add(ly, () => lupine(ctx, rng, lx, ly, lh, depth));
    }
  }

  // clover / broadleaf carpets
  for (let i = 0; i < 4; i++) {
    const gx = px(70);
    const gy = at(gx, 18, 125);
    const spread = range(rng, 22, 44);
    const count = Math.round(range(rng, 10, 18));
    add(gy, () => cloverPatch(ctx, rng, gx, gy, spread, count));
  }

  // ferns and low leafy shrubs
  for (let i = 0; i < 4; i++) {
    const x = px(80);
    const y = at(x, 46, 130);
    const len = range(rng, 24, 40) * (0.7 + depthOf(y) * 0.55);
    const depth = depthOf(y);
    add(y, () => fern(ctx, rng, x, y, len, depth));
  }
  for (let i = 0; i < 2; i++) {
    const x = px(100);
    const y = Math.min(908, at(x, 56, 124));
    const r = range(rng, 18, 28) * (0.8 + depthOf(y) * 0.45);
    const depth = depthOf(y);
    add(y, () => bush(ctx, rng, x, y, r, depth));
  }

  // mossy rock clusters
  const rockCount = rng() < 0.6 ? 2 : 1;
  for (let i = 0; i < rockCount; i++) {
    const x = px(80);
    const y = at(x, 26, 96);
    const r = range(rng, 9, 15) * (0.8 + depthOf(y) * 0.5);
    add(y, () => rockCluster(ctx, rng, x, y, r));
    if (rng() < 0.6) {
      const fx = x + range(rng, -30, 30);
      const fy = Math.min(906, y + range(rng, 10, 20));
      const sp = pick(rng, ["buttercup", "daisy", "poppy"] as Species[]);
      add(fy, () => flowerDrift(ctx, rng, fx, fy, sp, 3, 18, 3.2));
    }
    if (rng() < 0.35) {
      add(y + 4, () => snail(ctx, rng, x + range(rng, -r, r), y + range(rng, -r * 0.5, 0), 1.4));
    }
  }

  // occasional fallen log
  if (rng() < 0.35) {
    const x = px(180);
    const y = at(x, 64, 108);
    const len = range(rng, 52, 84);
    add(y, () => log(ctx, rng, x, y, len));
  }

  // seed heads catching the light
  for (let i = 0; i < 22; i++) {
    const x = px(40);
    const y = at(x, 14, 120);
    const lean = range(rng, 1.5, 6);
    const h = range(rng, 8, 15);
    add(y, () => {
      blade(ctx, x, y, h, lean, pick(rng, ["#c9e085", "#b6d678", "#9bc66c"]), range(rng, 0.9, 1.4), 0.62);
      if (rng() < 0.65) dab(ctx, x + lean, y - h, range(rng, 1.2, 1.9), pick(rng, ["#f6ecd0", "#e9d9a4", "#fff6df"]), 0.8, 2, 1.15, 1.7);
    });
  }

  // bottom framing long grass near the camera
  for (let i = 0; i < 18; i++) {
    const x = px(30);
    const y = range(rng, 894, 922);
    const len = range(rng, 28, 58);
    add(y, () => fgTuft(ctx, rng, x, y, len, Math.round(range(rng, 6, 10)), NEAR_GREENS, rng() < 0.4));
  }

  // butterflies + ladybugs
  for (let i = 0; i < 3; i++) {
    const x = px(70);
    const y = Math.min(898, fgCrestY(x) + range(rng, 16, 86));
    const size = range(rng, 3.8, 5.6) * (0.85 + depthOf(y) * 0.4);
    const col = pick(rng, ["#f8e08a", "#f7c9a0", "#fffaf0", "#c9d8f2", "#f4b6c2"]);
    add(y - 10, () => butterfly(ctx, rng, x, y, size, col));
  }
  for (let i = 0; i < 3; i++) {
    const x = px(70);
    const y = at(x, 18, 100);
    const s = range(rng, 0.8, 1.25) * (0.8 + depthOf(y) * 0.4);
    add(y, () => ladybug(ctx, rng, x, y, s));
  }

  tasks.sort((a, b) => a.y - b.y);
  for (const t of tasks) t.draw();
}

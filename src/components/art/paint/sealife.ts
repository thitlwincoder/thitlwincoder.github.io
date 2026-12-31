import type { Ctx } from "./engine";

/* ------------------------------------------------------------------ */
/*  Coastal life drawn into the main scene at the right depth          */
/* ------------------------------------------------------------------ */

const W = 1600;
const TAU = Math.PI * 2;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const wrap = (v: number, min: number, max: number) => {
  const span = max - min;
  return ((((v - min) % span) + span) % span) + min;
};

type Gull = { x: number; y: number; speed: number; dir: number; phase: number; size: number };
type Boat = { baseX: number; phase: number; size: number; sail: string; dir: number };
type Fish = { x: number; y: number; t: number; dir: number; height: number };
type Shimmer = { bx: number; y: number; len: number; speed: number; phase: number };

export type SeaLife = {
  gulls: Gull[];
  boats: Boat[];
  fish: Fish[];
  shimmer: Shimmer[];
  fishCooldown: number;
};

export function createSeaLife(): SeaLife {
  return {
    gulls: Array.from({ length: 5 }, () => ({
      x: rand(0, W),
      y: rand(200, 450),
      speed: rand(14, 28),
      dir: Math.random() < 0.5 ? 1 : -1,
      phase: rand(0, TAU),
      size: rand(9, 16),
    })),
    boats: [
      { baseX: 520, phase: 0.4, size: 10, sail: "#fbf7ea", dir: 1 },
      { baseX: 1080, phase: 2.1, size: 12.5, sail: "#fff3df", dir: -1 },
      { baseX: 1560, phase: 4.2, size: 8.5, sail: "#f6f0e0", dir: 1 },
    ],
    fish: [],
    shimmer: Array.from({ length: 16 }, () => ({
      bx: rand(0, 1900),
      y: rand(538, 574),
      len: rand(6, 16),
      speed: rand(4, 14),
      phase: rand(0, TAU),
    })),
    fishCooldown: rand(2, 5),
  };
}

export function updateSeaLife(s: SeaLife, dt: number, coast: number) {
  for (const g of s.gulls) {
    g.x += g.speed * g.dir * dt;
    if (g.x > W + 80) g.x = -80;
    if (g.x < -80) g.x = W + 80;
  }
  s.fishCooldown -= dt;
  if (s.fishCooldown <= 0 && coast > 0.45) {
    s.fishCooldown = rand(4.5, 9);
    s.fish.push({
      x: rand(220, 1380),
      y: rand(544, 562),
      t: 0,
      dir: Math.random() < 0.5 ? 1 : -1,
      height: rand(8, 15),
    });
  }
  for (let i = s.fish.length - 1; i >= 0; i--) {
    const f = s.fish[i];
    f.t += dt;
    if (f.t >= 0.85) s.fish.splice(i, 1);
  }
}

/** Gulls: drawn in the sky, behind the backdrops, land, tree and foreground. */
export function drawSeaLifeSky(ctx: Ctx, s: SeaLife, t: number, coast: number) {
  if (coast <= 0.02) return;
  for (const g of s.gulls) {
    const flap = Math.sin(t * 2.1 + g.phase) * g.size * 0.42;
    const glide = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.6 + g.phase));
    const gy = g.y + Math.sin(t * 0.5 + g.phase) * 6 + flap * glide * 0.45;
    ctx.save();
    ctx.globalAlpha = coast * 0.86;
    ctx.strokeStyle = "rgba(255,253,244,0.95)";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(g.x - g.size * g.dir, gy - flap * glide);
    ctx.quadraticCurveTo(g.x - g.size * 0.35 * g.dir, gy - g.size * 0.34, g.x, gy);
    ctx.quadraticCurveTo(g.x + g.size * 0.35 * g.dir, gy - g.size * 0.34, g.x + g.size * g.dir, gy - flap * glide);
    ctx.stroke();
    ctx.strokeStyle = "rgba(140,164,184,0.5)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(g.x - g.size * g.dir, gy - flap * glide + 1.6);
    ctx.quadraticCurveTo(g.x - g.size * 0.35 * g.dir, gy - g.size * 0.34 + 1.6, g.x, gy + 1.4);
    ctx.stroke();
    ctx.restore();
  }
}

/** Shimmer, bobbing sailboats and jumping fish: drawn just above the water strip, under cliffs/ridge/land. */
export function drawSeaLifeWater(ctx: Ctx, s: SeaLife, t: number, coast: number, camX: number) {
  if (coast <= 0.02) return;
  // moving water shimmer strokes
  ctx.save();
  ctx.lineCap = "round";
  for (const sh of s.shimmer) {
    const x = wrap(sh.bx + t * sh.speed - camX * 0.2, -120, 1780);
    const y = sh.y + Math.sin(t * 1.1 + sh.phase) * 1.5;
    const a = coast * coast * (0.18 + 0.2 * Math.abs(Math.sin(t * 1.5 + sh.phase)));
    ctx.strokeStyle = `rgba(255,253,244,${a.toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + sh.len, y + Math.sin(t + sh.phase) * 0.8);
    ctx.stroke();
  }
  ctx.restore();

  // tiny sailboats bobbing on the horizon water band
  for (const b of s.boats) {
    const x = wrap(b.baseX - camX * 0.2, -150, 1750);
    if (x < -30 || x > 1630) continue;
    const y = 539 + Math.sin(t * 1.55 + b.phase) * 1.5;
    const rot = Math.sin(t * 1.2 + b.phase) * 0.07;
    ctx.save();
    ctx.globalAlpha = coast * 0.94;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = "#5e5b52";
    ctx.beginPath();
    ctx.moveTo(-b.size, 0);
    ctx.lineTo(b.size, 0);
    ctx.lineTo(b.size * 0.65, b.size * 0.34);
    ctx.lineTo(-b.size * 0.6, b.size * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(86,74,58,0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.lineTo(0, -b.size * 1.65);
    ctx.stroke();
    ctx.fillStyle = b.sail;
    ctx.beginPath();
    ctx.moveTo(0.7, -b.size * 1.6);
    ctx.lineTo(b.size * 0.92 * b.dir, -b.size * 0.35);
    ctx.lineTo(0.7, -b.size * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(220,203,174,0.9)";
    ctx.beginPath();
    ctx.moveTo(-0.7, -b.size * 1.35);
    ctx.lineTo(-b.size * 0.62 * b.dir, -b.size * 0.38);
    ctx.lineTo(-0.7, -b.size * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(238,250,250,0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-b.size * 0.8, b.size * 0.55);
    ctx.lineTo(b.size * 0.8, b.size * 0.55);
    ctx.stroke();
    ctx.restore();
  }

  // jumping fish + splash ring
  for (const f of s.fish) {
    const u = f.t / 0.85;
    const fx = f.x + f.dir * 18 * u;
    const fy = f.y - Math.sin(u * Math.PI) * f.height;
    ctx.save();
    ctx.globalAlpha = coast * 0.9;
    ctx.strokeStyle = "#e8f2f2";
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, u * 3.4 - 1.4, u * 3.4 + 0.8);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.arc(fx, fy + 5, 0.9, 0, TAU);
    ctx.fill();
    // splash ring as it lands (last 22% of the arc)
    if (u > 0.78) {
      const sAlpha = (u - 0.78) / 0.22;
      ctx.globalAlpha = coast * 0.55 * (1 - sAlpha);
      ctx.strokeStyle = "rgba(244,252,250,0.85)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(f.x + f.dir * 18, f.y, 3 + sAlpha * 6, 1.2 + sAlpha * 1.4, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
}

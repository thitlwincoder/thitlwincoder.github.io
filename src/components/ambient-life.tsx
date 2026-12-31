"use client";

import { useEffect, useRef } from "react";
import { getHeroScene } from "@/lib/hero-scene";
import { getLocalHour, watchLocalTime } from "@/lib/local-time";

const W = 1600;
const H = 900;
const TAU = Math.PI * 2;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length) % arr.length];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const wrap = (v: number, min: number, max: number) => {
  const span = max - min;
  return ((((v - min) % span) + span) % span) + min;
};

function daylight(h: number) {
  if (h < 5) return 0.2;
  if (h < 7) return 0.2 + ((h - 5) / 2) * 0.8;
  if (h <= 17.5) return 1;
  if (h < 19.5) return 1 - ((h - 17.5) / 2) * 0.8;
  return 0.2;
}

type Seed = { x: number; y: number; z: number; speed: number; phase: number; sway: number; size: number };
type Mote = { x: number; y: number; vx: number; vy: number; r: number; phase: number };
type Leaf = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; flip: number; size: number; color: string; phase: number };
type Butterfly = { hx: number; hy: number; rx: number; ry: number; w1: number; w2: number; phase: number; color: string; inner: string; size: number; flap: number };
type Bee = { x: number; y: number; phase: number; r: number; size: number };
type Dragonfly = { x: number; y: number; phase: number; size: number };
type Gull = { x: number; y: number; speed: number; dir: number; phase: number; size: number };
type Boat = { baseX: number; phase: number; size: number; sail: string; dir: number };
type Fish = { x: number; y: number; t: number; dir: number; height: number };
type Flock = { active: boolean; t: number; x: number; y: number; vx: number; members: { dx: number; dy: number; phase: number; size: number }[] };

/**
 * Lightweight animated layer above the painted ride: drifting seeds/leaves,
 * live butterflies/bees, gulls/boats/fish on the coast, and subtle wind ribbons.
 * Pauses off-screen/hidden and stays off for prefers-reduced-motion.
 */
export function AmbientLife() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const seeds: Seed[] = Array.from({ length: 13 }, () => ({
      x: rand(0, W),
      y: rand(280, 830),
      z: rand(0.55, 1.25),
      speed: rand(12, 26),
      phase: rand(0, TAU),
      sway: rand(10, 26),
      size: rand(4.2, 7.4),
    }));
    const motes: Mote[] = Array.from({ length: 26 }, () => ({
      x: rand(0, W),
      y: rand(140, 860),
      vx: rand(4, 18),
      vy: rand(-7, 3),
      r: rand(0.8, 2.2),
      phase: rand(0, TAU),
    }));
    const leaves: Leaf[] = Array.from({ length: 28 }, () => ({
      x: rand(-40, 9200),
      y: rand(80, 820),
      vx: rand(20, 42),
      vy: rand(8, 24),
      rot: rand(0, TAU),
      vr: rand(0.9, 2.2),
      flip: rand(2.2, 4.4),
      size: rand(5.5, 9.5),
      color: pick(["#c9a95a", "#d98f52", "#a9b867", "#e0b86a", "#b7794e"]),
      phase: rand(0, TAU),
    }));
    const butterflies: Butterfly[] = Array.from({ length: 26 }, () => {
      const palette: [string, string][] = [
        ["#f8e08a", "#fff4c4"],
        ["#fffdf4", "#f3efdc"],
        ["#f4b6c2", "#ffe4ea"],
        ["#c9d8f2", "#eef4ff"],
        ["#f7b083", "#ffe0c4"],
      ];
      const [color, inner] = pick(palette);
      return {
        hx: rand(120, 8800),
        hy: rand(610, 800),
        rx: rand(45, 120),
        ry: rand(16, 42),
        w1: rand(0.22, 0.42),
        w2: rand(0.7, 1.1),
        phase: rand(0, TAU),
        color,
        inner,
        size: rand(6, 9.5),
        flap: rand(11, 16),
      };
    });
    const bees: Bee[] = Array.from({ length: 20 }, () => ({
      x: rand(100, 8800),
      y: rand(630, 790),
      phase: rand(0, TAU),
      r: rand(22, 58),
      size: rand(1.7, 2.7),
    }));
    const dragonflies: Dragonfly[] = Array.from({ length: 7 }, () => ({
      x: rand(200, 8750),
      y: rand(620, 770),
      phase: rand(0, TAU),
      size: rand(4.5, 6),
    }));
    const gulls: Gull[] = Array.from({ length: 5 }, () => ({
      x: rand(0, W),
      y: rand(200, 450),
      speed: rand(14, 28),
      dir: Math.random() < 0.5 ? 1 : -1,
      phase: rand(0, TAU),
      size: rand(9, 16),
    }));
    const boats: Boat[] = [
      { baseX: 520, phase: 0.4, size: 10, sail: "#fbf7ea", dir: 1 },
      { baseX: 1080, phase: 2.1, size: 12.5, sail: "#fff3df", dir: -1 },
      { baseX: 1560, phase: 4.2, size: 8.5, sail: "#f6f0e0", dir: 1 },
    ];
    const fish: Fish[] = [];
    let fishCooldown = rand(2, 5);
    const shimmer = Array.from({ length: 16 }, () => ({
      bx: rand(0, 1900),
      y: rand(538, 574),
      len: rand(6, 16),
      speed: rand(4, 14),
      phase: rand(0, TAU),
    }));
    // little distant flock that crosses now and then
    const members = Array.from({ length: 6 }, (_, i) => {
      const rank = Math.ceil(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      return { dx: -rank * 11 + rand(-3, 3), dy: side * rank * 5.5 + rand(-2, 2), phase: rand(0, TAU), size: rand(1.6, 2.4) };
    });
    const flock: Flock = { active: false, t: 0, x: 0, y: 0, vx: 0, members };
    let flockAt = rand(4, 9);

    let hour = getLocalHour() ?? 12;
    const stopTime = watchLocalTime((h) => {
      if (h !== null) hour = h;
    });

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const t0 = performance.now();

    const fit = () => {
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
    };

    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    fit();
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 },
    );
    io.observe(cv);
    const onVis = () => {
      if (document.visibilityState === "visible") last = performance.now();
    };
    document.addEventListener("visibilitychange", onVis);

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!visible || document.visibilityState === "hidden") return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const t = (now - t0) / 1000;
      const w = cv.width;
      const h = cv.height;
      if (!w || !h) return;
      const scale = Math.max(w / W, h / H);
      const portrait = w / h < 0.8;
      const ox = (w - W * scale) * (portrait ? 0.82 : 0.9);
      const oy = (h - H * scale) * 0.5;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.setTransform(scale, 0, 0, scale, ox, oy);

      const day = daylight(hour);
      const critter = smooth(0.55, 0.92, day);
      const camX = getHeroScene().camX;
      const coast = smooth(2400, 3300, camX);

      // --- slow wind ribbons across the meadow ---
      if (day > 0.3) {
        ctx.save();
        ctx.lineCap = "round";
        for (let i = 0; i < 3; i++) {
          const x = wrap(t * (70 + i * 16) + i * 560, -420, W + 420);
          const y = 665 + i * 46 + Math.sin(t * 0.6 + i) * 10;
          const len = 240 + i * 60;
          ctx.strokeStyle = `rgba(236,246,200,${(0.085 + 0.03 * Math.sin(t * 0.9 + i)).toFixed(3)})`;
          ctx.lineWidth = 3.2 + i * 0.6;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + len * 0.5, y - 18 - i * 4, x + len, y + 4);
          ctx.stroke();
        }
        ctx.restore();
      }

      // --- floating dandelion seeds ---
      ctx.save();
      ctx.lineCap = "round";
      for (const s of seeds) {
        s.x += s.speed * dt;
        if (s.x > W + 70) {
          s.x = -60;
          s.y = rand(280, 830);
        }
        const sy = s.y + Math.sin(t * 0.75 + s.phase) * s.sway;
        ctx.save();
        ctx.translate(s.x, sy);
        ctx.rotate(Math.sin(t * 0.55 + s.phase) * 0.45);
        const a = (0.62 * day + 0.12) * s.z;
        ctx.strokeStyle = `rgba(255,253,244,${a.toFixed(3)})`;
        ctx.lineWidth = 0.9;
        for (let k = 0; k < 7; k++) {
          const ang = -Math.PI * 0.85 + (k / 6) * Math.PI * 0.7;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang) * s.size, Math.sin(ang) * s.size);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(232,224,200,${(a * 0.95).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 1.4, 0.9, 2, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // --- pollen motes ---
      ctx.save();
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt + Math.sin(t * 0.9 + m.phase) * 2.5 * dt;
        if (m.x > W + 20) m.x = -20;
        if (m.y < 100) m.y = 850;
        if (m.y > 880) m.y = 140;
        const a = (0.25 + 0.2 * Math.sin(t * 1.4 + m.phase)) * day;
        ctx.fillStyle = `rgba(255,246,214,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // --- tumbling leaves ---
      if (day > 0.25) {
        ctx.save();
        for (const l of leaves) {
          l.x += l.vx * dt;
          l.y += l.vy * dt + Math.sin(t * 1.7 + l.phase) * 16 * dt;
          l.rot += l.vr * dt;
          if (l.x > 9240 || l.y > 920) {
            l.x = rand(-40, 3200);
            l.y = rand(60, 260);
          }
          const sx = l.x - camX * 1.22;
          if (sx < -70 || sx > W + 70) continue;
          const flip = Math.max(0.22, Math.abs(Math.cos(t * l.flip + l.phase)));
          ctx.save();
          ctx.translate(sx, l.y);
          ctx.rotate(l.rot);
          ctx.scale(flip, 1);
          ctx.fillStyle = l.color;
          ctx.globalAlpha = 0.86 * day;
          ctx.beginPath();
          ctx.moveTo(-l.size, 0);
          ctx.quadraticCurveTo(-l.size * 0.3, -l.size * 0.62, l.size, 0);
          ctx.quadraticCurveTo(-l.size * 0.3, l.size * 0.55, -l.size, 0);
          ctx.fill();
          ctx.strokeStyle = "rgba(80,62,34,0.45)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-l.size * 0.85, 0);
          ctx.lineTo(l.size * 0.85, 0);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      // --- distant bird flock now and then ---
      if (flockAt > 0) {
        flockAt -= dt;
      } else if (!flock.active) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        flock.active = true;
        flock.t = 0;
        flock.x = dir > 0 ? -100 : W + 100;
        flock.y = rand(120, 280);
        flock.vx = dir * rand(58, 80);
        flockAt = rand(20, 38);
      }
      if (flock.active) {
        flock.t += dt;
        flock.x += flock.vx * dt;
        flock.y += Math.sin(t * 0.45) * 4 * dt;
        if (flock.t > 26 || flock.x < -180 || flock.x > W + 180) {
          flock.active = false;
        } else {
          ctx.save();
          ctx.strokeStyle = `rgba(48,68,92,${(0.52 * day).toFixed(3)})`;
          ctx.lineWidth = 1.15;
          ctx.lineCap = "round";
          for (const m of flock.members) {
            const bx = flock.x + m.dx;
            const by = flock.y + m.dy + Math.sin(t * 0.8 + m.phase) * 2;
            const flap = Math.sin(t * 5.2 + m.phase) * m.size * 0.7;
            ctx.beginPath();
            ctx.moveTo(bx - m.size * 2.2, by - flap * 0.4 - m.size * 0.4);
            ctx.quadraticCurveTo(bx - m.size * 0.7, by - m.size * 0.2, bx, by + m.size * 0.35);
            ctx.quadraticCurveTo(bx + m.size * 0.7, by - m.size * 0.2, bx + m.size * 2.2, by - flap * 0.4 - m.size * 0.4);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // --- live butterflies in the meadow ---
      if (critter > 0.02) {
        for (const b of butterflies) {
          const x =
            b.hx + Math.sin(t * b.w1 + b.phase) * b.rx + Math.sin(t * b.w2 + b.phase * 2) * 13 - camX * 1.22;
          if (x < -90 || x > W + 90) continue;
          const y = b.hy + Math.sin(t * b.w1 * 1.3 + b.phase * 1.4) * b.ry + Math.sin(t * 1.1 + b.phase) * 6;
          const flap = 0.24 + 0.76 * Math.abs(Math.sin(t * b.flap + b.phase));
          const tilt = Math.sin(t * 0.9 + b.phase) * 0.32;
          ctx.save();
          ctx.globalAlpha = critter * 0.95;
          ctx.translate(x, y);
          ctx.rotate(tilt);
          ctx.scale(flap, 1);
          for (const side of [-1, 1]) {
            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.ellipse(side * b.size * 0.62, -b.size * 0.18, b.size * 0.72, b.size * 0.5, side * -0.5, 0, TAU);
            ctx.fill();
            ctx.fillStyle = b.inner;
            ctx.beginPath();
            ctx.ellipse(side * b.size * 0.52, b.size * 0.28, b.size * 0.46, b.size * 0.34, side * 0.4, 0, TAU);
            ctx.fill();
          }
          ctx.fillStyle = "#453729";
          ctx.beginPath();
          ctx.ellipse(0, 0, b.size * 0.14, b.size * 0.52, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        // --- bees hovering around the flowers ---
        for (const b of bees) {
          const x = b.x + Math.sin(t * 1.6 + b.phase) * b.r + Math.sin(t * 4.7 + b.phase) * 5 - camX * 1.22;
          if (x < -50 || x > W + 50) continue;
          const y = b.y + Math.sin(t * 2.1 + b.phase * 1.6) * b.r * 0.45 + Math.cos(t * 4.1 + b.phase) * 3;
          ctx.save();
          ctx.globalAlpha = critter * 0.9;
          ctx.translate(x, y);
          ctx.fillStyle = "rgba(255,255,255,0.6)";
          ctx.beginPath();
          ctx.ellipse(-b.size * 0.5, -b.size * 0.9, b.size * 1.25, b.size * 0.55, -0.4, 0, TAU);
          ctx.ellipse(b.size * 0.5, -b.size * 0.9, b.size * 1.25, b.size * 0.55, 0.4, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "#e7b93f";
          ctx.beginPath();
          ctx.ellipse(0, 0, b.size * 1.5, b.size * 0.95, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "#3e3323";
          ctx.fillRect(-b.size * 0.45, -b.size * 0.85, b.size * 0.42, b.size * 1.7);
          ctx.fillRect(b.size * 0.32, -b.size * 0.85, b.size * 0.42, b.size * 1.7);
          ctx.restore();
        }

        // --- dragonflies darting over the meadow ---
        for (const d of dragonflies) {
          const x = d.x + Math.sin(t * 0.55 + d.phase) * 75 + Math.sin(t * 3.6 + d.phase) * 14 - camX * 1.22;
          if (x < -110 || x > W + 110) continue;
          const y = d.y + Math.cos(t * 0.78 + d.phase * 1.4) * 24 + Math.sin(t * 5.2) * 5;
          ctx.save();
          ctx.globalAlpha = critter * 0.85;
          ctx.translate(x, y);
          ctx.rotate(Math.cos(t * 0.55 + d.phase) * 0.5);
          ctx.fillStyle = "rgba(230,246,246,0.55)";
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(side * d.size * 1.4, -d.size * 0.2, d.size * 1.55, d.size * 0.42, side * -0.25, 0, TAU);
            ctx.ellipse(side * d.size * 1.25, d.size * 0.45, d.size * 1.3, d.size * 0.34, side * 0.3, 0, TAU);
            ctx.fill();
          }
          ctx.strokeStyle = "#3d7178";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-d.size * 1.7, 0);
          ctx.lineTo(d.size * 1.7, 0);
          ctx.stroke();
          ctx.fillStyle = "#4d8f92";
          ctx.beginPath();
          ctx.arc(d.size * 1.75, 0, d.size * 0.42, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }

      // --- coast life: gulls, boats, fish, shimmer (fade in with the coast) ---
      if (coast > 0.02) {
        // gulls gliding over the water / horizon
        for (const g of gulls) {
          g.x += g.speed * g.dir * dt;
          if (g.x > W + 80) g.x = -80;
          if (g.x < -80) g.x = W + 80;
          const flap = Math.sin(t * 2.1 + g.phase) * g.size * 0.42;
          const glide = 0.45 + 0.55 * Math.abs(Math.sin(t * 0.6 + g.phase));
          ctx.save();
          ctx.globalAlpha = coast * (0.72 + 0.14 * day);
          ctx.strokeStyle = "#fffdf4";
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          const gy = g.y + Math.sin(t * 0.5 + g.phase) * 6 + flap * glide * 0.45;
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

        // tiny sailboats bobbing on the horizon water band
        for (const b of boats) {
          const x = wrap(b.baseX - camX * 0.2, -150, 1750);
          if (x < -30 || x > 1630) continue;
          const y = 539 + Math.sin(t * 1.55 + b.phase) * 1.5;
          const rot = Math.sin(t * 1.2 + b.phase) * 0.07;
          ctx.save();
          ctx.globalAlpha = coast * 0.94;
          ctx.translate(x, y);
          ctx.rotate(rot);
          // hull
          ctx.fillStyle = "#5e5b52";
          ctx.beginPath();
          ctx.moveTo(-b.size, 0);
          ctx.lineTo(b.size, 0);
          ctx.lineTo(b.size * 0.65, b.size * 0.34);
          ctx.lineTo(-b.size * 0.6, b.size * 0.34);
          ctx.closePath();
          ctx.fill();
          // mast + sails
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
          // reflection + water glint
          ctx.strokeStyle = "rgba(238,250,250,0.45)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-b.size * 0.8, b.size * 0.55);
          ctx.lineTo(b.size * 0.8, b.size * 0.55);
          ctx.stroke();
          ctx.restore();
        }

        // moving water shimmer strokes
        ctx.save();
        ctx.lineCap = "round";
        for (const s of shimmer) {
          const x = wrap(s.bx + t * s.speed - camX * 0.2, -120, 1780);
          const y = s.y + Math.sin(t * 1.1 + s.phase) * 1.5;
          const a = coast * coast * (0.18 + 0.2 * Math.abs(Math.sin(t * 1.5 + s.phase))) * (0.5 + 0.5 * day);
          ctx.strokeStyle = `rgba(255,253,244,${a.toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + s.len, y + Math.sin(t + s.phase) * 0.8);
          ctx.stroke();
        }
        ctx.restore();

        // occasional jumping fish with a tiny splash
        fishCooldown -= dt;
        if (fishCooldown <= 0 && coast > 0.45) {
          fishCooldown = rand(4.5, 9);
          fish.push({
            x: rand(220, 1380),
            y: rand(544, 562),
            t: 0,
            dir: Math.random() < 0.5 ? 1 : -1,
            height: rand(8, 15),
          });
        }
        for (let i = fish.length - 1; i >= 0; i--) {
          const f = fish[i];
          f.t += dt;
          const dur = 0.85;
          if (f.t >= dur) {
            // splash ring after landing
            const ex = f.x + f.dir * 18;
            ctx.save();
            ctx.globalAlpha = coast * 0.55;
            ctx.strokeStyle = "rgba(244,252,250,0.8)";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(ex, f.y, 7, 2.2, 0, 0, TAU);
            ctx.stroke();
            ctx.restore();
            fish.splice(i, 1);
            continue;
          }
          const u = f.t / dur;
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
          ctx.restore();
        }
      }
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      stopTime();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-ambient" aria-hidden />;
}

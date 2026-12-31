import type { Ctx } from "./engine";

export type ContrailPoint = { x: number; y: number; age: number };

/** Draw a distant twin-engine airliner sprite (nose pointing right, 96×40 logical). */
export function makeAirlinerSprite(res = 3): HTMLCanvasElement {
  const W = 96;
  const H = 40;
  const c = document.createElement("canvas");
  c.width = W * res;
  c.height = H * res;
  const g = c.getContext("2d");
  if (!g) return c;
  g.setTransform(res, 0, 0, res, 0, 0);
  g.lineJoin = "round";
  g.lineCap = "round";

  // far wing (upper, hazy)
  g.fillStyle = "rgba(178,194,212,0.92)";
  g.beginPath();
  g.moveTo(50, 19);
  g.lineTo(64, 18.4);
  g.lineTo(38, 10.4);
  g.lineTo(30, 11.4);
  g.closePath();
  g.fill();

  // near wing sweeping down-left from the fuselage
  const wing = g.createLinearGradient(0, 17, 0, 32);
  wing.addColorStop(0, "#f4f0e2");
  wing.addColorStop(0.5, "#d9e1e8");
  wing.addColorStop(1, "#879ab3");
  g.fillStyle = wing;
  g.beginPath();
  g.moveTo(46, 20.4);
  g.lineTo(66, 20.4);
  g.lineTo(39, 31.8);
  g.lineTo(26, 30.6);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(74,92,114,0.38)";
  g.lineWidth = 0.7;
  g.stroke();
  // winglet tick
  g.fillStyle = "#e9e4d6";
  g.beginPath();
  g.moveTo(26, 30.6);
  g.lineTo(24.6, 27.4);
  g.lineTo(27.6, 27.8);
  g.lineTo(29.4, 30.2);
  g.closePath();
  g.fill();

  // engine nacelles under the near wing
  for (const [ex, ey, len] of [
    [42, 25.6, 8],
    [51.5, 28.4, 7],
  ] as [number, number, number][]) {
    g.fillStyle = "#94a6bd";
    g.beginPath();
    g.roundRect(ex, ey, len, 3.2, 1.6);
    g.fill();
    g.fillStyle = "#f0ede1";
    g.beginPath();
    g.roundRect(ex + 0.6, ey - 0.6, len - 1.2, 1.4, 0.7);
    g.fill();
    g.fillStyle = "#4f6179";
    g.beginPath();
    g.arc(ex + len, ey + 1.6, 1.05, 0, Math.PI * 2);
    g.fill();
  }

  // horizontal stabiliser
  g.fillStyle = "#c7d4e0";
  g.beginPath();
  g.moveTo(10, 20.4);
  g.lineTo(2, 17.8);
  g.lineTo(5, 21.4);
  g.lineTo(14, 21.8);
  g.closePath();
  g.fill();

  // tail fin
  const fin = g.createLinearGradient(8, 8, 20, 21);
  fin.addColorStop(0, "#fffdf4");
  fin.addColorStop(0.65, "#d7e0e7");
  fin.addColorStop(1, "#8ea2b9");
  g.fillStyle = fin;
  g.beginPath();
  g.moveTo(7, 20.2);
  g.lineTo(12.4, 7.6);
  g.lineTo(18.8, 8.2);
  g.lineTo(24, 19.6);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(70,88,110,0.35)";
  g.lineWidth = 0.7;
  g.stroke();
  // small tail accent band
  g.fillStyle = "rgba(63,109,122,0.85)";
  g.beginPath();
  g.moveTo(11.4, 10.6);
  g.lineTo(17.4, 11);
  g.lineTo(18.2, 13.4);
  g.lineTo(10.2, 13.2);
  g.closePath();
  g.fill();

  // fuselage
  const body = g.createLinearGradient(0, 14.6, 0, 24.4);
  body.addColorStop(0, "#fffef7");
  body.addColorStop(0.42, "#f1efe4");
  body.addColorStop(0.74, "#c7d3e0");
  body.addColorStop(1, "#7f93ae");
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(8.4, 19.2);
  g.quadraticCurveTo(12, 15.8, 24, 15.8);
  g.lineTo(72, 15.8);
  g.quadraticCurveTo(84, 16.6, 90, 19.6);
  g.quadraticCurveTo(84, 22.8, 72, 23.4);
  g.lineTo(24, 23.4);
  g.quadraticCurveTo(12, 23.2, 8.4, 19.2);
  g.closePath();
  g.fill();
  g.strokeStyle = "rgba(70,88,110,0.32)";
  g.lineWidth = 0.7;
  g.stroke();
  // sunlit top rim
  g.strokeStyle = "rgba(255,251,236,0.95)";
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(14, 17.2);
  g.quadraticCurveTo(46, 15.4, 78, 16.6);
  g.stroke();
  // cockpit glint
  g.fillStyle = "rgba(66,86,108,0.6)";
  g.beginPath();
  g.moveTo(82.6, 17.8);
  g.lineTo(87.4, 18.8);
  g.lineTo(83.2, 19.4);
  g.closePath();
  g.fill();
  // cabin window dots
  g.fillStyle = "rgba(64,80,102,0.36)";
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.arc(30 + i * 4.6, 19.1, 0.48, 0, Math.PI * 2);
    g.fill();
  }
  // belly shadow
  g.strokeStyle = "rgba(84,104,132,0.45)";
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(22, 23.1);
  g.lineTo(72, 23.1);
  g.stroke();

  return c;
}

/** Twin fading contrails behind the airliner, oldest point first in `trail`. */
export function drawContrail(
  ctx: Ctx,
  trail: ContrailPoint[],
  px: number,
  py: number,
  vx: number,
  vy: number,
  scale: number,
) {
  const speed = Math.hypot(vx, vy) || 1;
  const nx = -vy / speed;
  const ny = vx / speed;
  const sep = 3.2 * scale;
  const pts: ContrailPoint[] = [...trail, { x: px, y: py, age: 0 }];
  if (pts.length < 2) return;
  const maxAge = 3.2;
  ctx.save();
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const age = Math.min(maxAge, (a.age + b.age) * 0.5);
      const fade = Math.max(0, 1 - age / maxAge);
      const spread = sep * (1 + age * 0.34) * side;
      const widen = 1 + age * 0.9;
      const wobble = Math.sin(age * 5.2 + i * 0.7) * age * 1.6 * scale;
      const ax = a.x + nx * spread + ny * wobble;
      const ay = a.y + ny * spread - nx * wobble;
      const bx = b.x + nx * spread + ny * wobble;
      const by = b.y + ny * spread - nx * wobble;
      // soft blue-grey body
      ctx.strokeStyle = `rgba(168,190,214,${(0.38 * fade).toFixed(3)})`;
      ctx.lineWidth = (3.4 + age * 4.4) * scale * widen;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      // warm white core
      ctx.strokeStyle = `rgba(255,253,244,${(0.86 * Math.pow(fade, 1.25)).toFixed(3)})`;
      ctx.lineWidth = (1.35 + age * 2.7) * scale;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Draw the sprite plus (at night) a blinking red beacon. */
export function drawAirliner(
  ctx: Ctx,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  dir: number,
  scale: number,
  rot: number,
  beaconOn: boolean,
  blinkOn: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(dir * scale, scale);
  ctx.globalAlpha = 0.95;
  ctx.drawImage(sprite, -48, -20, 96, 40);
  ctx.restore();
  if (beaconOn && blinkOn) {
    const bx = x - dir * 22 * scale;
    const by = y + 4.5 * scale;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(bx, by, 0, bx, by, 7 * scale);
    glow.addColorStop(0, "rgba(255,120,96,0.95)");
    glow.addColorStop(0.35, "rgba(255,90,70,0.5)");
    glow.addColorStop(1, "rgba(255,90,70,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, 7 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,225,205,0.95)";
    ctx.beginPath();
    ctx.arc(bx, by, 1.1 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

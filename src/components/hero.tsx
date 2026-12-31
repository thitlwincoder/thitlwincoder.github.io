"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { copy } from "@/content/copy";
import { CROWS, CROW_PERCHES } from "@/components/art/hero-overlay";
import { HeroArt } from "./hero-art";

gsap.registerPlugin(ScrollTrigger);

/** Compact hero copy: an eyebrow, a three-line headline and two links. */
export function Hero() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let pointerHandler: ((event: PointerEvent) => void) | undefined;
    let stopCrows: (() => void) | undefined;

    const ctx = gsap.context(() => {
      /* ---------- Entrance ---------- */
      const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
      intro
        .to("[data-hero-eyebrow]", { autoAlpha: 1, y: 0, duration: 0.7, delay: 0.1 })
        .to("[data-hero-line]", { y: 0, duration: 1.1, stagger: 0.1, ease: "expo.out" }, "-=0.35")
        .to("[data-hero-hint]", { autoAlpha: 1, y: 0, duration: 0.6 }, "-=0.62");

      /* ---------- Pointer parallax (three depth layers) ---------- */
      type Quick = ReturnType<typeof gsap.quickTo>;
      const layers: { els: Element[]; fx: number; fy: number; xs: Quick[]; ys: Quick[] }[] = [];
      const collect = (selector: string, fx: number, fy: number) => {
        const els = gsap.utils.toArray<Element>(selector);
        if (!els.length) return;
        layers.push({
          els,
          fx,
          fy,
          xs: els.map((el) => gsap.quickTo(el, "x", { duration: 1.05, ease: "power3" })),
          ys: els.map((el) => gsap.quickTo(el, "y", { duration: 1.05, ease: "power3" })),
        });
      };
      collect(".hero-layer-far", -22, -12);
      collect(".hero-layer-mid", -10, -6);
      collect(".hero-layer-near", 16, 9);

      pointerHandler = (event: PointerEvent) => {
        if (event.pointerType === "touch") return;
        const nx = (event.clientX / window.innerWidth - 0.5) * 2;
        const ny = (event.clientY / window.innerHeight - 0.5) * 2;
        for (const layer of layers) {
          layer.xs.forEach((to) => to(nx * layer.fx));
          layer.ys.forEach((to) => to(ny * layer.fy));
        }
      };
      window.addEventListener("pointermove", pointerHandler, { passive: true });

      /* ---------- 2D multiplane scroll parallax ---------- */
      const track = root.querySelector<HTMLElement>(".hero-track");
      const scene = root.querySelector<HTMLElement>(".hero-scene");
      const copy = root.querySelector<HTMLElement>("[data-hero-copy]");
      if (track) {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: track,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.6,
          },
        });
        // far layers move less, near layers move fastest (all rising with scroll)
        tl.fromTo(
          '[data-hero-parallax="sky"]',
          { yPercent: 0, scale: 1.01 },
          { yPercent: 1.2, scale: 1.03, ease: "none" },
          0,
        )
          .fromTo(
            '[data-hero-parallax="clouds"]',
            { yPercent: 0, xPercent: 0, scale: 1.02 },
            { yPercent: -6, xPercent: -1.2, scale: 1.05, ease: "none" },
            0,
          )
          .fromTo(
            '[data-hero-parallax="land"]',
            { yPercent: 0, xPercent: 0, scale: 1.04 },
            { yPercent: -4, xPercent: -0.8, scale: 1.09, ease: "none" },
            0,
          )
          .fromTo(
            '[data-hero-parallax="fg"]',
            { yPercent: 0, xPercent: 0, scale: 1.06 },
            { yPercent: -9, xPercent: -2, scale: 1.15, ease: "none" },
            0,
          );
        if (scene) {
          tl.fromTo(scene, { yPercent: 0, scale: 1.045 }, { yPercent: -1, scale: 1.065, ease: "none" }, 0);
        }
        if (copy) {
          tl.fromTo(copy, { yPercent: 0, autoAlpha: 1 }, { yPercent: -12, autoAlpha: 0, ease: "none" }, 0);
        }
      }

      /* ---------- Crows: physics-based flight (thrust, lift, glide sink, banking) ---------- */
      type Perch = [number, number];
      const perchSpots = CROW_PERCHES;
      const rand = (a: number, b: number) => a + Math.random() * (b - a);
      const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
      const RAD = Math.PI / 180;
      const wrapPi = (v: number) => {
        const r = (((v + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        return r - Math.PI;
      };

      type Agent = {
        cfg: (typeof CROWS)[number];
        el: SVGGElement;
        flip: SVGGElement | null;
        facing: number;
        rollAngle: number;
        rollVel: number;
        body: SVGGElement | null;
        wings: SVGGElement[];
        folds: SVGGElement[];
        x: number;
        y: number;
        vx: number;
        vy: number;
        h: number;
        turnVel: number;
        bank: number;
        pitch: number;
        mode: "active" | "leaving" | "entering" | "hidden";
        timer: number;
        targetX: number;
        targetY: number;
        wanderLeft: number;
        perched: boolean;
        perchLeft: number;
        landing: Perch | null;
        exitX: number;
        exitY: number;
        flapLeft: number;
        glideLeft: number;
        wingClock: number;
        flapBoost: number;
        wingLift: number;
        flare: number;
        opacity: number;
        bodyRot: number;
        bodyVel: number;
        idleClock: number;
        bob: number;
        wingAlpha: number;
        foldAlpha: number;
        wingAngle: number;
        farAngle: number;
      };

      const agents: Agent[] = [];

      const pickWanderTarget = (a: Agent) => {
        const fx = Math.cos(a.h);
        const fy = Math.sin(a.h);
        // prefer waypoints ahead of the bird (within ~±70°) so it rarely has to U-turn
        for (let k = 0; k < 16; k++) {
          const tx = rand(a.cfg.range.x0, a.cfg.range.x1);
          const ty = rand(a.cfg.range.y0, a.cfg.range.y1);
          const dx = tx - a.x;
          const dy = ty - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 140 && (dx * fx + dy * fy) / dist > 0.34) {
            a.targetX = tx;
            a.targetY = ty;
            return;
          }
        }
        for (let k = 0; k < 10; k++) {
          const tx = rand(a.cfg.range.x0, a.cfg.range.x1);
          const ty = rand(a.cfg.range.y0, a.cfg.range.y1);
          if (Math.hypot(tx - a.x, ty - a.y) > 130) {
            a.targetX = tx;
            a.targetY = ty;
            return;
          }
        }
        a.targetX = rand(a.cfg.range.x0, a.cfg.range.x1);
        a.targetY = rand(a.cfg.range.y0, a.cfg.range.y1);
      };

      const startLeaving = (a: Agent) => {
        const toRight = a.x > (a.cfg.range.x0 + a.cfg.range.x1) / 2;
        a.mode = "leaving";
        a.exitX = toRight ? 1880 : -240;
        a.exitY = clamp(a.y + rand(-120, 120), a.cfg.range.y0, a.cfg.range.y1);
      };

      const enterScene = (a: Agent) => {
        const fromLeft = Math.random() < 0.5;
        a.x = fromLeft ? -190 : 1790;
        a.y = rand(a.cfg.range.y0 + 20, a.cfg.range.y1 - 20);
        a.h = (fromLeft ? rand(-10, 10) : 180 + rand(-10, 10)) * RAD;
        a.vx = Math.cos(a.h) * a.cfg.speed * 1.1;
        a.vy = Math.sin(a.h) * a.cfg.speed * 1.1;
        a.turnVel = 0;
        a.bank = 0;
        a.pitch = 0;
        a.mode = "entering";
        a.opacity = 0;
        a.perched = false;
        a.perchLeft = 0;
        a.landing = null;
        a.targetX = rand(a.cfg.range.x0 + 140, a.cfg.range.x1 - 140);
        a.targetY = rand(a.cfg.range.y0 + 20, a.cfg.range.y1 - 20);
        a.wanderLeft = rand(1.4, 2.6);
        a.flapLeft = rand(0.9, 1.5);
        a.glideLeft = 0;
        a.wingClock = 0;
        a.flapBoost = 0;
        a.flare = 0;
        a.wingLift = 0;
        a.facing = fromLeft ? 1 : -1;
        a.rollAngle = fromLeft ? 0 : Math.PI;
        a.rollVel = 0;
        a.wingAlpha = 1;
        a.foldAlpha = 0;
        a.bodyRot = 0;
        a.idleClock = 0;
      };

      gsap.utils.toArray<SVGGElement>(".hero-crow").forEach((el, i) => {
        const cfg = CROWS[i];
        if (!cfg) return;
        const agent: Agent = {
          cfg,
          el,
          flip: el.querySelector<SVGGElement>(".hero-crow-flip"),
          facing: 1,
          rollAngle: 0,
          rollVel: 0,
          body: el.querySelector<SVGGElement>(".hero-crow-body"),
          wings: Array.from(el.querySelectorAll<SVGGElement>(".hero-bird-wing")),
          folds: Array.from(el.querySelectorAll<SVGGElement>(".hero-crow-fold")),
          x: cfg.x,
          y: cfg.y,
          vx: 0,
          vy: 0,
          h: 0,
          turnVel: 0,
          bank: 0,
          pitch: 0,
          mode: cfg.present ? "active" : "hidden",
          timer: cfg.present ? rand(10, 20) : cfg.delay,
          targetX: cfg.x,
          targetY: cfg.y,
          wanderLeft: 0,
          perched: cfg.perched,
          perchLeft: cfg.perched ? rand(3, 8) : 0,
          landing: null,
          exitX: 0,
          exitY: 0,
          flapLeft: rand(0.8, 1.5),
          glideLeft: 0,
          wingClock: 0,
          flapBoost: 0,
          wingLift: 0,
          flare: 0,
          opacity: cfg.present ? cfg.opacity : 0,
          bodyRot: cfg.perched ? -16 : 0,
          bodyVel: 0,
          idleClock: 0,
          bob: 0,
          wingAlpha: cfg.perched ? 0 : 1,
          foldAlpha: cfg.perched ? 1 : 0,
          wingAngle: 8,
          farAngle: -4,
        };
        if (cfg.perched) {
          agent.h = 0;
          agent.facing = 1;
          agent.rollAngle = 0;
        } else {
          agent.h = rand(0, Math.PI * 2);
          agent.facing = Math.cos(agent.h) >= 0 ? 1 : -1;
          agent.rollAngle = agent.facing >= 0 ? 0 : Math.PI;
          agent.vx = Math.cos(agent.h) * cfg.speed;
          agent.vy = Math.sin(agent.h) * cfg.speed;
        }
        if (!cfg.present) {
          agent.x = -400;
          agent.y = -400;
        } else if (!cfg.perched) {
          pickWanderTarget(agent);
        }
        // wings pivot at the shoulder = bottom-right corner of their path box
        agent.wings.forEach((w) => gsap.set(w, { transformOrigin: "100% 100%" }));
        agents.push(agent);
      });

      const stepWings = (a: Agent, dt: number) => {
        if (a.flare > 0.45) {
          // flare: spread wide and hold high as an air brake
          a.wingAngle += (32 - a.wingAngle) * Math.min(1, dt * 10);
          a.farAngle += (22 - a.farAngle) * Math.min(1, dt * 10);
          a.wingLift = 0.25;
          return;
        }
        if (a.glideLeft > 0) {
          a.glideLeft -= dt;
          if (a.glideLeft <= 0) a.flapLeft = rand(0.65, 1.5);
          a.wingAngle += (9 + Math.sin(a.wingClock * 2.2) * 1.4 - a.wingAngle) * Math.min(1, dt * 9);
          a.farAngle += (-5 - a.farAngle) * Math.min(1, dt * 9);
          a.wingLift = 0.16;
          return;
        }
        a.flapLeft -= dt;
        if (a.flapBoost > 0) a.flapBoost -= dt;
        const dur = a.cfg.flap * (a.flapBoost > 0 ? 0.72 : 1) * (0.85 + 0.3 * (a.cfg.speed / 100));
        a.wingClock += dt;
        const phase = (a.wingClock / dur) * Math.PI * 2;
        const p = 0.5 - 0.5 * Math.cos(phase); // 0 = top of upstroke, 1 = bottom of downstroke
        a.wingAngle = -18 + 64 * p;
        a.farAngle = a.wingAngle - 12;
        a.wingLift = p;
        if (a.flapLeft <= 0) {
          a.glideLeft = rand(0.8, 2.0);
          a.wingClock = 0;
        }
      };

      const fly = (
        a: Agent,
        dt: number,
        gx: number,
        gy: number,
        opt: { speed: number; landing?: boolean; allowLeave?: boolean },
      ) => {
        const cfg = a.cfg;
        let dx = gx - a.x;
        let dy = gy - a.y;
        const d = Math.hypot(dx, dy) || 1;
        dx /= d;
        dy /= d;

        if (!opt.allowLeave && !opt.landing) {
          // separation + soft range bounds steer the heading, never teleport
          for (const o of agents) {
            if (o === a || o.mode === "hidden") continue;
            const ox = a.x - o.x;
            const oy = a.y - o.y;
            const od = Math.hypot(ox, oy);
            if (od > 0.01 && od < 135) {
              const w = (1 - od / 135) * 1.8;
              dx += (ox / od) * w;
              dy += (oy / od) * w;
            }
          }
          const pad = 70;
          const r = cfg.range;
          if (a.x < r.x0 + pad) dx += ((r.x0 + pad - a.x) / pad) * 1.6;
          if (a.x > r.x1 - pad) dx -= ((a.x - (r.x1 - pad)) / pad) * 1.6;
          if (a.y < r.y0 + pad) dy += ((r.y0 + pad - a.y) / pad) * 1.6;
          if (a.y > r.y1 - pad) dy -= ((a.y - (r.y1 - pad)) / pad) * 1.6;
        }

        // coordinated turn: angular velocity eases toward the goal direction
        const desiredH = Math.atan2(dy, dx);
        const err = wrapPi(desiredH - a.h);
        const spd = Math.max(24, Math.hypot(a.vx, a.vy));
        const maxTurn = cfg.turn * clamp((cfg.speed * opt.speed) / spd, 0.7, 1.35);
        const wantTurn = clamp(err * 3.2, -maxTurn, maxTurn);
        a.turnVel += (wantTurn - a.turnVel) * Math.min(1, dt * 5.5);
        a.h += a.turnVel * dt;
        const turnFrac = clamp(a.turnVel / Math.max(0.001, maxTurn), -1, 1);
        a.bank += (turnFrac * 17 - a.bank) * Math.min(1, dt * 6);

        // airspeed bleeds in a hard bank; flare scrubs it off for landing
        const targetSpd = cfg.speed * opt.speed * (1 - 0.2 * Math.abs(turnFrac));

        // vertical bias: flap bursts climb (pulsing with the downstroke), glides sink
        let yBias = 4 - 26 * a.wingLift;
        if (a.flare > 0.45) yBias = 14;
        else if (a.glideLeft > 0) yBias = 15;

        const targetVx = Math.cos(a.h) * targetSpd;
        const targetVy = Math.sin(a.h) * targetSpd + yBias;
        const k = 1 - Math.exp(-dt / (opt.landing ? 0.34 : 0.52));
        a.vx += (targetVx - a.vx) * k;
        a.vy += (targetVy - a.vy) * k;
        a.x += a.vx * dt;
        a.y += a.vy * dt;

        // visual pitch follows the real velocity vector
        const vh = Math.atan2(a.vy, a.vx);
        const folded = Math.atan2(Math.sin(vh), Math.abs(Math.cos(vh))) / RAD;
        let targetPitch = clamp(folded * 0.8 + a.bank * 0.55 * a.facing, -42, 42);
        if (a.flare > 0.45) targetPitch = 20;
        a.pitch += (targetPitch - a.pitch) * Math.min(1, dt * 7);
      };

      let lastTick = performance.now();
      const tickCrows = () => {
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0, (now - lastTick) / 1000));
        lastTick = now;
        if (dt <= 0) return;

        for (const a of agents) {
          const { cfg } = a;

          if (a.mode === "hidden") {
            a.timer -= dt;
            if (a.timer <= 0) enterScene(a);
            continue;
          }

          if (a.mode === "active") {
            a.timer -= dt;
            if (a.timer <= 0 && !a.landing) startLeaving(a);
          }

          if (a.perched) {
            a.perchLeft -= dt;
            if (a.perchLeft <= 0) {
              if (a.mode === "leaving") {
                const toRight = a.x > (cfg.range.x0 + cfg.range.x1) / 2;
                a.exitX = toRight ? 1880 : -240;
                a.exitY = clamp(a.y - 120 + rand(-40, 40), cfg.range.y0, cfg.range.y1);
              }
              a.perched = false;
              a.landing = null;
              a.h = (a.facing >= 0 ? rand(-16, 16) : 180 + rand(-16, 16)) * RAD;
              const boost = cfg.speed * 0.6;
              a.vx = Math.cos(a.h) * boost;
              a.vy = Math.sin(a.h) * boost - 28;
              a.turnVel = 0;
              a.flapBoost = 0.6;
              a.flapLeft = rand(1.0, 1.5);
              a.glideLeft = 0;
              a.wingClock = 0;
              a.wanderLeft = 0;
              a.flare = 0;
            }
            a.wingAngle = 58;
            a.farAngle = 50;
            a.wingLift = 0;
            continue;
          }

          // landing approach: slow down, flare, touch, settle
          if (a.landing) {
            const [tx, ty] = a.landing;
            const distL = Math.hypot(tx - a.x, ty - a.y);
            if (distL < 10) {
              a.x = tx;
              a.y = ty;
              a.vx = 0;
              a.vy = 0;
              a.perched = true;
              a.landing = null;
              a.perchLeft = rand(6, 14);
              a.turnVel = 0;
              a.bank = 0;
              a.flare = 0;
              a.bodyVel = -110;
              continue;
            }
            a.flare += ((distL < 78 ? 1 : 0) - a.flare) * Math.min(1, dt * 5);
            stepWings(a, dt);
            fly(a, dt, tx, ty, { speed: 0.78 - 0.48 * a.flare, landing: true });
            continue;
          }

          // occasionally drop down to perch in the camphor
          if (cfg.perch && a.mode === "active" && a.timer > 7 && Math.random() < dt * 0.028) {
            const near = perchSpots.filter((p) => Math.hypot(p[0] - a.x, p[1] - a.y) < 780);
            if (near.length) {
              a.landing = near[Math.floor(Math.random() * near.length)];
              continue;
            }
          }

          stepWings(a, dt);

          if (a.mode === "leaving") {
            const distExit = Math.hypot(a.exitX - a.x, a.exitY - a.y);
            fly(a, dt, a.exitX, a.exitY, { speed: 1.16, allowLeave: true });
            if (a.x < -180 || a.x > 1780 || distExit < 40) {
              a.mode = "hidden";
              a.timer = rand(12, 26);
              a.opacity = 0;
              a.x = -400;
              a.y = -400;
              a.vx = 0;
              a.vy = 0;
            }
            continue;
          }

          // active wander
          a.wanderLeft -= dt;
          if (a.wanderLeft <= 0 || Math.hypot(a.targetX - a.x, a.targetY - a.y) < 55) {
            pickWanderTarget(a);
            a.wanderLeft = rand(1.4, 3.2);
          }
          fly(a, dt, a.targetX, a.targetY, { speed: 1 });

          if (a.mode === "entering" && a.x > cfg.range.x0 - 10 && a.x < cfg.range.x1 + 10) {
            a.mode = "active";
            a.timer = rand(10, 22);
            a.wanderLeft = 0;
          }
        }

        for (const a of agents) {
          const { cfg } = a;
          let targetOpacity = 0;
          if (a.mode === "active") {
            targetOpacity = cfg.opacity;
          } else if (a.mode === "entering") {
            const fromEdge = a.x < 800 ? a.x + 190 : 1810 - a.x;
            targetOpacity = cfg.opacity * clamp(fromEdge / 160, 0, 1);
          } else if (a.mode === "leaving") {
            targetOpacity = cfg.opacity * clamp((Math.hypot(a.exitX - a.x, a.exitY - a.y) - 60) / 170, 0, 1);
          }
          a.opacity += (targetOpacity - a.opacity) * Math.min(1, dt * 6);

          const wantPerched = a.perched;
          // only turn over near a vertical heading, then roll smoothly (no instant flip)
          const headingFacing = Math.cos(a.h) >= 0 ? 1 : -1;
          if (headingFacing !== a.facing && Math.abs(Math.cos(a.h)) < 0.45) {
            a.facing = headingFacing;
          }
          const baseRoll = a.facing >= 0 ? 0 : Math.PI;
          const targetRoll = baseRoll + Math.round((a.rollAngle - baseRoll) / (Math.PI * 2)) * Math.PI * 2;
          const rollDiff = targetRoll - a.rollAngle;
          if (!wantPerched) {
            // critically damped spring: ~0.6 s roll around the bird's vertical axis
            a.rollVel += (rollDiff * 56 - a.rollVel * 15) * dt;
            a.rollAngle += a.rollVel * dt;
          } else if (Math.abs(rollDiff) > 0.001) {
            a.rollVel = 0;
            a.rollAngle += rollDiff * Math.min(1, dt * 12);
          }

          // body attitude: damped spring settles onto the perch, gentle idle sway
          if (wantPerched) {
            a.idleClock += dt;
            const targetRot = -16 + Math.sin(a.idleClock * 1.7) * 2.4;
            a.bodyVel += ((targetRot - a.bodyRot) * 70 - a.bodyVel * 10) * dt;
            a.bodyRot += a.bodyVel * dt;
          } else {
            a.idleClock = 0;
            a.bodyVel += ((0 - a.bodyRot) * 55 - a.bodyVel * 11) * dt;
            a.bodyRot += a.bodyVel * dt;
          }

          // reaction bob: body lifts on the downstroke, drops on the upstroke
          const targetBob =
            !wantPerched && a.glideLeft <= 0 && a.flare < 0.45 ? -(a.wingLift - 0.45) * 1.6 : 0;
          a.bob += (targetBob - a.bob) * Math.min(1, dt * 14);

          a.foldAlpha += ((wantPerched ? 1 : 0) - a.foldAlpha) * Math.min(1, dt * 9);
          a.wingAlpha += ((wantPerched ? 0 : 1) - a.wingAlpha) * Math.min(1, dt * 9);

          gsap.set(a.el, {
            x: a.x - cfg.x,
            y: a.y - cfg.y,
            rotation: wantPerched ? 0 : a.pitch,
            autoAlpha: a.opacity,
          });
          if (a.flip) gsap.set(a.flip, { scaleX: Math.cos(a.rollAngle) });
          if (a.body) gsap.set(a.body, { rotation: a.bodyRot, y: a.bob });
          if (a.wings[0]) gsap.set(a.wings[0], { rotation: a.farAngle, autoAlpha: a.wingAlpha });
          if (a.wings[1]) gsap.set(a.wings[1], { rotation: a.wingAngle, autoAlpha: a.wingAlpha });
          if (a.folds.length) gsap.set(a.folds, { autoAlpha: a.foldAlpha });
        }
      };

      gsap.ticker.add(tickCrows);
      stopCrows = () => gsap.ticker.remove(tickCrows);

      gsap.utils.toArray<SVGGElement>(".hero-flutter").forEach((el, i) => {
        const dir = i % 2 === 0 ? 1 : -1;
        gsap.to(el, {
          x: 24 * dir,
          y: -16 - i * 4,
          rotation: 9 * dir,
          duration: 2.7 + i * 0.6,
          yoyo: true,
          repeat: -1,
          ease: "sine.inOut",
          transformOrigin: "50% 50%",
        });
        gsap.to(el, {
          scaleX: 0.64,
          duration: 0.17,
          yoyo: true,
          repeat: -1,
          ease: "sine.inOut",
          transformOrigin: "50% 50%",
        });
      });

      gsap.utils.toArray<SVGGElement>(".hero-puff-eyes").forEach((el, i) => {
        gsap.set(el, { transformOrigin: "50% 50%" });
        gsap
          .timeline({ repeat: -1, repeatDelay: 4.2 + i * 1.6, delay: 1 + i * 1.3 })
          .to(el, { scaleY: 0.08, duration: 0.08, ease: "power2.in" })
          .to(el, { scaleY: 1, duration: 0.14, ease: "power2.out" });
      });

      ScrollTrigger.refresh();
    }, root);

    return () => {
      stopCrows?.();
      if (pointerHandler) window.removeEventListener("pointermove", pointerHandler);
      ctx.revert();
    };
  }, []);

  return (
    <section ref={sectionRef} className="relative isolate">
      {/* Without JavaScript the GSAP entrance never runs — show the copy as-is. */}
      <noscript>
        <style>{`.hero-line{transform:none!important}.hero-fade{opacity:1!important;transform:none!important}`}</style>
      </noscript>

      <div className="hero-track">
        <div className="hero-stage">
          <HeroArt />

          <div data-hero-copy className="shell relative z-10 pb-28 pt-28 text-[#f4f7f4] sm:pb-32">
            <p
              data-hero-eyebrow
              className="hero-fade text-sm font-medium tracking-wide text-[#f4f7f4] [text-shadow:0_2px_22px_rgba(8,20,15,0.55),0_1px_3px_rgba(8,20,15,0.45)]"
            >
              {copy.hero.eyebrow}
            </p>
            <h1 className="hero-title mt-4 text-[#f4f7f4] [text-shadow:0_2px_24px_rgba(8,20,15,0.55),0_1px_3px_rgba(8,20,15,0.45)]">
              {copy.hero.headline.map((line) => (
                <span key={line.text} className="rise-mask">
                  <span data-hero-line className="hero-line">
                    {line.text}
                  </span>
                </span>
              ))}
            </h1>
            <p
              data-hero-hint
              className="hero-fade mt-8 inline-flex items-center gap-3 text-xs font-medium uppercase tracking-[0.24em] text-[#f4f7f4]/90 [text-shadow:0_1px_12px_rgba(8,20,15,0.6)]"
            >
              {copy.hero.scroll}
              <span className="hero-scroll-line" aria-hidden />
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

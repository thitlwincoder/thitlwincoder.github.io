"use client";

export type HeroScene = { camX: number; trainX: number };

let scene: HeroScene = { camX: 0, trainX: 1120 };
const listeners = new Set<(s: HeroScene) => void>();

export function setHeroScene(camX: number, trainX: number) {
  if (Math.abs(scene.camX - camX) < 0.01 && Math.abs(scene.trainX - trainX) < 0.01) return;
  scene = { camX, trainX };
  listeners.forEach((cb) => cb(scene));
}

export function getHeroScene(): HeroScene {
  return scene;
}

export function subscribeHeroScene(cb: (s: HeroScene) => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

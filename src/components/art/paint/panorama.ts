import type { Ctx } from "./engine";
import {
  paintFieldFar,
  paintFieldHamlet,
  paintFieldMid,
  paintFieldNear,
  paintSeaCliffs,
  paintSeaIslands,
  paintSeaRidge,
  paintSeaWater,
} from "./regions";

/* ------------------------------------------------------------------ */
/*  One continuous 2D parallax panorama (Fields → Sea, no scene fade)  */
/* ------------------------------------------------------------------ */

const RIDE_W = 6000;
const VIEW_W = 1600;
const HALF = 160;

export type PanoramaStrip = {
  key: string;
  w: number;
  h: number;
  y: number;
  f: number;
  drift?: number;
  paint: (ctx: Ctx) => void;
};

const panW = (f: number) => Math.ceil(VIEW_W + RIDE_W * f + 80);
/** Canvas x where the fields → coast transition sits for this parallax factor. */
const txFor = (f: number) => 0.55 * RIDE_W * f + VIEW_W / 2;
/** Source widths of the old region layers these painters draw into. */
const fieldSrcW = (f: number) => Math.ceil(VIEW_W + 3320 * f);
const seaSrcW = (f: number) => Math.ceil(VIEW_W + 4320 * f);

type SourceOpts = {
  srcW: number;
  srcH: number;
  paint: (ctx: Ctx) => void;
  dx: number;
  dy: number;
  tx: number;
  side: "left" | "right";
};

/** Paint a legacy layer into a temp canvas, mask its horizontal edge, then composite 1:1. */
function paintMasked(ctx: Ctx, o: SourceOpts) {
  const k = ctx.getTransform().a || 1;
  const tmp = document.createElement("canvas");
  tmp.width = Math.max(1, Math.ceil(o.srcW * k));
  tmp.height = Math.max(1, Math.ceil(o.srcH * k));
  const tg = tmp.getContext("2d");
  if (!tg) return;
  tg.setTransform(k, 0, 0, k, 0, 0);
  o.paint(tg);
  const x0 = o.tx - HALF - o.dx;
  const x1 = o.tx + HALF - o.dx;
  const g = tg.createLinearGradient(x0, 0, x1, 0);
  if (o.side === "left") {
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
  } else {
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,1)");
  }
  tg.globalCompositeOperation = "destination-in";
  tg.fillStyle = g;
  tg.fillRect(0, 0, o.srcW, o.srcH);
  tg.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.drawImage(tmp, o.dx, o.dy, o.srcW, o.srcH);
  ctx.restore();
}

export const PANORAMA_STRIPS: PanoramaStrip[] = [
  {
    key: "far",
    w: panW(0.16),
    h: 330,
    y: 370,
    f: 0.16,
    paint: (ctx) => {
      const tx = txFor(0.16);
      const W = panW(0.16);
      paintMasked(ctx, {
        srcW: fieldSrcW(0.16),
        srcH: 300,
        paint: paintFieldFar,
        dx: 0,
        dy: 30,
        tx,
        side: "left",
      });
      paintMasked(ctx, {
        srcW: seaSrcW(0.14),
        srcH: 200,
        paint: paintSeaIslands,
        dx: Math.max(0, W - seaSrcW(0.14) - 40),
        dy: 0,
        tx,
        side: "right",
      });
    },
  },
  {
    key: "water",
    w: panW(0.2),
    h: 176,
    y: 532,
    f: 0.2,
    drift: 0.6,
    paint: (ctx) => {
      // The sea starts a touch later than the land fades, so no water peeks in the fields.
      const tx = txFor(0.2) + 160;
      const W = panW(0.2);
      paintMasked(ctx, {
        srcW: seaSrcW(0.2),
        srcH: 176,
        paint: paintSeaWater,
        dx: W - seaSrcW(0.2),
        dy: 0,
        tx,
        side: "right",
      });
    },
  },
  {
    key: "hamlet",
    w: panW(0.21),
    h: 330,
    y: 370,
    f: 0.21,
    paint: (ctx) => {
      const tx = txFor(0.21);
      paintMasked(ctx, {
        srcW: fieldSrcW(0.21),
        srcH: 310,
        paint: paintFieldHamlet,
        dx: 0,
        dy: 20,
        tx,
        side: "left",
      });
    },
  },
  {
    key: "mid",
    w: panW(0.26),
    h: 370,
    y: 340,
    f: 0.26,
    paint: (ctx) => {
      const tx = txFor(0.26);
      const W = panW(0.26);
      paintMasked(ctx, {
        srcW: fieldSrcW(0.26),
        srcH: 320,
        paint: paintFieldMid,
        dx: 0,
        dy: 40,
        tx,
        side: "left",
      });
      paintMasked(ctx, {
        srcW: seaSrcW(0.32),
        srcH: 370,
        paint: paintSeaCliffs,
        dx: W - seaSrcW(0.32),
        dy: 0,
        tx,
        side: "right",
      });
    },
  },
  {
    key: "near",
    w: panW(0.36),
    h: 380,
    y: 330,
    f: 0.36,
    paint: (ctx) => {
      const tx = txFor(0.36);
      const W = panW(0.36);
      paintMasked(ctx, {
        srcW: fieldSrcW(0.36),
        srcH: 340,
        paint: paintFieldNear,
        dx: 0,
        dy: 30,
        tx,
        side: "left",
      });
      paintMasked(ctx, {
        srcW: seaSrcW(0.42),
        srcH: 380,
        paint: paintSeaRidge,
        dx: W - seaSrcW(0.42),
        dy: 0,
        tx,
        side: "right",
      });
    },
  },
];

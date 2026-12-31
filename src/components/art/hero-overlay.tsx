export type CrowConfig = {
  x: number;
  y: number;
  s: number;
  opacity: number;
  present: boolean;
  perched: boolean;
  perch: boolean;
  speed: number;
  turn: number;
  flap: number;
  delay: number;
  range: { x0: number; x1: number; y0: number; y1: number };
};

/* Five independent crows at two depths. Two start perched, two are aloft and
   one arrives later; each wanders its own range, leaves for a while, and
   returns — the sky and the camphor are sometimes empty. */
export const CROWS: CrowConfig[] = [
  {
    x: 1047, y: 332, s: 0.34, opacity: 1, present: true, perched: true, perch: true,
    speed: 105, turn: 1.5, flap: 0.19, delay: 0, range: { x0: 420, x1: 1560, y0: 160, y1: 450 },
  },
  {
    x: 1227, y: 178, s: 0.38, opacity: 1, present: true, perched: true, perch: true,
    speed: 95, turn: 1.35, flap: 0.21, delay: 0, range: { x0: 340, x1: 1600, y0: 156, y1: 380 },
  },
  {
    x: 870, y: 186, s: 0.32, opacity: 1, present: true, perched: false, perch: true,
    speed: 122, turn: 1.6, flap: 0.18, delay: 0, range: { x0: 300, x1: 1620, y0: 160, y1: 430 },
  },
  {
    x: 640, y: 170, s: 0.2, opacity: 0.85, present: true, perched: false, perch: false,
    speed: 92, turn: 1.05, flap: 0.17, delay: 0, range: { x0: -140, x1: 1740, y0: 150, y1: 320 },
  },
  {
    x: 1700, y: 230, s: 0.16, opacity: 0.8, present: false, perched: false, perch: false,
    speed: 78, turn: 0.95, flap: 0.15, delay: 9, range: { x0: -160, x1: 1780, y0: 152, y1: 340 },
  },
];

/* Landing places along the top-left silhouette of the camphor canopy. */
export const CROW_PERCHES: [number, number][] = [
  [1047, 332],
  [1107, 246],
  [1227, 178],
  [1371, 220],
  [1010, 372],
];

function Puff({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="16" rx="17" ry="4" fill="#1a2e22" opacity="0.32" />
      <circle cx="-8" cy="5" r="10" fill="#4a6a3d" />
      <circle cx="8" cy="6" r="9.5" fill="#557848" />
      <circle cx="0" cy="-3" r="12.5" fill="#628c50" />
      <circle cx="-4" cy="-8" r="5.5" fill="#8fb56a" opacity="0.85" />
      <path d="M2 -15 C5 -23 12 -26 19 -24 C16 -17 10 -13 3 -13 Z" fill="#79aa58" />
      <path d="M0 -15 C-3 -22 -9 -26 -15 -24 C-11 -18 -5 -14 0 -13 Z" fill="#93bd6e" />
      <g className="hero-puff-eyes">
        <circle cx="-4.4" cy="-2" r="2.7" fill="#fbf7e6" />
        <circle cx="4.4" cy="-2" r="2.7" fill="#fbf7e6" />
        <circle cx="-3.8" cy="-1.8" r="1.2" fill="#1b2420" />
        <circle cx="5" cy="-1.8" r="1.2" fill="#1b2420" />
      </g>
    </g>
  );
}

function Flutter({ x, y, s = 1, tone = "#f2d27a" }: { x: number; y: number; s?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="hero-flutter">
        <path d="M0 0 C-9 -12 -20 -10 -20 0 C-20 9 -9 11 0 0 Z" fill={tone} />
        <path d="M0 0 C9 -12 20 -10 20 0 C20 9 9 11 0 0 Z" fill={tone} opacity="0.85" />
        <path d="M0 -1 C-6 2 -8 8 -3 9 M0 -1 C6 2 8 8 3 9" stroke="#5c4a36" strokeWidth="1.6" fill="none" />
        <ellipse cx="0" cy="0" rx="1.8" ry="6" fill="#3f3327" />
      </g>
    </g>
  );
}

/**
 * Anime-style crow: charcoal plumage with a blue-violet sheen, heavy grey
 * beak, amber eye and a fan tail. Both wings pivot at their bottom-right
 * corner (the shoulder); the static upstroke is the default pose. When
 * perched (GSAP), the wings fade out and a folded-wing patch takes over.
 */
function Crow({
  x,
  y,
  s = 1,
  perched = false,
  opacity = 1,
}: {
  x: number;
  y: number;
  s?: number;
  perched?: boolean;
  opacity?: number;
}) {
  const wingOpacity = perched ? 0 : 1;
  const foldOpacity = perched ? 1 : 0;
  return (
    <g className="hero-crow" style={{ opacity }}>
      <g className="hero-crow-flip">
        <g transform={`translate(${x} ${y}) scale(${s})`}>
          <g className="hero-crow-body" transform={perched ? "rotate(-16)" : undefined}>
          {/* far wing, spread slightly apart */}
          <g transform="translate(1 -2) rotate(-16)">
            <g className="hero-bird-wing hero-bird-wing--far" opacity={wingOpacity}>
              <path
                d="M 0 0 C -3 -11, -9 -23, -27 -36 C -26 -29, -24 -24, -26 -21 C -21 -17, -19 -12, -21 -9 C -16 -7, -13 -3, -12 -1 C -8 -0.2, -3 -0.2, 0 0 Z"
                fill="#1c2227"
                stroke="#11161a"
                strokeWidth="0.7"
                strokeOpacity="0.6"
              />
            </g>
          </g>
          {/* fan tail */}
          <path
            d="M -14 0 L -44 -9 C -48 -6, -49 -2, -48 1 C -49 4, -47 8, -44 10 L -14 4 Z"
            fill="#1d2328"
            stroke="#11161a"
            strokeWidth="0.7"
            strokeOpacity="0.55"
          />
          <path d="M -20 2 L -45 -2 M -20 3 L -46 3 M -20 4 L -45 8" stroke="#394652" strokeWidth="0.8" strokeOpacity="0.6" />
          {/* body */}
          <path
            d="M -16 2 C -12 -7, 2 -12, 14 -10 C 21 -9, 26 -4, 27 1 C 24 7, 13 11, 2 10 C -8 9, -13 6, -16 2 Z"
            fill="#222930"
            stroke="#11161a"
            strokeWidth="0.7"
            strokeOpacity="0.55"
          />
          {/* blue-violet sheen on the back and breast */}
          <path d="M -10 -3 C -3 -9, 8 -10, 17 -7 C 8 -7, -3 -5, -10 -3 Z" fill="#4b5d72" opacity="0.7" />
          <path d="M -10 6 C 0 9, 12 8, 21 3 C 12 5, 0 6, -10 6 Z" fill="#33414f" opacity="0.75" />
          {/* folded wing (perched only) */}
          <path
            className="hero-crow-fold"
            d="M -10 -4 C -4 -10, 8 -10, 18 -6 C 9 -2, -2 2, -14 5 C -9 2, -8 0, -10 -4 Z"
            fill="#1b2227"
            stroke="#11161a"
            strokeWidth="0.7"
            strokeOpacity="0.5"
            opacity={foldOpacity}
          />
          <path
            className="hero-crow-fold"
            d="M -4 -4 C 2 -6, 9 -6, 14 -4 M -7 -1 C -1 -2, 5 -2, 9 -1"
            stroke="#44525f"
            strokeWidth="0.8"
            strokeOpacity="0.6"
            fill="none"
            opacity={foldOpacity}
          />
          {/* head + throat feathers */}
          <circle cx="22" cy="-4" r="7.2" fill="#222930" stroke="#11161a" strokeWidth="0.7" strokeOpacity="0.55" />
          <path d="M 15 1 C 18 4, 24 5, 28 2 C 24 1, 19 0, 15 1 Z" fill="#1a2025" opacity="0.9" />
          {/* amber eye */}
          <circle cx="25" cy="-5.4" r="1.9" fill="#f2d27c" />
          <circle cx="25.5" cy="-5.4" r="0.95" fill="#161a1d" />
          {/* heavy grey beak */}
          <path d="M 27 -5 L 42 -2 C 43 -1, 42 0, 40 1 L 27 2 Z" fill="#5c636a" stroke="#2b3035" strokeWidth="0.6" />
          <path d="M 29 -3.6 L 39 -1.6" stroke="#9aa3ab" strokeWidth="0.8" opacity="0.8" />
          {/* near wing on top */}
          <g transform="translate(2 -3)">
            <g className="hero-bird-wing" opacity={wingOpacity}>
              <path
                d="M 0 0 C -2 -14, -12 -28, -34 -44 C -33 -36, -31 -30, -34 -26 C -28 -22, -26 -16, -28 -12 C -22 -10, -18 -6, -17 -1 C -12 -0.2, -4 -0.2, 0 0 Z"
                fill="#252d34"
                stroke="#11161a"
                strokeWidth="0.7"
                strokeOpacity="0.55"
              />
              <path d="M -4 -5 C -10 -15, -19 -27, -29 -37 C -24 -26, -16 -14, -9 -5 Z" fill="#485a6d" opacity="0.7" />
              <path d="M -34 -44 C -28 -36, -22 -27, -18 -20 C -23 -27, -29 -36, -34 -44 Z" fill="#141a1f" opacity="0.85" />
            </g>
          </g>
          </g>
        </g>
      </g>
    </g>
  );
}

/**
 * Moving pieces above the painted hero. GSAP takes over transforms of
 * `.hero-crow`, `.hero-flutter` and `.hero-puff-eyes`; the coordinates below
 * are the static fallback (reduced motion / before JS hydrates).
 */
export function HeroOverlay({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="none"
      className={`absolute inset-0 h-full w-full ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <g className="hero-layer hero-layer-far">
        <g className="hero-crows">
          {CROWS.map((c, i) => (
            <Crow key={i} x={c.x} y={c.y} s={c.s} perched={c.perched} opacity={c.present ? c.opacity : 0} />
          ))}
        </g>
      </g>

      <g className="hero-layer hero-layer-near">
        <Puff x={1120} y={828} s={0.95} />
        <Puff x={1330} y={834} s={1.05} />
        <Puff x={1380} y={840} s={0.72} />

        <Flutter x={960} y={724} s={1.05} tone="#f6d879" />
        <Flutter x={1060} y={652} s={0.8} tone="#fff4dc" />
      </g>
    </svg>
  );
}

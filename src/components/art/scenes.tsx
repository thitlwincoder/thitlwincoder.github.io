export type SceneProps = { className?: string };

/* ------------------------------------------------------------------ */
/*  Shared summer helpers                                              */
/* ------------------------------------------------------------------ */

/** A towering Totoro-summer cumulus: bright cream puffs, lavender shade, crisp highlights. */
export function Cloud({ x, y, s = 1, o = 1 }: { x: number; y: number; s?: number; o?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
      <ellipse cx="4" cy="60" rx="150" ry="16" fill="#9db9d1" opacity="0.28" />
      {/* unified cream body so the silhouette reads as one cloud */}
      <g fill="#fbf9f1">
        <circle cx="-112" cy="22" r="52" />
        <circle cx="-58" cy="-14" r="74" />
        <circle cx="16" cy="-42" r="88" />
        <circle cx="92" cy="-12" r="72" />
        <circle cx="142" cy="24" r="46" />
        <ellipse cx="4" cy="40" rx="170" ry="34" />
      </g>
      {/* cool underside bands */}
      <ellipse cx="-10" cy="57" rx="140" ry="17" fill="#c6d6e3" opacity="0.85" />
      <ellipse cx="90" cy="32" rx="56" ry="20" fill="#d2dee9" opacity="0.8" />
      <ellipse cx="-86" cy="36" rx="44" ry="17" fill="#d8e2ea" opacity="0.7" />
      {/* bright sunlit crown */}
      <g fill="#ffffff">
        <circle cx="-34" cy="-52" r="42" opacity="0.95" />
        <circle cx="48" cy="-64" r="46" opacity="0.95" />
        <circle cx="108" cy="-30" r="28" opacity="0.85" />
        <circle cx="-96" cy="-6" r="22" opacity="0.8" />
      </g>
    </g>
  );
}

/** A fluffy camphor-like tree (trunk base at 0,0). Names must stay in sync with scenes. */
function SummerTree({
  x,
  y,
  s = 1,
  sway = true,
  id = "st",
}: {
  x: number;
  y: number;
  s?: number;
  sway?: boolean;
  id?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <defs>
        <linearGradient id={`${id}-trunk`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7a5a40" />
          <stop offset="100%" stopColor="#4f3828" />
        </linearGradient>
        <linearGradient id={`${id}-canopy`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6da86b" />
          <stop offset="100%" stopColor="#356b4a" />
        </linearGradient>
      </defs>
      <ellipse cx="4" cy="8" rx="112" ry="17" fill="#1c3d2a" opacity="0.4" />
      <path
        d="M-14 4 C-7 -46 -17 -96 -8 -146 L14 -146 C9 -96 19 -46 15 4 Z"
        fill={`url(#${id}-trunk)`}
      />
      <path
        d="M-6 -112 C-42 -136 -74 -148 -102 -152 M8 -124 C38 -146 68 -156 96 -160"
        stroke="#5d4532"
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
      />
      <g className={sway ? "art-sway" : undefined}>
        <ellipse cx="-104" cy="-164" rx="96" ry="76" fill="#2f6244" />
        <ellipse cx="102" cy="-170" rx="102" ry="80" fill="#397251" />
        <ellipse cx="0" cy="-214" rx="132" ry="98" fill={`url(#${id}-canopy)`} />
        <ellipse cx="-52" cy="-248" rx="78" ry="52" fill="#8cbd7b" opacity="0.92" />
        <ellipse cx="62" cy="-238" rx="68" ry="48" fill="#7cb172" opacity="0.9" />
        <ellipse cx="-138" cy="-132" rx="54" ry="44" fill="#3a7150" />
        <ellipse cx="142" cy="-138" rx="58" ry="46" fill="#2d6043" />
        <ellipse cx="-88" cy="-196" rx="38" ry="28" fill="#5b9463" opacity="0.75" />
        <circle cx="-168" cy="-190" r="28" fill="#3f7854" />
        <circle cx="172" cy="-204" r="26" fill="#346a4a" />
        <circle cx="-176" cy="-218" r="14" fill="#9ac784" opacity="0.8" />
        <circle cx="120" cy="-272" r="16" fill="#a4ce8b" opacity="0.75" />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------------ */
/*  Hero — Summer Hill (layered for pointer + scroll parallax)         */
/* ------------------------------------------------------------------ */

const HERO_TRACK_D = "M-160 760 C20 730 300 712 640 694 C900 678 1160 664 1760 636";

function HeroSceneBody() {
  return (
    <>
      <defs>
        <linearGradient id="hs2-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2f74b8" />
          <stop offset="34%" stopColor="#6faddc" />
          <stop offset="62%" stopColor="#b3d6e6" />
          <stop offset="82%" stopColor="#e6ebda" />
          <stop offset="100%" stopColor="#f4e2bd" />
        </linearGradient>
        <radialGradient id="hs2-sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#fffbe8" stopOpacity="1" />
          <stop offset="40%" stopColor="#ffe9b5" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#ffe9b5" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hs2-hillA" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b3d697" />
          <stop offset="45%" stopColor="#78ad72" />
          <stop offset="100%" stopColor="#4a8659" />
        </linearGradient>
        <linearGradient id="hs2-hillB" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#86b772" />
          <stop offset="50%" stopColor="#55925e" />
          <stop offset="100%" stopColor="#2f6547" />
        </linearGradient>
        <linearGradient id="hs2-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5f9f5c" />
          <stop offset="100%" stopColor="#1f4f3a" />
        </linearGradient>
      </defs>

      <rect x="-30" y="-30" width="1660" height="960" fill="url(#hs2-sky)" />
      <circle cx="300" cy="214" r="330" fill="url(#hs2-sun)" />
      <circle cx="300" cy="214" r="40" fill="#fffbe9" opacity="0.95" />

      {/* clouds */}
      <Cloud x={1130} y={208} s={1.28} o={0.95} />
      <Cloud x={1480} y={300} s={0.52} o={0.9} />
      <Cloud x={640} y={150} s={0.8} o={0.92} />
      <Cloud x={250} y={200} s={0.58} o={0.9} />
      <Cloud x={980} y={118} s={0.4} o={0.85} />
      <Cloud x={520} y={250} s={0.36} o={0.8} />

      {/* horizon hills and forest line */}
      <path d="M-30 520 L120 474 L260 498 L420 452 L560 486 L720 466 L880 492 L1060 456 L1220 480 L1390 450 L1630 486 L1630 600 L-30 600 Z" fill="#9db9d8" opacity="0.85" />
      <path d="M-30 556 L110 512 L260 530 L420 498 L590 526 L770 506 L940 532 L1120 504 L1300 522 L1480 502 L1630 520 L1630 620 L-30 620 Z" fill="#88abc4" opacity="0.9" />
      <path d="M-30 566 Q200 548 420 572 Q640 590 860 566 Q1080 546 1280 570 Q1460 586 1630 558 L1630 640 L-30 640 Z" fill="#568a81" />

      {/* hills */}
      <path d="M-40 632 Q140 552 350 562 Q560 582 770 612 Q960 604 1120 580 L1120 940 L-40 940 Z" fill="url(#hs2-hillA)" />
      <path d="M440 940 L520 712 Q850 680 1260 658 Q1460 646 1700 636 L1700 940 Z" fill="url(#hs2-hillB)" />
      <SummerTree x={1400} y={616} s={1.38} id="hs2-tree" />

      {/* empty station (local coords shifted +280) */}
      <g transform="translate(420 0)">
        <path d="M534 663 L968 635 L968 665 L534 693 Z" fill="#d6c3a1" />
        <path d="M534 663 L968 635" stroke="#fff2d4" strokeWidth="2.5" fill="none" opacity="0.8" />
        <rect x="626" y="584" width="148" height="74" fill="#4d392a" />
        <rect x="634" y="590" width="132" height="64" fill="#5f4832" />
        <circle cx="700" cy="617" r="10" fill="#ffd58a" opacity="0.75" />
        <path d="M600 584 L700 548 L802 584 L796 592 L700 560 L606 592 Z" fill="#46555c" />
        <path d="M606 583 L700 549 L796 583" stroke="#a9bcc3" strokeWidth="2" fill="none" opacity="0.6" />
        <rect x="806" y="622" width="68" height="5" fill="#8d6746" />
        <rect x="806" y="613" width="68" height="4" fill="#9b7450" />
        <rect x="806" y="604" width="68" height="4" fill="#9b7450" />
        <rect x="808" y="605" width="4" height="24" fill="#6d5138" />
        <rect x="868" y="605" width="4" height="24" fill="#6d5138" />
        <rect x="886" y="592" width="70" height="24" fill="#f4e9cf" stroke="#6d5138" strokeWidth="2.4" />
        <circle cx="921" cy="604" r="7" fill="#3f7c52" />
        <rect x="562" y="640" width="14" height="20" fill="#f7d48a" stroke="#4f4438" strokeWidth="2" />
        <rect x="566" y="556" width="4" height="88" fill="#4f4438" />
      </g>

      {/* railway */}
      <path d={HERO_TRACK_D} stroke="#c6b396" strokeWidth="20" fill="none" strokeLinecap="round" />
      <path d={HERO_TRACK_D} stroke="#d9c8a8" strokeWidth="14" fill="none" strokeLinecap="round" />
      <path d={HERO_TRACK_D} stroke="#56504a" strokeWidth="2.4" fill="none" transform="translate(0 -6)" />
      <path d={HERO_TRACK_D} stroke="#56504a" strokeWidth="2.4" fill="none" transform="translate(0 6)" />

      {/* foreground meadow */}
      <path d="M-40 802 Q170 766 420 766 Q680 780 930 822 Q1190 850 1430 848 Q1540 840 1640 822 L1640 940 L-40 940 Z" fill="url(#hs2-front)" />
      <path d="M-40 802 Q170 766 420 766 Q680 780 930 822 Q1190 850 1430 848 Q1540 840 1640 822" stroke="#c6de96" strokeWidth="4" fill="none" opacity="0.45" />
      {(
        [
          [300, 856, "#f8e28c"], [470, 842, "#e8654f"], [640, 870, "#fffaf0"], [790, 850, "#f4a58c"],
          [960, 872, "#fffaf0"], [1110, 852, "#e8654f"], [1250, 878, "#f8e28c"], [1390, 858, "#fffaf0"], [1510, 838, "#fffaf0"],
        ] as [number, number, string][]
      ).map(([x, y, c], i) => (
        <g key={i}>
          <path d={`M${x} ${y + 12} q2 -12 0 -20`} stroke="#2f6647" strokeWidth="2" fill="none" opacity="0.8" />
          <circle cx={x} cy={y} r="6" fill={c} />
          <circle cx={x} cy={y} r="2.2" fill={c === "#e8654f" ? "#3d2a22" : "#f2c24e"} />
        </g>
      ))}
    </>
  );
}

/** Poster/fallback for the painted hero: summer cloud tower over the empty station. */
export function HeroScene({ className }: SceneProps) {
  return (
    <>
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMaxYMid slice"
        className={`hidden md:block ${className ?? ""}`}
        aria-hidden="true"
        focusable="false"
      >
        <HeroSceneBody />
      </svg>
      <svg
        viewBox="960 0 420 900"
        preserveAspectRatio="xMidYMid slice"
        className={`md:hidden ${className ?? ""}`}
        aria-hidden="true"
        focusable="false"
      >
        <HeroSceneBody />
      </svg>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  About — studio by the summer garden                                */
/* ------------------------------------------------------------------ */

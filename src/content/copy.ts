export type HeadlineLine = { text: string; accent?: boolean };

export const copy = {
  hero: {
    eyebrow: "Thit Lwin Soe — Senior Flutter Developer",
    headline: [
      { text: "Software for the" },
      { text: "way we read, learn", accent: true },
      { text: "& remember." },
    ] as HeadlineLine[],
    scroll: "Scroll to ride",
  },
} as const;

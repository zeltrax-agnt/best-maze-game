// The five atlas chapters: each grows the page and adds exactly one new rule.
export const CHAPTERS = [
  { n: 1, name: "The First Crease", cols: 13, rows: 9, seed: 1201,
    rule: "FOLD the page (F): mirror across the crease", ink: 100, pots: 2, magnets: 0 },
  { n: 2, name: "Ink Is Distance", cols: 15, rows: 11, seed: 2202,
    rule: "Wrong turns drink ink. Ink pots refill you", ink: 82, pots: 3, magnets: 0 },
  { n: 3, name: "The Compass Lies", cols: 17, rows: 11, seed: 3203,
    rule: "Magnetic dead ends spin the compass needle", ink: 88, pots: 3, magnets: 5 },
  { n: 4, name: "The Wandering Crease", cols: 19, rows: 13, seed: 4204,
    rule: "The crease drifts — fold where it stands now", ink: 92, pots: 4, magnets: 5 },
  { n: 5, name: "Tea Over the Atlas", cols: 21, rows: 13, seed: 5205,
    rule: "Spilled tea stains corridors shut. Outrun it", ink: 96, pots: 4, magnets: 6 },
];

export function chapterByNumber(n) {
  return CHAPTERS[Math.max(1, Math.min(CHAPTERS.length, n)) - 1];
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

import type { Kind } from "../actions/catalog.ts";
// 24 × 24 line art shared by live LCDs and the action picker.
const paths: Partial<Record<Kind, string>> = {
  random:
    "M3 6h2c5 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c2-3 3-3 5-3h2m-3-3 3 3-3 3",
  next: "M5 5l7 7-7 7m8-14 7 7-7 7",
  review: "M4 10a8 8 0 1 1 2 8M4 4v6h6m2-3v5l3 2",
  weakest: "M3 20h18M6 15V4m6 11V8m6 7v-3",
  company: "M2 21h20M4 21V4h10v17m0-12h6v12M8 8h2m-2 4h2m-2 4h2",
  topic: "M3 12V4h8l10 10-7 7L3 12ZM8 8h.1",
  start: "M6 3l14 9-14 9Z",
  track: "M11 19H3V4h18v8M3 9h18M6 6.5h.2M9 6.5h.2M14 13l8 3-4 2-1 4Z",
  pause: "M8 5v14m8-14v14",
  timer: "M9 2h6m-3 0v3m6 2 2-2m0 8a8 8 0 1 1-16 0 8 8 0 1 1 16 0zm-8-4v4l3 2",
  finish: "M4 12l5 5L20 6",
  skip: "M4 5l12 7-12 7Zm15 0v14",
  solution: "M7 6l-5 6 5 6m10-12 5 6-5 6M14 3l-4 18",
  hint: "M9 17c0-3-4-3-4-8a7 7 0 1 1 14 0c0 5-4 5-4 8ZM10 21h4",
  again: "M5 10a8 8 0 1 1 1 7M5 4v6h6",
  hard: "M3 19 10 5l4 8 3-5 5 11Z",
  good: "M4 12l5 5L20 6",
  easy: "M2 12l5 5L18 6m-6 10 2 2 8-9",
  reset: "M4 10a8 8 0 1 1 2 8M4 4v6h6",
  dashboard: "M3 3h7v10H3Zm11 0h7v6h-7ZM3 17h7v4H3Zm11-4h7v8h-7Z",
  heatmap: "M4 5h2m5 0h2m5 0h2M4 12h2m5 0h2m5 0h2M4 19h2m5 0h2m5 0h2",
  infobar: "M2 6h20v12H2Zm4 6h6m5 0h1",
};
export function glyph(k: Kind) {
  const path = paths[k] || paths.timer;
  return `<path fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1" d="${path}"/>`;
}

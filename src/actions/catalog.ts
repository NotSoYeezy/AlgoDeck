export const pluginId = "com.algodeck.practice";
export const selectors = [
  "random",
  "next",
  "review",
  "weakest",
  "company",
] as const;
export const statistics = [
  "progress",
  "goal",
  "streak",
  "average",
  "success",
  "queue",
  "countdown",
  "study",
  "topicprogress",
  "heatmap",
] as const;
export const views = [
  "Session",
  "Daily goal",
  "Interview",
  "Pomodoro",
  "Streak",
  "Review queue",
  "Mock",
] as const;
export const catalog = {
  random: ["Random Problem", "Random", "?"],
  next: ["Next Problem", "Next", ">>"],
  review: ["Smart Review", "Review", "SR"],
  weakest: ["Weakest Topic", "Weakest", "LOW"],
  company: ["Company Problem", "Company", "CO"],
  topic: ["Topic Selector", "Topic", "#"],
  start: ["Start Session", "Start", "GO"],
  track: ["Track Current Problem", "Track tab", "TAB"],
  pause: ["Pause / Resume", "Pause", "II"],
  timer: ["Session Timer", "Session", "00:00"],
  finish: ["Finish Session", "Finish", "OK"],
  skip: ["Skip Problem", "Skip", ">>"],
  solution: ["Open Solution", "Solution", "</>"],
  hint: ["Mark Hint Used", "Hint", "?"],
  again: ["Again", "Again", "1d"],
  hard: ["Hard", "Hard", "3d"],
  good: ["Good", "Good", "7d"],
  easy: ["Easy", "Easy", "14d"],
  progress: ["Collection Progress", "Solved", "0/0"],
  goal: ["Daily Goal", "Today", "0/5"],
  streak: ["Streak", "Streak", "0d"],
  average: ["Average Solve Time", "Average", "min"],
  success: ["Success Rate", "Success", "%"],
  queue: ["Review Queue", "Due", "0"],
  countdown: ["Interview Countdown", "Interview", "days"],
  study: ["Daily Study Time", "Study", "0m"],
  topicprogress: ["Topic Progress", "Topic", "0/0"],
  heatmap: ["Activity Heatmap", "Activity", "+"],
  mock: ["Mock Interview", "Mock", "60:00"],
  pomodoro: ["Pomodoro", "Focus", "25:00"],
  reset: ["Reset Pomodoro", "Reset", "POM"],
  dashboard: ["Open Dashboard", "Dashboard", "WEB"],
  infobar: ["Neo Infobar", "AlgoDeck", "NEO"],
} as const;
export type Kind = keyof typeof catalog;
export const kinds = Object.keys(catalog) as Kind[];
export const isSelector = (k: Kind): k is (typeof selectors)[number] =>
  selectors.some((v) => v === k);
export const isStatistic = (k: Kind): k is (typeof statistics)[number] =>
  statistics.some((v) => v === k);
export const accents: Partial<Record<Kind, string>> = {
  again: "#ff6577",
  hard: "#ffb74d",
  good: "#54e3aa",
  easy: "#71b7ff",
  mock: "#c1a2fc",
  pomodoro: "#ff9575",
  review: "#74bcff",
  queue: "#74bcff",
  hint: "#ffc759",
  solution: "#ffc759",
};

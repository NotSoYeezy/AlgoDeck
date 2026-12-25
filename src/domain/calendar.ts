export const day = 86400000;
const formatters = new Map<string, Intl.DateTimeFormat>();
export function dateKey(ms: number, zone: string) {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    formatters.set(zone, formatter);
  }
  return formatter.format(ms);
}
export const shift = (key: string, delta: number) =>
  new Date(Date.parse(key) + delta * day).toISOString().slice(0, 10);
export const countdown = (date: string, today: string) =>
  Number.isFinite(Date.parse(date))
    ? Math.round((Date.parse(date) - Date.parse(today)) / day)
    : null;
export const clock = (ms: number) => {
  const n = Math.floor(Math.max(0, ms) / 1000);
  return (
    String(Math.floor(n / 60)).padStart(2, "0") +
    ":" +
    String(n % 60).padStart(2, "0")
  );
};
export const studyTime = (ms: number) =>
  (ms >= 3600000 ? Math.floor(ms / 3600000) + "h " : "") +
  (Math.floor(ms / 60000) % 60) +
  "m";

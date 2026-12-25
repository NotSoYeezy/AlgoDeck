// Shared by the extension worker and the plugin. Never send the raw tab URL.
export type ProblemTab = { site: "leetcode" | "neetcode"; slug: string };
export function problemTab(raw?: string): ProblemTab | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.port || u.username || u.password)
      return null;
    const site = /^(?:www\.)?leetcode\.com$/.test(u.hostname)
      ? "leetcode"
      : /^(?:www\.)?neetcode\.io$/.test(u.hostname)
        ? "neetcode"
        : null;
    const slug = u.pathname.match(
      /^\/problems\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/|$)/,
    )?.[1];
    return site && slug && slug.length <= 200 ? { site, slug } : null;
  } catch {
    return null;
  }
}
export function parsePairing(code: string) {
  const parts = code.match(
    /^([1-9]\d{3,4})\.([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/,
  );
  if (!parts || Number(parts[1]) > 65535) throw Error("Invalid pairing code");
  return { port: Number(parts[1]), secret: parts[2]! };
}

import type { State } from "./model.ts";
import { solved } from "./select.ts";

// NeetCode uses different names for some problems. Match only known
// equivalents. An unknown slug must never become a fuzzy solve.
const aliases: Record<string, string> = {
  "duplicate-integer": "contains-duplicate",
  "is-anagram": "valid-anagram",
  "two-integer-sum": "two-sum",
  "anagram-groups": "group-anagrams",
  "top-k-elements-in-list": "top-k-frequent-elements",
  "products-of-array-discluding-self": "product-of-array-except-self",
  "longest-consecutive-sequence-of-integers": "longest-consecutive-sequence",
  "is-palindrome": "valid-palindrome",
  "two-integer-sum-ii": "two-sum-ii-input-array-is-sorted",
  "three-integer-sum": "3sum",
  "max-water-container": "container-with-most-water",
  "buy-and-sell-crypto": "best-time-to-buy-and-sell-stock",
  "longest-substring-without-duplicates":
    "longest-substring-without-repeating-characters",
  "validate-parentheses": "valid-parentheses",
  "minimum-stack": "min-stack",
  "reverse-a-linked-list": "reverse-linked-list",
  "merge-two-sorted-linked-lists": "merge-two-sorted-lists",
  "linked-list-cycle-detection": "linked-list-cycle",
  "invert-a-binary-tree": "invert-binary-tree",
  "depth-of-binary-tree": "maximum-depth-of-binary-tree",
  "same-binary-tree": "same-tree",
  "count-number-of-islands": "number-of-islands",
  "buy-and-sell-stock": "best-time-to-buy-and-sell-stock",
  "longest-repeating-substring-with-replacement":
    "longest-repeating-character-replacement",
  "two-sum-ii": "two-sum-ii-input-array-is-sorted",
};
const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
function entries(text: string): string[] {
  const trimmed = text.trim();
  if (trimmed.startsWith("[") && !/^\[(?:x| )\]\s*\S/i.test(trimmed)) {
    const raw: unknown = JSON.parse(trimmed);
    if (
      !Array.isArray(raw) ||
      raw.some((v) => typeof v !== "string" && !Number.isSafeInteger(v))
    )
      throw Error("Use a JSON array of IDs, titles or links.");
    return raw.map(String);
  }
  return trimmed
    .split(/\r?\n/)
    .flatMap((line) =>
      /^\s*#?\d+(?:[\s,;]+#?\d+)+\s*$/.test(line)
        ? line.split(/[\s,;]+/)
        : [line],
    );
}
export function previewSolved(text: string, s: State) {
  if (text.length > 1000000) throw Error("Use a list smaller than 1 MB.");
  const byId = new Map(s.problems.map((p) => [p.id, p]));
  const names = new Map<string, number | null>();
  function index(value: string, id: number) {
    const k = key(value);
    if (k) names.set(k, names.has(k) && names.get(k) !== id ? null : id);
  }
  for (const p of s.problems) {
    index(p.title, p.id);
    index(p.slug, p.id);
  }
  const slugs = new Map(s.problems.map((p) => [p.slug, p.id]));
  for (const [alias, slug] of Object.entries(aliases)) {
    const id = slugs.get(slug);
    if (id) index(alias, id);
  }
  const done = solved(s),
    seen = new Set<number>();
  const matches: number[] = [],
    unmatched: string[] = [];
  let duplicates = 0,
    existing = 0;
  function resolve(line: string): number | undefined {
    if (/^(?:\[ \]|⬜|☐|❌|unsolved\b)/iu.test(line)) return undefined;
    const value = line.replace(/^(?:[✓✔✅]|\[x\])\s*/iu, "").trim();
    if (/^#?\d+$/.test(value)) return Number(value.replace("#", ""));
    const link = value.match(
      /^https?:\/\/(?:www\.)?(leetcode\.com|neetcode\.io)\/problems\/([a-z0-9-]+)(?:[/?#].*)?$/i,
    );
    if (link)
      return link[1]!.toLowerCase() === "leetcode.com"
        ? slugs.get(link[2]!.toLowerCase())
        : (names.get(key(link[2]!)) ?? undefined);
    const numbered = value.match(/^#?(\d+)(?:[.:,]|\s+-)\s*(.+)$/);
    const title = (numbered?.[2] ?? value)
      .split("\t")[0]!
      .trim()
      .replace(/\s+\d+(?:\.\d+)?%\s*(?:Easy|Med\.?|Medium|Hard)?$/i, "");
    const id = names.get(key(title));
    if (numbered && Number(numbered[1]) !== id) return undefined;
    return id ?? undefined;
  }
  const rows = entries(text);
  if (rows.length > 20000)
    throw Error("Import at most 20,000 entries at a time.");
  for (const raw of rows) {
    const line = raw.trim();
    if (!line) continue;
    const id = resolve(line);
    if (!id || !byId.has(id)) {
      unmatched.push(line);
      continue;
    }
    if (seen.has(id)) {
      duplicates++;
      continue;
    }
    seen.add(id);
    if (done.has(id)) existing++;
    else matches.push(id);
  }
  return { matches, duplicates, existing, unmatched };
}

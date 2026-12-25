import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import curated from "../datasets/neetcode150.json" with { type: "json" };
import { dataset, problem } from "../src/domain/model.ts";

// Only public problem metadata belongs in the plugin. Never copy full source rows.
const dir = process.argv[2];
if (!dir) throw Error("Pass the path to neenza/leetcode-problems/problems");
const labels = new Map([
  ["Array", "Arrays"],
  ["Hash Table", "Hashing"],
  ["Dynamic Programming", "DP"],
  ["Depth-First Search", "DFS"],
  ["Breadth-First Search", "BFS"],
  ["Tree", "Trees"],
  ["Graph", "Graphs"],
  ["Heap (Priority Queue)", "Heap"],
  ["Trie", "Tries"],
]);
const starter = new Map(dataset.parse(curated).map((p) => [p.id, p]));
const extra = [];
const seen = new Set<number>();
for (const name of readdirSync(dir).sort()) {
  if (!name.endsWith(".json")) continue;
  const row = JSON.parse(readFileSync(join(dir, name), "utf8"));
  // problem_id is an internal ID. Users and backups use the displayed ID.
  const p = problem.parse({
    id: Number(row.frontend_id),
    title: row.title,
    slug: row.problem_slug,
    difficulty: row.difficulty,
    topics: row.topics,
    collections: ["extended"],
    // This snapshot has no premium field. Curated records retain their flags.
    premium: row.premium ?? false,
  });
  if (seen.has(p.id)) throw Error("Duplicate source ID in " + name);
  seen.add(p.id);
  const old = starter.get(p.id);
  if (old) {
    if (old.slug !== p.slug) throw Error("Slug conflict in " + name);
    continue;
  }
  p.topics = p.topics.map((topic) => labels.get(topic) ?? topic);
  extra.push(p);
}
if (!extra.length) throw Error("No additional problems found");
const rows = dataset
  .parse([...starter.values(), ...extra])
  .sort((a, b) => a.id - b.id);
if (new Set(rows.map((p) => p.slug)).size !== rows.length)
  throw Error("Duplicate problem slug");
// One problem per line keeps future snapshot diffs readable.
writeFileSync(
  "datasets/catalog.json",
  "[\n" + rows.map((p) => "  " + JSON.stringify(p)).join(",\n") + "\n]\n",
);
console.log(rows.length, "problems including", extra.length, "additional IDs");

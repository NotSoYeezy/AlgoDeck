import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  dataset,
  maxProblems,
  type Problem,
  type State,
} from "../domain/model.ts";

export function dataPath() {
  const parent =
    process.platform === "win32"
      ? process.env.APPDATA || join(homedir(), "AppData", "Roaming")
      : join(homedir(), "Library", "Application Support");
  const dir = join(parent, "AlgoDeck");
  mkdirSync(dir, { recursive: true });
  return join(dir, "practice.sqlite");
}
// Each history row is an independent, versioned JSON document. The single
// runtime row contains the selected ID, preferences, topic and Pomodoro clock.
const migrations = [
  `CREATE TABLE problems(id INTEGER PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE attempts(uid TEXT PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE review_schedules(problem INTEGER PRIMARY KEY REFERENCES problems(id), body TEXT NOT NULL);
CREATE TABLE practice_sessions(slot INTEGER PRIMARY KEY CHECK(slot=1), body TEXT NOT NULL);
CREATE TABLE settings(slot INTEGER PRIMARY KEY CHECK(slot=1), body TEXT NOT NULL);`,
  `CREATE TABLE mock_sessions(uid TEXT PRIMARY KEY, body TEXT NOT NULL);`,
];
export type SaveMode = "update" | "replace" | "reset-progress";
export class Store {
  readonly db: DatabaseSync;
  private readonly catalog: Problem[];
  state: State;
  constructor(path: string, seed: unknown) {
    this.catalog = dataset.parse(seed);
    this.db = new DatabaseSync(path);
    this.db.exec(
      "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL",
    );
    this.atomic(() => {
      const v = Number(
        this.db.prepare("PRAGMA user_version").get()?.user_version,
      );
      if (v > migrations.length)
        throw Error("Database requires newer AlgoDeck");
      migrations
        .slice(v)
        .forEach((sql, i) =>
          this.db.exec(sql + " PRAGMA user_version=" + (v + i + 1)),
        );
    });
    const rows = (table: string) =>
      this.db
        .prepare("SELECT body FROM " + table + " ORDER BY rowid")
        .all()
        .map((row) => JSON.parse(String(row.body)));
    const settings = rows("settings")[0];
    if (!settings) {
      this.state = {
        version: 1,
        importedSolved: [],
        preferences: {
          goal: 5,
          zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          interview: "",
        },
        selected: null,
        topic: "",
        active: null,
        pomo: null,
        problems: this.catalog,
        reviews: [],
        attempts: [],
        mocks: [],
      };
      this.save(this.state, "replace");
    } else {
      this.state = {
        importedSolved: [],
        ...settings,
        problems: rows("problems"),
        reviews: rows("review_schedules"),
        attempts: rows("attempts"),
        active: rows("practice_sessions")[0] ?? null,
        mocks: rows("mock_sessions"),
      };
      const problems = this.withCatalog(this.state.problems);
      if (problems !== this.state.problems)
        this.save({ ...this.state, problems });
    }
  }
  // Upgrades and old backups gain new IDs. Local edits and removed tags win.
  private withCatalog(local: Problem[]) {
    const ids = new Set(local.map((p) => p.id));
    const slugs = new Set(local.flatMap((p) => [p.slug, p.neetcodeSlug]));
    const additions = this.catalog
      .filter((p) => !ids.has(p.id) && !slugs.has(p.slug))
      .slice(0, Math.max(0, maxProblems - local.length));
    return additions.length
      ? [...local, ...additions].sort((a, b) => a.id - b.id)
      : local;
  }
  private atomic(run: () => void) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      run();
      this.db.exec("COMMIT");
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  // Service methods replace changed records. Publish the new snapshot only after commit.
  save(next: State, mode: SaveMode = "update") {
    if (mode === "replace" && next.problems !== this.catalog)
      next = { ...next, problems: this.withCatalog(next.problems) };
    const prev = this.state;
    const replace = mode !== "update";
    const { problems, reviews, attempts, mocks, active, ...settings } = next;
    this.atomic(() => {
      if (replace) {
        this.db.exec(
          "DELETE FROM attempts;DELETE FROM review_schedules;DELETE FROM mock_sessions;",
        );
        if (mode === "replace") this.db.exec("DELETE FROM problems");
      }
      const write = (table: string, key: string) => {
        const stmt = this.db.prepare(
          "INSERT INTO " +
            table +
            " VALUES(?,?) ON CONFLICT(" +
            key +
            ") DO UPDATE SET body=excluded.body",
        );
        return (id: string | number, value: unknown) =>
          stmt.run(id, JSON.stringify(value));
      };
      if (mode === "replace" || problems !== prev.problems) {
        const put = write("problems", "id");
        problems.forEach((p) => put(p.id, p));
      }
      if (replace || attempts.length !== prev.attempts.length) {
        const insert = this.db.prepare("INSERT INTO attempts VALUES(?,?)");
        attempts
          .slice(replace ? 0 : prev.attempts.length)
          .forEach((a) => insert.run(a.uid, JSON.stringify(a)));
      }
      if (replace || reviews !== prev.reviews) {
        const put = write("review_schedules", "problem");
        reviews.forEach((r, i) => {
          if (replace || r !== prev.reviews[i]) put(r.problem, r);
        });
      }
      if (replace || mocks !== prev.mocks) {
        const put = write("mock_sessions", "uid");
        mocks.forEach((m, i) => {
          if (replace || m !== prev.mocks[i]) put(m.uid, m);
        });
      }
      if (active) write("practice_sessions", "slot")(1, active);
      else this.db.exec("DELETE FROM practice_sessions");
      write("settings", "slot")(1, settings);
    });
    this.state = next;
  }
  close() {
    this.db.close();
  }
}

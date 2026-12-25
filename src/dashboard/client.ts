import type { dashboardData } from "../services/statistics.ts";
import { shift, studyTime, clock, dateKey } from "../domain/calendar.ts";
import type { Problem } from "../domain/model.ts";
import { previewSolved } from "../domain/import-solved.ts";
import { setupNeetCode } from "./neetcode.ts";
import { solved } from "../domain/select.ts";
type Data = ReturnType<typeof dashboardData> & {
  nonce: string;
  browser?: string;
};
let data: Data;
const plural = (n: number, unit: string) =>
  n + " " + unit + (n === 1 ? "" : "s");
const el = (id: string) => document.getElementById(id)!;
function node(tag: string, text = "", cls = "") {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}
function row(name: string | HTMLElement, value: string | HTMLElement) {
  const r = node("div", "", "row item");
  r.append(
    typeof name === "string" ? node("span", name) : name,
    typeof value === "string" ? node("small", value) : value,
  );
  return r;
}
function table(
  id: string,
  headers: string[],
  rows: (string | HTMLElement)[][],
) {
  const t = node("table");
  for (const [i, values] of [headers, ...rows].entries()) {
    const tr = node("tr");
    for (const v of values) {
      const td = node(i ? "td" : "th");
      td.append(v);
      tr.append(td);
    }
    t.append(tr);
  }
  el(id).replaceChildren(rows.length ? t : node("p", "No records yet."));
}
function link(p: Problem) {
  const a = document.createElement("a");
  a.textContent = "#" + p.id + " · " + p.title;
  a.href = "https://leetcode.com/problems/" + p.slug + "/";
  a.target = "_blank";
  a.rel = "noreferrer";
  return a;
}
function graph(
  target: string,
  label: string,
  n: number,
  total: number,
  cls: string,
) {
  const box = node("div", "", cls);
  const bar = document.createElement("progress");
  bar.max = total || 1;
  bar.value = n;
  box.append(row(label, n + " / " + total), bar);
  el(target).append(box);
}
function calendar() {
  const { today, counts } = data.summary;
  const end = shift(today, (7 - new Date(today).getUTCDay()) % 7);
  let sum = 0;
  for (let week = 0; week < 53; week++) {
    const first = shift(end, week * 7 - 370);
    const month = new Date(first).toLocaleString("en", {
      month: "short",
      timeZone: "UTC",
    });
    el("grid").append(
      node("span", Number(first.slice(-2)) <= 7 && week < 52 ? month : ""),
    );
    for (let i = 0; i < 7; i++) {
      const key = shift(first, i),
        n = counts[key] || 0;
      sum += n;
      const cell = node(
        key <= today ? "i" : "span",
        "",
        n ? "n" + Math.min(n, 4) : "",
      );
      cell.title = key + " · " + plural(n, "attempt");
      cell.onmouseenter = () => (el("hover").textContent = cell.title);
      el("grid").append(cell);
    }
  }
  el("year").textContent = plural(sum, "attempt") + " · past year";
}
let problemPage = 0;
const pageSize = 100;
function renderProblems() {
  const pages = el("problem-pages");
  pages.replaceChildren();
  if (data.state.active?.mock) {
    el("problems").replaceChildren(
      node("p", "Problem list hidden during mock interviews."),
    );
    return;
  }
  const q = (el("filter") as HTMLInputElement).value.trim().toLowerCase();
  const matches = q
    ? data.state.problems.filter((p) =>
        JSON.stringify(p).toLowerCase().includes(q),
      )
    : data.state.problems;
  problemPage = Math.min(
    problemPage,
    Math.max(0, Math.ceil(matches.length / pageSize) - 1),
  );
  const start = problemPage * pageSize;
  if (matches.length > pageSize) {
    const previous = document.createElement("button");
    const next = document.createElement("button");
    previous.className = next.className = "secondary";
    previous.textContent = "Previous";
    next.textContent = "Next";
    previous.disabled = start === 0;
    next.disabled = start + pageSize >= matches.length;
    previous.onclick = () => {
      problemPage--;
      renderProblems();
    };
    next.onclick = () => {
      problemPage++;
      renderProblems();
    };
    pages.append(
      previous,
      node(
        "small",
        `${start + 1}–${Math.min(start + pageSize, matches.length)} of ${matches.length}`,
      ),
      next,
    );
  }
  const done = solved(data.state),
    imported = new Set(data.state.importedSolved);
  function status(p: Problem) {
    if (!imported.has(p.id)) {
      if (done.has(p.id)) return "Solved";
      const mark = node("button", "Mark solved", "secondary");
      mark.onclick = () => void post("solved", [p.id]);
      return mark;
    }
    const undo = node("button", "Undo import", "secondary");
    undo.onclick = () => void post("unmark", [p.id]);
    return undo;
  }
  table(
    "problems",
    ["Problem", "Status", "Level", "Topics", "Collections", "Companies"],
    matches
      .slice(start, start + pageSize)
      .map((p) => [
        link(p),
        status(p),
        p.difficulty,
        p.topics.join(", "),
        p.collections.join(", "),
        p.companies.join(", "),
      ]),
  );
}
function render() {
  const { state: s, summary: v } = data;
  resetProgress.disabled = !(
    s.attempts.length ||
    s.reviews.length ||
    s.mocks.length ||
    s.active ||
    s.selected ||
    s.pomo
  );
  if (!s.attempts.length) el("hover").textContent = "Rated attempts per day";
  if (data.browser) showBrowser(data.browser);
  el("import-count").textContent =
    s.importedSolved.length +
    " imported · " +
    solved(s).size +
    " solved overall";
  el("solved-import").hidden = !!s.active?.mock;
  if (s.active?.mock) el("matches").replaceChildren();
  const byId = new Map(s.problems.map((p) => [p.id, p]));
  const date = (n: number) => dateKey(n, s.preferences.zone);
  const lookup = (id: number) => link(byId.get(id)!);
  for (const k of [
    "grid",
    "difficulty",
    "topics",
    "trend",
    "due",
    "reviews",
    "collections",
    "metrics",
  ])
    el(k).replaceChildren();
  el("date").textContent =
    v.days === null
      ? "Set interview date →"
      : v.days < 0
        ? "Interview date passed"
        : plural(v.days, "day") + " to interview";
  for (const [label, value, detail] of [
    ["Daily goal", v.daily + " / " + v.goal, "Problems solved today"],
    [
      "Study time",
      studyTime(v.todayMs),
      studyTime(v.weekMs) + " in the last 7 days",
    ],
    ["Current streak", plural(v.streak, "day"), v.rate + "% success rate"],
    ["Reviews due", String(v.due), s.reviews.length + " scheduled"],
  ] as const) {
    const article = node("article");
    article.append(
      node("small", label),
      node("strong", value),
      node("small", detail),
    );
    el("metrics").append(article);
  }
  calendar();
  el("total").textContent = v.done + " / " + v.total;
  for (const d of data.difficulties)
    graph("difficulty", d.level, d.count, d.total, d.level.toLowerCase());
  if (s.active?.mock)
    el("topics").append(node("p", "Topics hidden during mock interviews."));
  else
    for (const t of data.topics)
      graph(
        "topics",
        t.topic,
        t.passed,
        t.total,
        t.rate < 0.5 ? "hard" : t.rate < 0.8 ? "medium" : "easy",
      );
  if (!s.active?.mock && !data.topics.length)
    el("topics").append(node("p", "Rate a problem to see results by topic."));
  const max = Math.max(1, ...data.trend.map((t) => t.average || 0));
  for (const t of data.trend) {
    const col = node("div"),
      b = node("b");
    b.style.height =
      (t.average === null ? 2 : Math.max(3, (t.average / max) * 96)) + "px";
    col.append(
      node("small", t.average === null ? "–" : clock(t.average)),
      b,
      node("small", t.start.slice(5)),
    );
    el("trend").append(col);
  }
  const schedule = [...s.reviews].sort((a, b) => a.due - b.due);
  for (const target of ["reviews", "due"]) {
    for (const r of schedule.slice(0, target === "due" ? 6 : undefined))
      el(target).append(
        row(
          lookup(r.problem),
          r.due <= data.now ? node("small", "Due", "medium") : date(r.due),
        ),
      );
    if (!schedule.length)
      el(target).append(node("p", "Your first review appears after a rating."));
  }
  table(
    "attempts",
    ["Date", "Problem", "Result", "Time", "Hint", "Solution", "Optimal"],
    [...s.attempts]
      .reverse()
      .map((a) => [
        date(a.ended),
        lookup(a.problem),
        a.result,
        clock(a.elapsed),
        a.hint ? "Yes" : "–",
        a.solution ? "Yes" : "–",
        a.optimal === null ? "–" : a.optimal ? "Yes" : "No",
      ]),
  );
  table(
    "mocks",
    ["Date", "Solved", "Duration", "Status", "Problems"],
    [...s.mocks]
      .reverse()
      .map((m) => [
        date(m.started),
        s.attempts.filter(
          (a) => a.mock === m.uid && !["Again", "Skipped"].includes(a.result),
        ).length +
          " / " +
          m.ids.length,
        clock((m.ended ?? data.now) - m.started),
        m.ended === null
          ? "Active"
          : m.ended >= m.deadline
            ? "Time up"
            : "Complete",
        m.ids.join(", "),
      ]),
  );
  if (!dirty)
    for (const [k, v] of Object.entries(s.preferences))
      document.querySelector<HTMLInputElement>("[name=" + k + "]")!.value =
        String(v);
  for (const c of new Set(s.problems.flatMap((p) => p.collections))) {
    const group = s.problems.filter((p) => p.collections.includes(c));
    const actions = node("div");
    const save = node("button", "Export", "secondary"),
      remove = node("button", "Remove", "danger");
    save.onclick = () => download(group, "collection");
    remove.onclick = () => {
      if (confirm("Remove collection " + c + "?")) void post("remove", c);
    };
    actions.append(save, remove);
    el("collections").append(row(c + " · " + group.length, actions));
  }
  renderProblems();
}
let dirty = false;
el("preferences").oninput = () => {
  dirty = true;
};
let timeout: number;
function message(text: string) {
  const output = document.querySelector("output")!;
  output.textContent = text;
  output.hidden = false;
  clearTimeout(timeout);
  timeout = window.setTimeout(() => (output.hidden = true), 5000);
}
async function load() {
  try {
    const res = await fetch("/data");
    if (!res.ok) throw Error("Dashboard unavailable");
    data = await res.json();
    render();
    el("live").textContent = "Local session";
    el("live").className = "";
  } catch {
    el("live").textContent = "Disconnected";
    el("live").className = "off";
  }
}
async function request(route: string, value: unknown): Promise<unknown> {
  const res = await fetch("/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-AlgoDeck": data.nonce },
    body: JSON.stringify(value),
  });
  if (!res.ok) throw Error(await res.json());
  return res.json();
}
async function post(route: string, value: unknown) {
  try {
    await request(route, value);
    if (route === "preferences" || route === "restore") dirty = false;
    message("Changes saved");
    await load();
    return true;
  } catch (e) {
    message(String(e));
    return false;
  }
}
const inputList = el("solved-list") as HTMLTextAreaElement;
const preview = el("matches");
setupNeetCode((links) => {
  if (!links.length || data.state.active?.mock) return;
  if (
    inputList.value.trim() &&
    !confirm(
      "Replace the current list in the preview with your NeetCode solves?",
    )
  )
    return;
  location.hash = "library";
  inputList.value = links.join("\n");
  el("preview-list").click();
  preview.scrollIntoView({ block: "nearest" });
});
inputList.oninput = () => preview.replaceChildren();
el("read-list").onclick = () => {
  const file = document.createElement("input");
  file.type = "file";
  file.accept = ".txt,.json,.csv";
  file.onchange = async () => {
    const list = file.files?.[0];
    if (!list) return;
    if (list.size > 1000000) return message("Use a file smaller than 1 MB.");
    inputList.value = await list.text();
    el("preview-list").click();
  };
  file.click();
};
el("preview-list").onclick = () => {
  preview.replaceChildren();
  try {
    const { matches, existing, duplicates, unmatched } = previewSolved(
      inputList.value,
      data.state,
    );
    const byId = new Map(data.state.problems.map((p) => [p.id, p]));
    preview.append(
      node(
        "p",
        matches.length +
          " new · " +
          existing +
          " already solved · " +
          duplicates +
          " duplicate · " +
          unmatched.length +
          " unmatched",
      ),
    );
    if (unmatched.length) {
      const details = node("details");
      details.append(
        node("summary", "Unmatched entries — skipped"),
        node("pre", unmatched.join("\n")),
      );
      preview.append(details);
    }
    if (!matches.length) return;
    const options = node("div", "", "solve-options");
    const commit = document.createElement("button");
    const selected = new Set(matches);
    function update() {
      commit.textContent = "Mark " + selected.size + " as solved";
      commit.disabled = !selected.size;
    }
    for (const id of matches) {
      const option = node("label"),
        box = document.createElement("input");
      box.type = "checkbox";
      box.checked = true;
      box.onchange = () => {
        if (box.checked) selected.add(id);
        else selected.delete(id);
        update();
      };
      option.append(box, "#" + id + " · " + byId.get(id)!.title);
      options.append(option);
    }
    update();
    commit.onclick = async () => {
      commit.disabled = true;
      if (await post("solved", [...selected])) {
        inputList.value = "";
        preview.replaceChildren();
      } else update();
    };
    preview.append(
      options,
      node(
        "p",
        "Updates all-time progress and solved filters. Your ratings, streak, study time and review dates stay unchanged.",
      ),
      commit,
    );
  } catch (e) {
    preview.append(
      node(
        "p",
        e instanceof SyntaxError ? "Check the JSON array format." : String(e),
      ),
    );
  }
};
function download(value: unknown, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value)], { type: "application/json" }),
  );
  a.download = "algodeck-" + name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
el("preferences").onsubmit = (e) => {
  e.preventDefault();
  const values = Object.fromEntries(new FormData(e.target as HTMLFormElement));
  void post("preferences", { ...values, goal: Number(values.goal) });
};
el("filter").oninput = () => {
  problemPage = 0;
  renderProblems();
};
el("backup").onclick = async () => {
  const res = await fetch("/data");
  if (res.ok) download((await res.json()).state, "backup");
};
const resetProgress = el("reset-progress") as HTMLButtonElement;
resetProgress.onclick = async () => {
  const s = data.state;
  if (
    !confirm(
      "Reset all practice progress?\n\n" +
        "This deletes " +
        plural(s.attempts.length, "attempt") +
        ", " +
        plural(s.reviews.length, "review schedule") +
        " and " +
        plural(s.mocks.length, "mock interview") +
        ". All active timers will stop.\n\n" +
        "Your imported solves, library and settings will stay. You can only undo this by restoring a backup.",
    )
  )
    return;
  if (await post("reset-progress", "reset-progress")) {
    preview.replaceChildren();
    message("Progress reset. Imports kept.");
  }
};
for (const route of ["import", "restore"])
  el(route).onclick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const raw = JSON.parse(await file.text());
        if (
          route === "restore" &&
          !confirm(
            "Replace ALL practice data and active timers with this backup?",
          )
        )
          return;
        await post(route, raw);
      } catch {
        message("Invalid JSON file");
      }
    };
    input.click();
  };
const pairingCode = el("pair-code") as HTMLInputElement;
function showBrowser(state: string) {
  el("browser-panel").hidden = false;
  el("browser-status").textContent = state;
  el("unpair-browser").hidden = state === "Not paired";
  el("pair-browser").textContent =
    state === "Not paired" ? "Generate code" : "Replace code";
  if (state === "Connected" || state === "Not paired") {
    pairingCode.value = "";
    el("pairing").hidden = true;
  }
}
el("pair-browser").onclick = async () => {
  if (
    el("browser-status").textContent !== "Not paired" &&
    !confirm("Disconnect the previous browser and generate a new pairing code?")
  )
    return;
  try {
    const code = await request("pair", {});
    if (typeof code !== "string") throw Error("Pairing failed");
    pairingCode.value = code;
    el("pairing").hidden = false;
    showBrowser("Waiting for extension");
  } catch (e) {
    message(String(e));
  }
};
el("unpair-browser").onclick = async () => {
  if (confirm("Disconnect the browser and revoke its code?"))
    await post("unpair", {});
};
el("copy-code").onclick = async () => {
  try {
    await navigator.clipboard.writeText(pairingCode.value);
    message("Pairing code copied");
  } catch {
    pairingCode.select();
    message("Copy the selected code with Ctrl+C or Command+C");
  }
};
setInterval(async () => {
  if (document.hidden || el("library").hidden || el("browser-panel").hidden)
    return;
  try {
    const response = await fetch("/browser");
    if (response.ok) showBrowser(await response.json());
  } catch {
    el("browser-status").textContent = "Disconnected";
  }
}, 3000);
const trackForm = el("track-form") as HTMLFormElement;
function navigate() {
  const track = location.hash.match(
    /^#track\/(leetcode|neetcode)\/([a-z0-9-]{1,200})$/,
  );
  el("track-panel").hidden = !track;
  if (track) {
    const slug = track[2]!;
    const isNeet = track[1] === "neetcode";
    trackForm.reset();
    el("track-help").textContent =
      "This problem is new to your library (" +
      slug +
      "). " +
      (isNeet
        ? "Enter its LeetCode equivalent to remember this NeetCode link."
        : "Check the title and add the missing details.");
    const field = (name: string) =>
      trackForm.elements.namedItem(name) as HTMLInputElement;
    field("title").value = slug
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
    field("slug").value = slug;
    field("slug").readOnly = !isNeet;
    trackForm.onsubmit = async (e) => {
      e.preventDefault();
      const form = new FormData(trackForm);
      if (
        await post("track", {
          id: Number(form.get("id")),
          title: form.get("title"),
          slug: String(form.get("slug")).trim(),
          difficulty: form.get("difficulty"),
          topics: String(form.get("topics"))
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          collections: ["browser"],
          premium: form.has("premium"),
          neetcodeSlug: isNeet ? slug : undefined,
        })
      ) {
        location.hash = "library";
        message("Session started. Return to your problem tab.");
      }
    };
  }
  const id =
    track || location.hash === "#pair"
      ? "library"
      : ["history", "library"].includes(location.hash.slice(1))
        ? location.hash.slice(1)
        : "overview";
  for (const s of document.querySelectorAll("section")) s.hidden = s.id !== id;
  for (const a of document.querySelectorAll("nav a"))
    a.classList.toggle("active", a.getAttribute("href") === "#" + id);
  window.scrollTo(0, 0);
}
window.onhashchange = navigate;
navigate();
const events = new EventSource("/events");
events.onmessage = load;
events.onopen = load;
events.onerror = () => (el("live").textContent = "Reconnecting");
setInterval(() => {
  if (!document.hidden) void load();
}, 60000);

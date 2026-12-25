// This entry point runs in the NeetCode tab, never in the plugin process.
// It has no network or storage dependencies. The only clicks expand topics.
const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
async function collect(expected: number) {
  const sections = Array.from(
    document.querySelectorAll<HTMLButtonElement>(
      'button.progress-accordion__header[aria-expanded="false"]',
    ),
  );
  const toggles = "td.status-col button.neeter-status-toggle[aria-pressed]";
  const summary =
    'button.practice-hero-stat-card[aria-label="Show solved problems"]';
  try {
    for (const section of sections) section.click();
    let last = "";
    for (let attempt = 0; attempt < 24; attempt++) {
      await pause(250);
      const count = document
        .querySelector(summary)
        ?.getAttribute("aria-description")
        ?.match(/^(\d+)\/(\d+)$/);
      const rows = Array.from(document.querySelectorAll(toggles));
      const checked = rows.filter(
        (b) => b.getAttribute("aria-pressed") === "true",
      );
      if (
        !count ||
        Number(count[2]) !== expected ||
        rows.length !== expected ||
        checked.length !== Number(count[1])
      ) {
        last = "";
        continue;
      }
      const links = checked.map((b) => {
        const a = b
          .closest("tr")
          ?.querySelector<HTMLAnchorElement>(
            'td.problem-col a[href^="https://leetcode.com/problems/"]',
          );
        const slug = a?.href.match(
          /^https:\/\/leetcode\.com\/problems\/([a-z0-9-]+)\/?(?:[?#].*)?$/,
        )?.[1];
        if (!slug)
          throw Error("A solved row has no recognizable problem link.");
        return "https://leetcode.com/problems/" + slug + "/";
      });
      if (new Set(links).size !== links.length)
        throw Error("Duplicate problem links found.");
      const snapshot = JSON.stringify(links);
      if (last === snapshot) return links;
      last = snapshot;
    }
    throw Error(
      "Incomplete list. Clear filters, switch to topic view and wait for your progress to load.",
    );
  } finally {
    for (const section of sections)
      if (
        section.isConnected &&
        section.getAttribute("aria-expanded") === "true"
      )
        section.click();
  }
}
function connect() {
  const parent = window.opener as Window | null;
  const list = location.pathname.split("/").filter(Boolean).at(-1);
  const expected =
    list === "neetcode150"
      ? 150
      : list === "blind75"
        ? 75
        : list === "neetcode250"
          ? 250
          : 0;
  if (location.origin !== "https://neetcode.io" || !expected || !parent) {
    alert("Open the practice list from AlgoDeck → Library first.");
    return;
  }
  const timer = setTimeout(() => {
    window.removeEventListener("message", receive);
    alert("AlgoDeck is not waiting. Start a new import from Library.");
  }, 8000);
  async function receive(event: MessageEvent) {
    if (
      event.source !== parent ||
      !/^http:\/\/127\.0\.0\.1:\d+$/.test(event.origin) ||
      event.data?.type !== "algodeck:request" ||
      event.data.list !== list ||
      typeof event.data.request !== "string"
    )
      return;
    window.removeEventListener("message", receive);
    clearTimeout(timer);
    const reply = {
      type: "algodeck:solved",
      request: event.data.request,
      list,
    };
    try {
      const links = await collect(expected);
      parent!.postMessage({ ...reply, links }, event.origin);
      parent!.focus();
      alert(
        links.length +
          " solved problems found. Return to AlgoDeck to review the matches.",
      );
    } catch (e) {
      const error =
        e instanceof Error ? e.message : "Unable to read this list.";
      parent!.postMessage({ ...reply, error }, event.origin);
      alert(error);
    }
  }
  window.addEventListener("message", receive);
}
connect();

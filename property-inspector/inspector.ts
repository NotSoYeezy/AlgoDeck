import {
  catalog,
  isSelector,
  isStatistic,
  accents,
  views,
  type Kind,
} from "../src/actions/catalog.ts";
import type { Settings } from "../src/domain/model.ts";
function connect(
  port: string,
  uuid: string,
  event: string,
  _info: string,
  actionInfo: string,
) {
  const info = JSON.parse(actionInfo);
  const k = info.action.split(".").pop() as Kind;
  const settings = { ...info.payload.settings };
  const ws = new WebSocket("ws://127.0.0.1:" + port);
  ws.onopen = () => ws.send(JSON.stringify({ event, uuid }));
  const root = document.querySelector("main")!;
  root.replaceChildren();
  function text(tag: string, value: string) {
    const el = document.createElement(tag);
    el.textContent = value;
    root.append(el);
  }
  function field(
    key: keyof Settings,
    name: string,
    type: string | readonly string[] = "text",
    fallback: string | number | boolean = "",
    placeholder = "",
    max = 240,
  ) {
    const label = document.createElement("label");
    label.textContent = name;
    const input =
      typeof type === "string"
        ? document.createElement("input")
        : document.createElement("select");
    if (input instanceof HTMLInputElement) {
      input.type = String(type);
      input.placeholder = placeholder;
      if (type === "number") {
        input.min = "0";
        input.max = String(max);
      }
      if (type === "checkbox") input.checked = settings[key] ?? fallback;
    } else for (const item of type) input.add(new Option(item, item));
    input.value = String(settings[key] ?? fallback);
    input.onchange = () => {
      if (!input.reportValidity() || ws.readyState !== WebSocket.OPEN) return;
      if (type === "checkbox" && input instanceof HTMLInputElement)
        settings[key] = input.checked;
      else if (!input.value.trim()) delete settings[key];
      else
        settings[key] =
          type === "number" ? Number(input.value) : input.value.trim();
      ws.send(
        JSON.stringify({
          event: "setSettings",
          context: uuid,
          payload: settings,
        }),
      );
    };
    label.append(input);
    root.append(label);
  }
  text("h3", catalog[k][0]);
  if (k === "track")
    text(
      "p",
      "Pair AlgoDeck Companion in Dashboard → Library. Press this key with a LeetCode or NeetCode problem open in the paired browser.",
    );
  if (k === "infobar") field("view", "Show", views, "Session");
  field("label", "Label", "text", "", catalog[k][1]);
  if (k !== "infobar")
    field("color", "Accent", "color", accents[k] || "#5ce1ad");
  if (isSelector(k) || k === "mock" || (isStatistic(k) && k !== "countdown")) {
    field("collection", "Collection", "text", "", "All · e.g. blind75");
    if (k !== "mock")
      field("difficulty", "Difficulty", "text", "", "Easy, Medium, Hard");
    if (k !== "topicprogress")
      field("topics", "Topics", "text", "", "Trees, DP");
  }
  if (isSelector(k) || k === "mock") {
    field("company", "Companies", "text", "", "Imported tags");
    field("status", "Status", ["All", "Solved", "Unsolved"], "All");
    field("recent", "Exclude days", "number", 0, "", 36500);
    field("premium", "Hide premium", "checkbox", true);
    if (isSelector(k)) {
      field("start", "Start timer", "checkbox", true);
      field("shared", "Follow topic", "checkbox", true);
    }
    text(
      "p",
      "Separate multiple values with commas. Leave Collection blank for all problems or use neetcode150, blind75 or extended.",
    );
  }
  if (k === "topic" || k === "topicprogress")
    field(
      "topic",
      "Topic",
      "text",
      "",
      k === "topic" ? "Blank clears selection" : "Selected topic",
    );
  if (k === "finish")
    field("rating", "Rating", ["Good", "Easy", "Hard", "Again"], "Good");
  if (["finish", "again", "hard", "good", "easy"].includes(k))
    field("optimal", "Optimal?", ["Unknown", "Yes", "No"], "Unknown");
  if (
    [
      "average",
      "success",
      "progress",
      "topicprogress",
      "heatmap",
      "streak",
    ].includes(k)
  )
    field("days", "Last N days", "number", 0, "", 36500);
  if (k === "goal") field("goal", "Target", "number", "", "Use dashboard", 999);
  if (k === "countdown") field("date", "Interview", "date");
  if (k === "mock") {
    field("minutes", "Minutes", "number", 60);
    field("distribution", "Problems", "text", "Medium, Medium");
    text("p", "One difficulty per problem, up to 20. Rate or skip to advance.");
  }
  if (k === "pomodoro") {
    field("work", "Work (min)", "number", 25);
    field("short", "Short (min)", "number", 5);
    field("long", "Long (min)", "number", 15);
    field("cycles", "Cycles", "number", 4, "", 24);
    field("notify", "OS alerts", "checkbox", false);
    text("p", "Tap to start or pause. Changes apply to the next set.");
  }
}
Object.assign(window, { connectElgatoStreamDeckSocket: connect });

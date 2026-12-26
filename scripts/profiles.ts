import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { TextReader, Uint8ArrayWriter, ZipWriter } from "@zip.js/zip.js";
import { DeviceType } from "@elgato/streamdeck";
import {
  catalog,
  pluginId,
  type Kind,
  type views,
} from "../src/actions/catalog.ts";
import type { Settings } from "../src/domain/model.ts";

type Key = Exclude<Kind, "infobar"> | { topic: string };
type Row = [Key, Key, Key, Key];
type Page = {
  name: string;
  top: Row;
  bottom: Row;
  view: (typeof views)[number];
};
const ratings: Row = ["again", "hard", "good", "easy"];
const profiles: Record<string, Page[]> = {
  "AlgoDeck Neo Starter": [
    {
      name: "Starter",
      top: ["random", "timer", "pause", "dashboard"],
      bottom: ratings,
      view: "Daily goal",
    },
  ],
  "AlgoDeck Neo Practice": [
    {
      name: "Practice",
      top: ["random", "review", "weakest", "track"],
      bottom: ["timer", "mock", "pomodoro", "dashboard"],
      view: "Daily goal",
    },
    {
      name: "Session",
      top: ["pause", "hint", "solution", "skip"],
      bottom: ratings,
      view: "Session",
    },
    {
      name: "Progress",
      top: ["progress", "goal", "streak", "countdown"],
      bottom: ["average", "success", "queue", "heatmap"],
      view: "Pomodoro",
    },
    {
      name: "Topics",
      top: [
        { topic: "Trees" },
        { topic: "Graphs" },
        { topic: "Sliding Window" },
        { topic: "Stack" },
      ],
      bottom: [
        { topic: "Binary Search" },
        { topic: "DP" },
        { topic: "Backtracking" },
        { topic: "" },
      ],
      view: "Review queue",
    },
  ],
};

async function archive(name: string, pages: Page[], version: string) {
  const zip = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });
  const root = randomUUID().toUpperCase() + ".sdProfile/";
  const ids = pages.map(() => randomUUID());
  const fallback = randomUUID();
  const json = (path: string, data: unknown) =>
    zip.add(
      root + path + "manifest.json",
      new TextReader(JSON.stringify(data)),
    );
  await json("", {
    Device: { Model: "20GBJ9901", UUID: "" },
    Name: name,
    Pages: { Current: ids[0], Default: fallback, Pages: ids },
    Version: "3.0",
  });
  function action(kind: Kind, settings: Settings = {}) {
    return {
      ActionID: randomUUID(),
      LinkedTitle: true,
      Name: catalog[kind][0],
      Plugin: { Name: "AlgoDeck", UUID: pluginId, Version: version },
      Resources: null,
      Settings: settings,
      State: 0,
      States: [{ ShowTitle: false }],
      UUID: pluginId + "." + kind,
    };
  }
  // Stream Deck stores its empty default controller layer outside the visible pages.
  for (const [index, id] of [...ids, fallback].entries()) {
    const page = pages[index];
    const keys: Record<string, ReturnType<typeof action>> = {};
    if (page) {
      [page.top, page.bottom].forEach((row, y) =>
        row.forEach((key, x) => {
          keys[x + "," + y] =
            typeof key === "string" ? action(key) : action("topic", key);
        }),
      );
    }
    const dir = "Profiles/" + id.toUpperCase() + "/";
    await zip.add(root + dir + "Images/", undefined, { directory: true });
    await json(dir, {
      Controllers: [
        { Type: "Keypad", Actions: keys },
        {
          Type: "Neo",
          Actions: page
            ? { "1,0": action("infobar", { view: page.view }) }
            : {},
        },
      ],
      Icon: "",
      Name: page?.name ?? "",
    });
  }
  return zip.close();
}

export async function buildProfiles(out: string, version: string) {
  mkdirSync(out + "profiles", { recursive: true });
  mkdirSync("dist/profiles", { recursive: true });
  const entries = [];
  for (const [name, pages] of Object.entries(profiles)) {
    const bytes = await archive(name, pages, version);
    const path = "profiles/" + name;
    for (const folder of [out, "dist/"])
      writeFileSync(folder + path + ".streamDeckProfile", bytes);
    entries.push({
      Name: path,
      DeviceType: DeviceType.StreamDeckNeo,
      AutoInstall: true,
      DontAutoSwitchWhenInstalled: true,
      Readonly: false,
    });
  }
  return entries;
}

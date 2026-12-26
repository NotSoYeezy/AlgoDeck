import { readFileSync } from "node:fs";
import { TextWriter, Uint8ArrayReader, ZipReader } from "@zip.js/zip.js";
import { expect, test } from "vitest";
import { pluginId, views } from "../src/actions/catalog.ts";

const folder = pluginId + ".sdPlugin/";
const manifest = JSON.parse(readFileSync(folder + "manifest.json", "utf8"));
const positions = ["0,0", "1,0", "2,0", "3,0", "0,1", "1,1", "2,1", "3,1"];

test.each([
  { name: "AlgoDeck Neo Starter", pages: ["Starter"] },
  {
    name: "AlgoDeck Neo Practice",
    pages: ["Practice", "Session", "Progress", "Topics"],
  },
])(
  "$name includes a complete Neo layout and a matching standalone download",
  async ({ name, pages }) => {
    const path = "profiles/" + name;
    expect(manifest.Profiles).toContainEqual({
      Name: path,
      DeviceType: 9,
      Readonly: false,
      AutoInstall: true,
      DontAutoSwitchWhenInstalled: true,
    });
    const file = path + ".streamDeckProfile";
    const bytes = readFileSync(folder + file);
    expect(bytes.equals(readFileSync("dist/" + file))).toBe(true);
    const zip = new ZipReader(new Uint8ArrayReader(bytes), {
      useWebWorkers: false,
    });
    try {
      const entries = await zip.getEntries();
      const root = entries.find((e) =>
        /^[^/]+\.sdProfile\/manifest\.json$/.test(e.filename),
      )!.filename;
      async function read(path: string) {
        const entry = entries.find((e) => e.filename === path);
        if (!entry || entry.directory) throw Error("Missing " + path);
        return JSON.parse(
          await entry.getData(new TextWriter(), { checkSignature: true }),
        );
      }
      const profile = await read(root);
      expect(profile).toMatchObject({
        Name: name,
        Version: "3.0",
        Device: { Model: "20GBJ9901", UUID: "" },
      });
      const ids: string[] = profile.Pages.Pages;
      expect(ids).toHaveLength(pages.length);
      expect(profile.Pages.Current).toBe(ids[0]);
      expect(ids).not.toContain(profile.Pages.Default);
      const actionIds = new Set<string>();
      for (const [i, id] of [...ids, profile.Pages.Default].entries()) {
        const page = await read(
          root.replace(
            "manifest.json",
            "Profiles/" + id.toUpperCase() + "/manifest.json",
          ),
        );
        const [keys, bar] = page.Controllers;
        expect(keys.Type).toBe("Keypad");
        expect(bar.Type).toBe("Neo");
        if (id === profile.Pages.Default) {
          expect(keys.Actions).toEqual({});
          expect(bar.Actions).toEqual({});
          continue;
        }
        expect(page.Name).toBe(pages[i]);
        expect(Object.keys(keys.Actions).sort()).toEqual([...positions].sort());
        const actions = positions.map((p) => keys.Actions[p]);
        const strip = bar.Actions["1,0"];
        expect(strip.UUID).toBe(pluginId + ".infobar");
        expect(views).toContain(strip.Settings.view);
        for (const action of [...actions, strip]) {
          expect(action.Plugin).toMatchObject({
            UUID: pluginId,
            Version: manifest.Version,
          });
          expect(manifest.Actions).toContainEqual(
            expect.objectContaining({
              UUID: action.UUID,
              Controllers: [action === strip ? "Neo" : "Keypad"],
            }),
          );
          actionIds.add(action.ActionID);
        }
        if (page.Name === "Starter" || page.Name === "Session")
          expect(actions.slice(4).map((a) => a.UUID)).toEqual(
            ["again", "hard", "good", "easy"].map((k) => pluginId + "." + k),
          );
        if (page.Name === "Topics")
          expect(actions.map((a) => a.Settings.topic)).toEqual([
            "Trees",
            "Graphs",
            "Sliding Window",
            "Stack",
            "Binary Search",
            "DP",
            "Backtracking",
            "",
          ]);
      }
      expect(actionIds.size).toBe(pages.length * 9);
    } finally {
      await zip.close();
    }
  },
);

import { glyph } from "../src/rendering/glyphs.ts";
import { build } from "esbuild";
import { Resvg } from "@resvg/resvg-js";
import { readFileSync } from "node:fs";
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { pluginId, catalog, kinds } from "../src/actions/catalog.ts";
import { svg } from "../src/rendering/keys.ts";
import pkg from "../package.json" with { type: "json" };
import { buildProfiles } from "./profiles.ts";
const out = pluginId + ".sdPlugin/";
for (const dir of ["bin", "imgs", "ui", "dashboard"])
  mkdirSync(out + dir, { recursive: true });
const bundled = [
  "@elgato/streamdeck",
  "@elgato/utils",
  "@streamdeck/core",
  "ws",
  "zod",
];
writeFileSync(
  out + "THIRD-PARTY-NOTICES.txt",
  "Extended catalog metadata: https://github.com/neenza/leetcode-problems/tree/16c26d1bcfdc17a0290f7083e86c4e9387b2e248/problems\n\n" +
    bundled
      .map(
        (name) =>
          name +
          "\n" +
          readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
      )
      .join("\n\n"),
);
const manifest = {
  $schema: "https://schemas.elgato.com/streamdeck/plugins/manifest.json",
  Name: "AlgoDeck",
  UUID: pluginId,
  Author: "AlgoDeck contributors",
  Version: pkg.version + ".0",
  Profiles: await buildProfiles(out, pkg.version + ".0"),
  Description:
    "Practice algorithms locally with timed sessions, scheduled reviews and progress tracking.",
  Category: "AlgoDeck",
  CategoryIcon: "imgs/mark",
  Icon: "imgs/logo",
  CodePath: "bin/plugin.mjs",
  PropertyInspectorPath: "ui/index.html",
  SDKVersion: 3,
  Software: { MinimumVersion: "7.6" },
  Nodejs: { Version: "24" },
  OS: [
    { Platform: "windows", MinimumVersion: "10" },
    { Platform: "mac", MinimumVersion: "13" },
  ],
  Actions: kinds.map((k) => {
    const [Name, title, value] = catalog[k];
    writeFileSync(out + "imgs/" + k + ".svg", svg(k, { title, value }));
    writeFileSync(
      out + "imgs/" + k + "-list.svg",
      '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="-2 -2 28 28">' +
        glyph(k) +
        "</svg>",
    );
    return {
      UUID: pluginId + "." + k,
      Name,
      Icon: "imgs/" + k + "-list",
      Controllers: [k === "infobar" ? "Neo" : "Keypad"],
      States: [{ Image: "imgs/" + k, ShowTitle: false }],
      SupportedInMultiActions: false,
      UserTitleEnabled: false,
    };
  }),
};
writeFileSync(out + "manifest.json", JSON.stringify(manifest, null, 2));
for (const width of [256, 512])
  writeFileSync(
    out + "imgs/logo" + (width === 512 ? "@2x" : "") + ".png",
    new Resvg(readFileSync("assets/logo.svg"), {
      fitTo: { mode: "width", value: width },
    })
      .render()
      .asPng(),
  );
for (const [file, target] of [
  ["assets/neo.json", "neo.json"],
  ["assets/logo.svg", "imgs/logo.svg"],
  ["assets/mark.svg", "imgs/mark.svg"],
  ["property-inspector/index.html", "ui/index.html"],
  ["src/dashboard/index.html", "dashboard/index.html"],
  ["src/dashboard/style.css", "dashboard/style.css"],
])
  copyFileSync(file, out + target);
await build({
  entryPoints: ["src/plugin.ts"],
  platform: "node",
  target: "node24",
  bundle: true,
  minifySyntax: true,
  format: "esm",
  banner: {
    js: "import {createRequire} from 'node:module'; const require=createRequire(import.meta.url);",
  },
  outfile: out + "bin/plugin.mjs",
});
const reader = await build({
  entryPoints: ["src/integrations/neetcode-reader.ts"],
  target: "chrome120",
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
});
await build({
  define: { NEETCODE_READER: JSON.stringify(reader.outputFiles[0].text) },
  entryPoints: {
    "ui/inspector": "property-inspector/inspector.ts",
    "dashboard/client": "src/dashboard/client.ts",
  },
  target: "chrome140",
  bundle: true,
  outdir: out,
});
const extensionPath = "dist/algodeck-browser/";
mkdirSync(extensionPath, { recursive: true });
for (const name of ["manifest.json", "popup.html", "popup.css"])
  copyFileSync("extension/" + name, extensionPath + name);
writeFileSync(
  extensionPath + "icon.png",
  new Resvg(readFileSync("assets/logo.svg"), {
    fitTo: { mode: "width", value: 128 },
  })
    .render()
    .asPng(),
);
await build({
  entryPoints: ["extension/worker.ts", "extension/popup.ts"],
  bundle: true,
  target: "chrome120",
  outdir: extensionPath,
});

# Build and test AlgoDeck

[Back to the README](../README.md) · [User guide](guide.md)

Use Node.js 24.11+ and npm in the repository root. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

```sh
npm ci
npm run lint
npx prettier --check .
npm test
npm run pack
```

The installer, profiles, extension build and dependency directory are generated locally and excluded from Git. The [CI workflow](../.github/workflows/ci.yml) builds on Windows and macOS and uploads the plugin, Neo profiles and companion separately.

| Command             | Result                                                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`     | Type-checks the project and builds `com.algodeck.practice.sdPlugin/` and `dist/algodeck-browser/`.                                                         |
| `npm run validate`  | Rebuilds and checks the plugin with Elgato CLI.                                                                                                            |
| `npm run pack`      | Validates and creates or replaces `com.algodeck.practice.streamDeckPlugin` in the project root.                                                            |
| `npm run dev`       | Builds and links the plugin folder into Stream Deck. Avoid linking alongside an installed release with the same UUID. Restart the plugin after rebuilding. |
| `npm run dashboard` | Prints a local preview URL. Its in-memory database is discarded when the process exits. Browser pairing requires the running plugin.                       |
| `npm run format`    | Formats source files with Prettier.                                                                                                                        |

Edit the source in [src](../src), [property-inspector](../property-inspector), and [extension](../extension). The [build script](../scripts/build.mjs) generates the manifest from the [action catalog](../src/actions/catalog.ts). Reload an unpacked browser extension after rebuilding.

## Neo profiles

Edit [the layout definitions](../scripts/profiles.ts) to change a row or Infobar view. Each build generates both editable profiles in the plugin's `profiles/` folder and copies them to `dist/profiles/` for standalone import. No local device identifier or personal profile is needed. The [profile tests](../tests/profiles.test.ts) open the archives and check page references, action registration, coordinates, settings and standalone copies.

For a hardware check, accept the profiles on a fresh install and verify the current profile stays selected. Switch to Starter and finish a problem. In Practice, select a topic on page four, start a problem on page one and rate it on page two. Check that the Infobar changes with each page and that the attempt appears once in History.

## GitHub packages

Pushes, pull requests and **Actions → Check AlgoDeck → Run workflow** build the installer, profiles and companion on Windows and macOS. Download artifacts from the completed run and extract them before installation.

Pushing a tag matching `v` plus the version in `package.json` (for example, `v0.5.1`) also creates a **draft** GitHub Release after both builds pass. The draft includes the cross-platform `com.algodeck.practice.streamDeckPlugin` installer, both standalone `.streamDeckProfile` files and `AlgoDeck-Companion.zip` with its manifest at the ZIP root. Review the draft and publish it when ready.

## Refresh the problem catalog

Normal builds use the committed [catalog](../datasets/catalog.json) offline. To reproduce the August 15, 2025 snapshot from [neenza/leetcode-problems](https://github.com/neenza/leetcode-problems/tree/16c26d1bcfdc17a0290f7083e86c4e9387b2e248/problems), run these commands from the project root.

```sh
git clone https://github.com/neenza/leetcode-problems.git .preview/neenza-source
git -C .preview/neenza-source checkout 16c26d1bcfdc17a0290f7083e86c4e9387b2e248
npm run catalog -- .preview/neenza-source/problems
```

The generator uses the displayed LeetCode ID (`frontend_id`), title, slug, difficulty and topic names. It keeps [curated metadata](../datasets/neetcode150.json) for overlapping IDs and normalizes common topic names to match existing filters. Of 2,913 source entries, 143 overlap and 2,770 join the `extended` collection. The other seven curated entries are premium. The source does not label premium problems. Review the snapshot, source terms, counts and tests before switching revisions. Keep the upstream checkout outside the plugin and out of Git.

## Test coverage

- `npm test` rebuilds and runs Vitest. The SDK test starts the bundled plugin in a temporary home directory and simulates the WebSocket host. Set `STREAMDECK_NODE` to an embedded Node executable to check a particular runtime.
- `npm run test:browser` checks the dashboard, imports, and Property Inspector using installed Chrome. Screenshots go to `.preview/`.
- Run `npx playwright-core install chromium --no-shell` once, then `npm run test:extension`. The test pairs the unpacked extension in an isolated profile, serves offline problem pages, and sends simulated key presses. Set `CHECK_IDLE=1` to include a 35-second idle interval.

For a hardware check, install the package in Stream Deck, build the [starter layout](../README.md#your-first-session), and try a complete attempt. Check key and Infobar legibility, page changes, timer recovery after sleep, mock expiry, browser pairing, notifications, and restoring a backup with test data.

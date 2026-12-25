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

The installer, extension build, and dependency directory are generated locally and excluded from Git. The [CI workflow](../.github/workflows/ci.yml) builds on Windows and macOS and uploads the plugin and companion separately.

| Command             | Result                                                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`     | Type-checks the project and builds `com.algodeck.practice.sdPlugin/` and `dist/algodeck-browser/`.                                                         |
| `npm run validate`  | Rebuilds and checks the plugin with Elgato CLI.                                                                                                            |
| `npm run pack`      | Validates and creates or replaces `com.algodeck.practice.streamDeckPlugin` in the project root.                                                            |
| `npm run dev`       | Builds and links the plugin folder into Stream Deck. Avoid linking alongside an installed release with the same UUID. Restart the plugin after rebuilding. |
| `npm run dashboard` | Prints a local preview URL. Its in-memory database is discarded when the process exits. Browser pairing requires the running plugin.                       |
| `npm run format`    | Formats source files with Prettier.                                                                                                                        |

Edit the source in [src](../src), [property-inspector](../property-inspector), and [extension](../extension). The [build script](../scripts/build.mjs) generates the manifest from the [action catalog](../src/actions/catalog.ts). Reload an unpacked browser extension after rebuilding.

## Test coverage

- `npm test` rebuilds and runs Vitest. The SDK test starts the bundled plugin in a temporary home directory and simulates the WebSocket host. Set `STREAMDECK_NODE` to an embedded Node executable to check a particular runtime.
- `npm run test:browser` checks the dashboard, imports, and Property Inspector using installed Chrome. Screenshots go to `.preview/`.
- Run `npx playwright-core install chromium --no-shell` once, then `npm run test:extension`. The test pairs the unpacked extension in an isolated profile, serves offline problem pages, and sends simulated key presses. Set `CHECK_IDLE=1` to include a 35-second idle interval.

For a hardware check, install the package in Stream Deck, build the [starter layout](../README.md#your-first-session), and try a complete attempt. Check key and Infobar legibility, page changes, timer recovery after sleep, mock expiry, browser pairing, notifications, and restoring a backup with test data.

# AlgoDeck

Local algorithm practice for Elgato Stream Deck Neo. Pick a problem, track focused time and rate a session from your keys. The plugin shares one SQLite history across profiles and opens LeetCode in your default browser. It needs no credentials or hosted service.

## Install

1. Install Stream Deck **7.6 or later** on Windows 10+ or macOS 13+. The host supplies Node 24. Developer tools are only needed to build from source.
2. Double-click `com.algodeck.practice.streamDeckPlugin` and confirm installation in Stream Deck. To produce the installer from a checkout, see [Build](#build).
3. Find **AlgoDeck** in the actions list. Drag **Random Problem**, **Session Timer**, **Pause / Resume**, **Again**, **Hard**, **Good**, **Easy** and **Open Dashboard** to the eight keys.
4. Drag **Neo Infobar** to the display and select a view in its inspector. The first view shows the current problem number and elapsed time. You can replace Session Timer with Skip Problem if you prefer.
5. Press Random Problem. Work in the browser, then press exactly one rating. Open Dashboard → History shows the recorded attempt and scheduled date. If the browser did not open, tap Session Timer to reopen the active problem.

No profile or key assignment is changed automatically. Use the Neo touch points to navigate pages. [Elgato restricts automatic switching](https://docs.elgato.com/streamdeck/sdk/guides/profiles/) to bundled profiles.

## Track a problem already open in Chrome or Edge

The optional **AlgoDeck Companion** extension works with the **Track Current Problem** key in v0.4.0. Use a recent Chromium browser (120+). Keep Stream Deck running. No separate startup task is needed.

1. Install the updated Stream Deck plugin. Drag **Track Current Problem** onto a key.
2. Keep the unpacked browser extension folder in a permanent location. If using the repository, run `npm run build` and use **`dist/algodeck-browser`**. For a downloaded extension ZIP, extract it first.
3. Visit `chrome://extensions` in Chrome or `edge://extensions` in Edge. Enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`, `popup.html` and `worker.js`. Pin AlgoDeck Companion.
4. Press the new key to open pairing, or open **Dashboard → Library → Browser companion**. Select **Generate code**, then **Copy code**. Open the extension, paste the private code and select **Pair browser**. Once it says **Connected**, close the dashboard.
5. Open a LeetCode or NeetCode problem in the paired browser. Press **Track Current Problem**. The key shows the LeetCode ID and elapsed time. Use the existing pause, hint, solution, rating and skip keys as usual. After starting a session, changing tabs leaves it running on the original problem.

The key uses the active tab of the paired browser's last focused window. It recognizes HTTPS problem pages under `/problems/<slug>` on leetcode.com and neetcode.io, including www hosts. It does not inspect the page or detect submissions. For a new problem, the dashboard asks for LeetCode metadata. Verify the ID, title, slug and difficulty. For NeetCode, enter the corresponding LeetCode slug if it differs. **Save & start** adds the problem to the `browser` collection and remembers the mapping. A NeetCode-only task without a LeetCode equivalent cannot be tracked this way.

**Privacy and connection.** The extension requests host access for the two problem sites, local storage for pairing and alarms for reconnection. It has no history or cookies permission. A paired loopback WebSocket uses a separate local port and an authenticated handshake. Only a key request asks for a problem. The reply contains the site and slug, without query strings, page contents or account credentials. Other sites and private tabs return no problem. The pairing secret is stored locally in the extension and in `practice.sqlite.browser` beside the database. Keep it private. Backups exclude the pairing.

**Troubleshooting.** Allow access to both problem sites in extension settings. Use one paired browser profile at a time. After restarting Stream Deck, wait about 30 seconds or open the extension to reconnect. If the pairing port is unavailable, choose **Replace code** and pair again. **Disconnect browser** revokes the code, while **Forget pairing** clears it in the extension. The standalone preview dashboard has no browser pairing.

## Suggested pages

Each line is one row of four keys. Use the same actions on more than one page with different settings.

| Page     | Top row                                                         | Bottom row                                                          |
| -------- | --------------------------------------------------------------- | ------------------------------------------------------------------- |
| Practice | Random Problem · Smart Review · Company Problem · Weakest Topic | Collection Progress · Streak · Mock Interview · Open Dashboard      |
| Session  | Pause / Resume · Mark Hint Used · Open Solution · Skip Problem  | Again · Hard · Good · Easy                                          |
| Stats    | Collection Progress · Daily Goal · Streak · Interview Countdown | Average Solve Time · Success Rate · Review Queue · Activity Heatmap |
| Topics   | Trees · Graphs · Sliding Window · Stack                         | Binary Search · DP · Backtracking · All topics                      |

For Topics, place eight Topic Selector actions, each configured with one topic. Leave the last blank to clear the filter. Tap an active topic again to deselect it.

## Practice controls

- **Random Problem** samples matching IDs. **Next Problem** moves forward by ID and wraps. **Weakest Topic** chooses the lowest historical success rate among eligible topics, falling back to random for a new history. **Company Problem** requires an imported company tag.
- Enter comma-separated difficulty, topic and company names. Values within one field are alternatives. Different fields intersect. Matching ignores case. Select one collection ID, solved status and a rolling exclusion window in days. Premium problems are hidden by default. Follow topic adds the shared filter. Turn it off for a dedicated shortcut.
- Turn off Start timer to browse first. **Start Session** starts the selected problem or reopens the running one. A new selection cannot replace a live session. Sessions survive restarts. Elapsed time includes time away unless paused. Hints and solution opens are explicitly recorded. **Skip Problem** stores elapsed time without rescheduling.
- A rating completes a running or paused session. **Finish Session** is a shortcut for the chosen rating, initially Good. Each rating key can also record whether your complexity was optimal. Again schedules 1 day, Hard 3, Good 7 and Easy 14. Subsequent successes multiply the previous interval by 1.3, 2 or 2.5 respectively, rounded up, with the initial duration as a floor. Again resets the successful streak. Each review day is 24 hours.
- **Smart Review** chooses due failures first, then other due work, then failed attempts awaiting their first retry. It alerts if the filtered queue is empty. **Review Queue** counts only currently due items.
- **Mock Interview** defaults to 60 minutes and two Medium problems. Enter one difficulty per problem, e.g. `Easy, Medium, Hard`. A set requires enough distinct eligible problems. Rating or skipping opens the next item. The countdown continues across restarts. At expiry the current item is skipped. The key shows the final score and History lists each run. Topic labels are hidden during the mock. The plugin blocks hints, solutions and pausing. The external website stays under your control.
- **Pomodoro** starts, pauses or resumes one shared clock. Defaults are 25 minutes of work, 5 minutes between work periods and 15 minutes after the fourth. The set ends after the long break. Reset Pomodoro clears it. Optional OS notifications use Windows notification area balloons or macOS Notification Center. System permissions and focus modes apply.
- **Neo Infobar** is display-only. Choose Session, Daily goal, Interview, Pomodoro, Streak, Review queue or Mock. Each has a separate standard key equivalent. Statistic keys open the dashboard when pressed.

## Import existing solves from LeetCode and NeetCode

### Read your NeetCode checkmarks

1. In AlgoDeck **Dashboard → Library**, drag **AlgoDeck · Get solves** to your browser's bookmarks bar once. Use the same browser profile in which your NeetCode progress is visible.
2. Select NeetCode 150, Blind 75 or NeetCode 250 and press **Open NeetCode**. Leave the dashboard open. Allow the new tab if prompted. If you have to sign in, you may need to open the list from AlgoDeck again.
3. Check that the page shows your solved count. Clear filters and use the grouped topic view. Click the bookmark in that NeetCode tab within five minutes.
4. Return to the dashboard. Review the matched problems and choose **Mark … as solved**. Repeat steps 2–4 whenever you want to bring in additional solves. Removing a checkmark on NeetCode does not erase any local progress.

The bookmark runs on demand. It expands collapsed groups, reads the solved controls, checks the row count against the list size and the selected items against the solved total, then closes the groups it opened. Only solved problem URLs go back to the paired local tab. It never requests those URLs, reads cookies, or writes to your account. The installed catalog covers the 150 set. Other items, including additional NeetCode 250 problems, need their metadata imported first. Unmatched links are listed for review.

If a browser blocks bookmark scripts, a sign-in redirect disconnects the tabs, or the website layout changes, use the manual option below. Recreate the bookmark after a reader update.

### Paste a solved list or load a file

Open **Dashboard → Library → Import solved problems**. Copy only completed items from your own lists. Text copied from an entire page can lose its checkbox states. Each recognized title is treated as completed, so check the preview before saving.

1. Paste one title, slug or problem link per line. You can mix both sites. Other options include comma-separated LeetCode IDs, a text file or a JSON array such as `[1, "contains-duplicate", "Valid Anagram"]`.
2. Select **Preview matches**. Check the titles, deselect any incorrect matches and inspect skipped entries. Repeated entries and existing solves are ignored.
3. Choose **Mark … as solved**. The Library problem table also offers **Mark solved** and **Undo import** for individual corrections. Undo leaves rated sessions intact.

The importer matches the local catalog and known NeetCode aliases. Use a LeetCode ID for unfamiliar names. For a problem outside the catalog, import its metadata first under Collections. Files and text stay local.

Imported checkmarks affect solved filters, difficulty counts and all-time collection and topic progress. They carry no dates or ratings, so daily goals, streaks, date-filtered charts, success rates and review dates are unchanged. To review previous work, set a Random Problem key to **Solved** and rate your next attempt. Full backups include imported solves.

## Dashboard and collections

Open Dashboard launches a server on an ephemeral port at 127.0.0.1. Open a fresh link from the device after a restart. Requests use a strict Host check. Writes also require the same Origin, JSON content type and a per-process token. Local processes on the same computer can access the dashboard. Backups and SQLite files contain unencrypted personal history.

Set the interview date, IANA time zone (e.g. Europe/Warsaw) and daily goal under **Library**. The goal counts distinct solved IDs each day. Any rated attempt counts toward the daily streak. A day in progress does not break yesterday's streak. Only Hard, Good and Easy count as solves. Study time includes skipped and running sessions and splits at local midnight. Weekly study time covers today and six previous days. A date range of zero means all history.

The bundled [catalog](datasets/catalog.json) is a hand-maintained metadata snapshot with IDs for [NeetCode 150](https://neetcode.io/practice/practice/neetcode150) and [Blind 75](https://neetcode.io/practice/practice/blind75). Use `neetcode150` or `blind75`. Titles, membership, tags, difficulty and premium flags can change. This is an independent project. It includes no problem descriptions, paid solutions or proprietary company lists.

Import [sample.json](datasets/sample.json) to add a `starter` collection. Library accepts a JSON array with up to 20,000 distinct IDs and a 16 MiB request limit. Add your own company names to `companies`. Only import data you are permitted to use.

```json
[
  {
    "id": 124,
    "title": "Binary Tree Maximum Path Sum",
    "slug": "binary-tree-maximum-path-sum",
    "difficulty": "Hard",
    "topics": ["Trees", "DFS"],
    "collections": ["my-interview"],
    "companies": ["Example"],
    "premium": false
  }
]
```

Matching IDs update metadata and merge company and collection tags. Conflicting slugs reject the batch. Removing a collection only removes the tag. Export a collection to reuse its metadata. Download backup saves the full practice state. **Restore backup replaces all local practice state** after confirmation. Export Stream Deck profiles separately to preserve key placement and inspector settings.

- Windows data file at `%APPDATA%\AlgoDeck\practice.sqlite`
- macOS data file at `~/Library/Application Support/AlgoDeck/practice.sqlite`

Stop Stream Deck before copying database files directly. Keep any adjacent WAL files with the database. Manual ratings and statistics work offline. Browser problems require internet access. Automatic submission sync is deferred in view of [LeetCode's restrictions on automated access](https://leetcode.com/terms/).

## Build

Use Node 24.11+ and npm. On Windows use `npm.cmd` if PowerShell blocks npm.ps1.

```sh
npm ci
npm run lint
npm test
npm run pack
```

- `npm run build` type-checks strict TypeScript and creates `com.algodeck.practice.sdPlugin` with its manifest, icons, UI and bundled code. Edit the sources, as generated files are overwritten.
- `npm run validate` builds and checks the directory with Elgato CLI. `npm run pack` also creates or replaces the installer in the project root.
- `npm run dev` builds and links the directory into Stream Deck for development. Avoid linking alongside an installed release with the same UUID. Restart the plugin after rebuilding.
- `npm test` rebuilds and runs Vitest. The integration test launches the compiled plugin with a temporary home and simulated WebSocket host. Set `STREAMDECK_NODE` to an embedded Node executable to test a specific runtime.
- `npm run test:browser` runs an additional smoke test in installed Chrome. Screenshots go to `.preview`. `npm run dashboard` prints a preview URL using a separate in-memory database. Preview data vanishes when you stop it.
- `npx playwright-core install chromium --no-shell` installs the Chromium runtime for `npm run test:extension`. The test uses an isolated profile, local page fixtures, a simulated Stream Deck host and the built plugin. Set `CHECK_IDLE=1` to include a 35-second idle interval. Reload the unpacked extension in the browser after rebuilding it.
- `npm run format` runs Prettier. CI targets Windows and macOS.

## Before publishing

Verify installation and restart in the real Stream Deck application. Check legibility and clipping on physical keys and the Infobar, browser launching, multiple instances across pages, resume after sleep, mock expiry and OS alerts. Exercise backup and restore on a separate test account. Verify macOS behavior, catalog accuracy and third-party notices. Choose an appropriate project license and confirm publisher identity and reverse-DNS UUID before the first public release. No Marketplace submission or signing is included.

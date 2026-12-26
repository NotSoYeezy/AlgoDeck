# AlgoDeck

Practice coding interviews from your **Elgato Stream Deck Neo**. Press a key to open a LeetCode problem, pause the timer when you step away, and rate your attempt to schedule the next review.

<p align="center">
  <img src="docs/images/starter-keys.png" width="600" alt="Eight-key layout preview. Problem 124 has been running for 18 minutes and 42 seconds. The four rating keys show the next review interval.">
</p>

[Install](#install) · [First session](#your-first-session) · [Track a browser tab](#track-a-browser-tab) · [Import solves](#bring-your-progress) · [User guide](docs/guide.md) · [Troubleshooting](docs/guide.md#troubleshooting)

AlgoDeck starts with **2,920 problems**, including NeetCode 150 and Blind 75. Leave **Collection** blank to practice across your library, or enter `extended` for the 2,770 additional problems. You can add your own collections, run timed mock interviews, and see your history in a local dashboard. Stream Deck stores your progress on your computer. You can use the core features without a browser extension or an AlgoDeck account.

## Install

You need the **Stream Deck app 7.6 or later** on Windows 10+ or macOS 13+. The layout below fits the Neo's eight keys. You need internet access to open problems on LeetCode.

**If you have the installer**, double-click `com.algodeck.practice.streamDeckPlugin` and confirm installation in Stream Deck. The same installer works on Windows and macOS. Check [GitHub Releases](https://github.com/NotSoYeezy/AlgoDeck/releases) for published installers and the optional `AlgoDeck-Companion.zip`. You can skip the build steps.

**If you downloaded the source code**, install Node.js 24.11+ with npm. Open a terminal in the folder containing `package.json` and run the following commands.

```sh
npm ci
npm run pack
```

Double-click the resulting `com.algodeck.practice.streamDeckPlugin` in the project folder. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`. The build also creates the optional browser extension in `dist/algodeck-browser/`.

### Install a Neo profile

When Stream Deck offers the bundled profiles, accept the prompt and choose **AlgoDeck Neo Starter** in the profile selector. It puts a full practice session on one page. **AlgoDeck Neo Practice** adds [four pages for practice, session controls, progress and topics](docs/guide.md#neo-profiles). Both are editable. Installing them leaves your current profile selected.

Already installed AlgoDeck? If the profiles are missing, double-click the desired `.streamDeckProfile` file from the release or from `dist/profiles/` after a local build. Select your Neo when prompted.

## Your first session

**AlgoDeck Neo Starter** comes with this layout. To use your own profile instead, drag these actions from **AlgoDeck** onto a blank page.

| Row    | Key 1          | Key 2         | Key 3          | Key 4          |
| ------ | -------------- | ------------- | -------------- | -------------- |
| Top    | Random Problem | Session Timer | Pause / Resume | Open Dashboard |
| Bottom | Again          | Hard          | Good           | Easy           |

1. Press **Random Problem**. LeetCode opens in your default browser and the timer starts. Tap **Session Timer** to reopen the problem if you close the tab.
2. Solve the problem. Use **Pause / Resume** to exclude breaks. A running timer continues across restarts.
3. **Press one rating key** to finish. For example, **Good** on a first attempt schedules a review in seven days. AlgoDeck relies on your rating and does not detect accepted submissions.
4. Press **Open Dashboard → History** to check your time, result, and review date.

The Starter Infobar shows your daily goal. To free the timer key for **Smart Review**, set **Neo Infobar → Show** to **Session** and replace **Session Timer** with **Smart Review**.

### What the rating keys mean

The number on each key shows how long you'll wait if you choose that rating. **Hard**, **Good**, and **Easy** count as solves.

| Rating | When to use it                           | First review |
| ------ | ---------------------------------------- | ------------ |
| Again  | I couldn't solve it yet.                 | 1 day        |
| Hard   | I solved it with difficulty.             | 3 days       |
| Good   | I solved it independently.               | 7 days       |
| Easy   | I could explain and repeat the solution. | 14 days      |

You can also use **Skip Problem** to save the time spent and leave the review date unchanged. [See how later intervals work](docs/guide.md#reviews-and-ratings).

## Track a browser tab

Already looking at a problem? The optional **AlgoDeck Companion** extension lets **Track Current Problem** start a session for the active LeetCode or NeetCode tab.

1. Extract the companion ZIP to a folder you'll keep, or use `dist/algodeck-browser/` from the build. The folder should contain `manifest.json` and `worker.js`.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Enable **Developer mode**, choose **Load unpacked**, and select that folder. Pin AlgoDeck Companion.
3. Add **Track Current Problem** to a key. Press it to open **Library → Browser companion**. Select **Generate code → Copy code**.
4. Paste the code into the extension and choose **Pair browser**. Once it says **Connected**, you can close the dashboard.

<img src="docs/images/companion.png" width="318" alt="AlgoDeck Companion popup showing Connected and the Forget pairing button">

Open a problem and press **Track Current Problem**. Switching tabs won't change an active session. If the problem is new to your library, AlgoDeck asks for its details once. [More about new problems and pairing](docs/guide.md#browser-companion).

## Bring your progress

Open **Dashboard → Library** and choose the option that matches what you have.

| I have…                   | Use…                                                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checkmarks on NeetCode    | **Import from NeetCode**. Drag **AlgoDeck · Get solves** to your bookmarks bar, open the list from AlgoDeck, then click the bookmark on NeetCode. |
| A list of solved problems | **Import solved problems**. Paste IDs such as `1, 124, 206`, titles, or links. Preview the matches before saving.                                 |
| A collection of problems  | **Collections → Import JSON**. Try the [five-problem sample](datasets/sample.json) and set a key's collection to `starter`.                       |
| An AlgoDeck backup        | **Backups → Restore backup**. This replaces your local practice data. Download a current backup first.                                            |

Imported checkmarks count toward all-time progress and solved filters. They have no dates or ratings, so your streak and review schedule stay unchanged. [Import instructions and examples](docs/guide.md#import-progress).

To start practicing again with your imports intact, download a backup and choose **Library → Backups → Reset progress**. [See what gets cleared](docs/guide.md#backups-and-reset).

## Follow your progress

Press **Open Dashboard** or any statistics key. The server starts on demand and listens only on this computer. There's no extra startup task to configure. After restarting Stream Deck, press the key again for a fresh address.

![AlgoDeck dashboard with example data showing three of five problems solved today, study time, a 12-day streak, the activity calendar and solve-time trends](docs/images/dashboard.png)

Set your daily goal, time zone, and interview date under **Library → Practice settings**. The screenshot uses sample history. Your dashboard starts empty.

## More ways to practice

- [Configure filters and Neo pages](docs/guide.md#choose-a-problem) to keep a dedicated warm-up key or focus on a weak topic.
- [Run a mock interview](docs/guide.md#mock-interviews) with two Medium problems in 60 minutes, or choose your own mix.
- [Use Pomodoro](docs/guide.md#pomodoro) for work and break reminders.
- [Back up, restore, or reset your data](docs/guide.md#backups-and-reset) and check [what stays local](docs/guide.md#privacy).
- [Build and test the plugin](docs/development.md) or preview the dashboard without a device.

AlgoDeck is an independent project. The [bundled catalog](datasets/catalog.json) combines [NeetCode 150](https://neetcode.io/practice/practice/neetcode150) and [Blind 75](https://neetcode.io/practice/practice/blind75) with metadata from [neenza/leetcode-problems](https://github.com/neenza/leetcode-problems/tree/16c26d1bcfdc17a0290f7083e86c4e9387b2e248/problems) dated August 15, 2025. This offline snapshot has gaps and lacks premium flags for the additional problems. Problem statements and solutions remain on their respective sites.

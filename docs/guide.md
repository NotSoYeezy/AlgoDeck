# AlgoDeck user guide

[Install and start a session](../README.md#install) · [Reviews](#reviews-and-ratings) · [Browser companion](#browser-companion) · [Imports](#import-progress) · [Backups](#backups-and-reset) · [Troubleshooting](#troubleshooting)

## Choose a problem

Each key has its own settings. Select the key in Stream Deck to open its settings panel, also called the Property Inspector. All keys and pages share the same practice history and current session.

| Action                | What happens when you press it                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Random Problem        | Picks a random match from the local library. Leave Collection blank to include all your collections.                |
| Next Problem          | Goes to the next matching LeetCode ID, wrapping around after the last one.                                          |
| Smart Review          | Opens a [scheduled review](#reviews-and-ratings) or an earlier retry after an **Again** rating.                     |
| Weakest Topic         | Picks from the eligible topic with the lowest historical success rate. With no relevant history, it picks randomly. |
| Company Problem       | Picks a match for the company tags you [import](#custom-collections). The bundled problems have no company tags.    |
| Topic Selector        | Toggles a shared topic for keys with **Follow topic** checked. A blank Topic clears the selection.                  |
| Track Current Problem | Starts a session for the problem open in the [paired browser](#browser-companion).                                  |

### Make a warm-up key

Drag **Random Problem** onto a key. Give it the label **Warm-up** and copy these settings.

<img src="images/filters.png" width="376" alt="Random Problem settings for unsolved Easy or Medium Blind 75 problems about Trees or Graphs, excluding the previous seven days">

This key draws from `blind75`. It accepts either difficulty and either topic, excludes problems attempted in the last seven days, and skips premium problems. Turning off **Follow topic** keeps this key independent of the shared topic.

- Enter comma-separated values within Difficulty, Topics, or Companies. Matching ignores case. Different fields must all match.
- Use `neetcode150` for the original 150 problems, `blind75` for its 75-problem subset, or `extended` for the 2,770 additional problems. These filters also work with Mock Interview. With no collection filter, all 2,920 bundled problems and any custom entries are eligible.
- **Hide premium** excludes known premium problems. The extended snapshot has no access flags, so those entries are treated as free. A problem may still require a subscription.
- On upgrade or backup restore, AlgoDeck adds missing bundled problems up to the 20,000-problem limit. Existing IDs and slugs take precedence, preserving local tags, collection edits, ratings and schedules.
- Clear **Start timer** to browse first. Press **Start Session** when ready. That key uses the last problem selected in AlgoDeck. Use **Track Current Problem** for a tab you opened yourself.

### Neo profiles

Choose a profile in Stream Deck after [installing the Neo profiles](../README.md#install-a-neo-profile). **AlgoDeck Neo Starter** puts the timer, pause, dashboard and four rating keys alongside Random Problem. Its Infobar shows Daily goal.

**AlgoDeck Neo Practice** has four pages. Use the Neo touch points to move between them. Start a problem on **Practice**, move one page to **Session** to rate or skip it, then return to **Practice**. Page changes keep the timer running.

| Page     | Top row                                                               | Bottom row                                                          |
| -------- | --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Practice | Random Problem · Smart Review · Weakest Topic · Track Current Problem | Session Timer · Mock Interview · Pomodoro · Open Dashboard          |
| Session  | Pause / Resume · Mark Hint Used · Open Solution · Skip Problem        | Again · Hard · Good · Easy                                          |
| Progress | Collection Progress · Daily Goal · Streak · Interview Countdown       | Average Solve Time · Success Rate · Review Queue · Activity Heatmap |
| Topics   | Trees · Graphs · Sliding Window · Stack                               | Binary Search · DP · Backtracking · All topics                      |

The Infobar shows **Daily goal** on Practice, **Session** on Session, **Pomodoro** on Progress and **Review queue** on Topics. On Topics, press a topic to filter practice, or press **All topics** to clear the filter. To customize a topic key, change its **Topic** setting. **Track Current Problem** requires the optional [browser companion](#browser-companion).

**Neo Infobar** is display-only. Choose Session, Daily goal, Interview, Pomodoro, Streak, Review queue, or Mock. You can also put **Topic Progress** and **Daily Study Time** on regular keys. Pressing any statistics key opens the dashboard.

## Reviews and ratings

Only one session can run at a time. **Session Timer** reopens the current LeetCode problem. **Pause / Resume** stops and restarts the practice clock. Rate a running or paused attempt to finish it.

| Rating | First interval | Later reviews           |
| ------ | -------------- | ----------------------- |
| Again  | 1 day          | Reset to 1 day          |
| Hard   | 3 days         | Previous interval × 1.3 |
| Good   | 7 days         | Previous interval × 2   |
| Easy   | 14 days        | Previous interval × 2.5 |

A successful review rounds the result up to a whole day and uses at least the first interval for that rating. Each day is 24 hours from the time you rate the attempt. For example, **Good → Good → Hard → Again** gives intervals of **7 → 14 → 19 → 1 days**.

**Smart Review** prioritizes due problems last rated Again, then other due problems, then failed problems whose retry date is still ahead. The earliest review date wins within a group. This explains why Smart Review can offer a retry when **Review Queue** shows zero.

### Record how you solved it

- **Mark Hint Used** records that you used a hint. It does not display a hint.
- **Open Solution** marks the attempt as assisted immediately and opens the LeetCode Solutions tab. Pressing it again reopens the tab. Opening a solution yourself in the browser isn't tracked.
- **Finish Session** applies its configured rating, initially Good. Use it as an alternative to the four rating keys. The **Optimal?** setting on a rating or finish key records your assessment of the solution's complexity.
- **Skip Problem** saves time spent and leaves any existing review date unchanged.

Only the rating and previous interval affect the next review. Hints, solutions, elapsed time, and complexity appear in **History** so you can judge the attempt yourself.

![Sample attempt history with results, elapsed times, hints, solution use and complexity assessments](images/history.png)

## Mock interviews

Place **Mock Interview** on a page with access to your rating and skip keys. In its settings, enter one difficulty per problem in **Problems**. The order determines the interview sequence.

| Minutes | Problems         | Practice goal                |
| ------- | ---------------- | ---------------------------- |
| 30      | `Easy, Medium`   | Warm up under time pressure  |
| 60      | `Medium, Medium` | Default interview            |
| 75      | `Medium, Hard`   | Finish with a harder problem |

Press **Mock Interview** to start. AlgoDeck chooses distinct eligible problems from your library. The plugin hides topic labels and locks pausing, hints, and solutions. The external website remains under your control.

Rate or skip each item to open the next one. Press the mock key again during a run to reopen the current problem. The deadline continues across restarts. At expiry, the current item is skipped and the run ends. Check the key for your score and **History → Mock interviews** for past runs.

## Pomodoro

Press **Pomodoro** to start a focus set. Press it again to pause or resume. By default you work for 25 minutes, take 5-minute breaks between work periods, and finish with a 15-minute break after the fourth work period.

Change durations, cycle count, and **OS alerts** in the key settings. These take effect on the next set. **Reset Pomodoro** clears the current set. The practice timer is separate, so pause your problem session too if you want to exclude a break.

## Browser companion

Follow the [pairing steps](../README.md#track-a-browser-tab) in Chrome or Edge 120+. Pair a single browser profile at a time. The key uses the active tab in that browser's last focused window. It recognizes HTTPS links under `/problems/` on LeetCode and NeetCode.

### Add a problem outside the catalog

When **Track Current Problem** encounters an unfamiliar link, the dashboard opens a form. The table illustrates the fields using **344. Reverse String**, which is already in the current catalog.

| Field         | Example                | Where to find it                                        |
| ------------- | ---------------------- | ------------------------------------------------------- |
| LeetCode ID   | `344`                  | Number before the LeetCode title                        |
| LeetCode slug | `reverse-string`       | Part of the LeetCode URL immediately after `/problems/` |
| Problem title | Reverse String         | Title without its number                                |
| Difficulty    | Easy                   | Difficulty on the problem page                          |
| Topics        | `Two Pointers, String` | Optional comma-separated tags                           |

Check **Premium** if applicable. Choose **Save & start**, then return to your original tab. The problem joins the `browser` collection. For a NeetCode link, enter the corresponding LeetCode ID and slug so AlgoDeck can remember the mapping. Problems with no LeetCode equivalent aren't supported by this workflow.

## Import progress

Go to **Open Dashboard → Library**. Importing past solves updates all-time progress, difficulty counts, and solved filters. It leaves daily goals, streaks, study time, success rates, date-filtered charts, and review dates unchanged. To schedule a first review, practice the problem and rate it.

### Read NeetCode checkmarks

This is a separate bookmark you run when you want to import progress. It works without the browser extension.

1. In **Import from NeetCode**, drag **AlgoDeck · Get solves** to your bookmarks bar once. Use the profile where you see your checkmarks.
2. Select NeetCode 150, Blind 75, or NeetCode 250. Choose **Open NeetCode** and leave the dashboard tab open.
3. Wait until your solved count appears. Clear any filters and switch to grouped topic view. Click the bookmark in the NeetCode tab within five minutes.
4. Return to AlgoDeck. Check the matches, deselect anything incorrect, and press **Mark … as solved**.

The bookmark temporarily expands groups, checks the row counts against the displayed totals, and sends the solved links back to the local dashboard. Repeat the import to add later solves. Unchecking a problem on NeetCode won't erase local progress. Some NeetCode 250 problems need [additional metadata](#custom-collections) before they can match.

### Paste a list or choose a file

Under **Import solved problems**, paste only completed problems. Use one title, slug, or problem URL per line, comma-separated LeetCode IDs, or a JSON array such as `[1, "contains-duplicate", "Valid Anagram"]`. **Choose file** accepts text, CSV, or JSON in these formats.

Choose **Preview matches**. Copying an entire page can lose its checkbox states, so check the titles before confirming. Repeated entries and existing solves are ignored. If a problem is missing from your library, import its metadata first, then retry.

![Import preview with one new solve, one existing solve, one duplicate and one unmatched entry](images/import.png)

For individual corrections, search **Library → Problems** and choose **Mark solved** or **Undo import**. Undo leaves rated attempts intact.

## Custom collections

Choose **Library → Collections → Import JSON**. Import [sample.json](../datasets/sample.json) to create the `starter` collection, or create a UTF-8 JSON file with an array of problem records.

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

With this example, enter `my-interview` in a key's Collection field or `Example` in Companies on a **Company Problem** key. Supply only data you have permission to use.

Matching IDs update metadata and merge company and collection tags. A conflicting slug for an existing ID rejects the batch. The library supports 20,000 distinct IDs and the dashboard limits uploads to 16 MiB. **Remove** removes the collection tag and keeps the problems and history. **Export** downloads that collection's metadata.

## Dashboard statistics

**Library → Practice settings** sets the daily goal, interview date, and time zone. Use an IANA zone such as `Europe/Warsaw`.

- **Daily goal** counts distinct problems solved today. Multiple successful attempts on one problem count once.
- **Streak** counts consecutive local days with a rated attempt, including Again. Yesterday's streak remains visible until today ends.
- **Success rate** counts Hard, Good, and Easy among rated attempts. **Average solve time** includes successful attempts only.
- **Study time** includes running and skipped attempts, excludes paused time, and splits at local midnight. The weekly total covers today and the previous six days.
- On keys with **Last N days**, zero means all history.

## Backups and reset

To start over with your current library, open **Library → Backups**, download a backup, then choose **Reset progress**. Review the counts and confirm. To undo a reset, restore the backup.

- Reset clears attempts, review schedules, mock interviews, the selected problem and active timers. Your streak, study time and daily progress return to zero.
- Imported solves and **Mark solved** checkmarks still count toward all-time progress. Problems, collections, settings, browser pairing and key layouts stay in place.
- Practice attempts from a restored backup count as practice history and are cleared too.

Use **Library → Backups → Download backup** before changing computers or resetting. The JSON file includes your library, attempts, reviews, imported solves, timers, and preferences. Export your layout separately through Stream Deck. Browser pairing stays on the original computer.

**Restore backup replaces all local practice data, including any active timers.** Save a fresh backup before confirming. To add a collection without replacing history, use **Collections → Import JSON** instead.

| System  | Data folder                              |
| ------- | ---------------------------------------- |
| Windows | `%APPDATA%\AlgoDeck`                     |
| macOS   | `~/Library/Application Support/AlgoDeck` |

To **clear imports and settings too**, download a backup and fully quit Stream Deck, including its tray or menu bar process. Move `practice.sqlite`, `practice.sqlite-wal`, and `practice.sqlite-shm` together to a backup folder. Some files may be absent. Leave `practice.sqlite.browser` in place to keep your browser pairing. Restart Stream Deck to create a fresh database with the bundled problems.

## Privacy

The dashboard runs on `127.0.0.1` and chooses a port when it starts. Other local processes on your computer may be able to access it. The SQLite database and JSON backups contain unencrypted practice history. Keep them private.

The companion requests access to the two problem sites, local storage for pairing, and alarms for reconnection. It sends the site and problem slug over an authenticated local WebSocket when you press the tracking key. It has no history or cookies permission. The NeetCode bookmark reads completion marks only when you run it. Neither integration detects submissions.

Treat the pairing code and `practice.sqlite.browser` as private. **Disconnect browser** in Library revokes the pairing. **Forget pairing** in the extension clears its local copy.

## Troubleshooting

| Symptom                                | What to try                                                                                                                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The dashboard bookmark stopped working | Press **Open Dashboard** again. The local port can change when Stream Deck restarts.                                                                                                       |
| **Finish first**                       | Rate or skip the active problem. A paused session is still active.                                                                                                                         |
| **No matches** or **Pool too small**   | Clear the topic selection, relax filters, or shorten the recent-attempt exclusion. A mock needs a distinct problem for each slot.                                                          |
| **No reviews**                         | Check collection and difficulty filters. Rate an attempt to start its schedule. Imported solves alone have no due dates.                                                                   |
| **No problem**                         | Focus a supported problem tab in the paired browser. Check site permissions for LeetCode and NeetCode and avoid private tabs.                                                              |
| The companion disconnected             | Open the extension to reconnect or wait about 30 seconds. If the pairing port is unavailable, choose **Replace code** and pair again.                                                      |
| NeetCode import is incomplete          | Open the list from Library again after signing in. Clear filters, switch to topic view, and retry. If bookmark scripts are blocked or the site layout changed, use the manual list import. |
| My preview data disappeared            | `npm run dashboard` starts a temporary in-memory preview. Press **Open Dashboard** on your device for the installed plugin's history.                                                      |

[Back to the README](../README.md)

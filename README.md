# Common Hours

**Find a meeting that fits everyone’s working day, across time zones.** A customer-facing scheduling workspace with busy-time exclusion, balanced suggestions, local persistence and UTC calendar-file export.

An independent product engineering project by Harry Sandhu.

![Common Hours planning workspace](docs/desktop.png)

## Run it

Node **22+**. No package installation, accounts, API keys or calendar permissions are required.

```sh
git clone https://github.com/hsandhu01/common-hours.git
cd common-hours
npm run dev
```

Open **http://localhost:4200**. The initial names and hours are editable examples. Add your own people, select IANA time zones, choose working days and block unavailable intervals. The workspace is saved in IndexedDB on this device. Download a JSON backup to keep a portable copy.

```sh
npm test
npm run build
```

The build produces a portable static application in `dist/`. No backend or third-party SDK is needed.

## Features

- **Shared availability:** check every person’s local weekday and working hours throughout each candidate meeting, and exclude overlapping unavailable intervals.
- **Time-zone handling:** enumerate real UTC instants, reject nonexistent local times and require an explicit choice for repeated local hours when entering unavailable intervals.
- **Balanced suggestions:** minimize the least comfortable person’s normalized distance from mid-shift, then average inconvenience, then start time. Earliest-first ranking is also available.
- **Clear local context:** show the date, clock time and UTC offset for each participant; suggested slots also identify their viewing-zone offset.
- **Local recovery:** persist a versioned workspace transactionally. An expected revision prevents a stale tab from silently overwriting another tab’s edits.
- **Portable exports:** export/import validated JSON backups and download UTC-based `.ics` meeting files with text escaping and UTF-8 line folding.
- **Bounded interaction:** calculation runs in a Web Worker; stale results are ignored and previous suggestions are inert while recalculating.

Calendar export downloads a file for the user to import. It does not send invitations, create external calendar events, check a connected calendar or establish a shared booking. Busy intervals are entered manually.

## Scheduling rules

| Rule | Behavior |
| --- | --- |
| Planning range | 1–7 viewer-local dates, within the supported 2000–2099 range. Date boundaries use the viewer’s zone, not a fixed 24-hour UTC window. |
| Participants | 1–8 people, each with a unique ID, name, valid IANA zone, working weekdays and up to 100 unavailable intervals. |
| Working hours | Quarter-hour boundaries within a local day. Start must precede finish. In the editor, finish at `00:00` means midnight at the end of that workday. Overnight shifts are not supported. |
| Meeting duration | 15–180 elapsed minutes, in 15-minute steps. |
| Candidate grid | Every 15 UTC minutes, contained entirely in the planning range. Counts include overlapping starting times, not separate nonoverlapping meetings. |
| Unavailable intervals | Half-open absolute UTC ranges `[start, end)`. A meeting may end exactly when a block starts or begin exactly when it ends. |
| Spring-forward input | A nonexistent local time is rejected; it is not silently shifted. |
| Fall-back input | A repeated local time requires “earlier” or “later”; both resolve to explicit UTC instants. The same choice applies to both boundaries of one entered block. |
| No common time | Show an empty result; no out-of-hours fallback is invented. |

Zone rules come from the browser/runtime’s `Intl` data. The wall-time resolver probes offsets around the requested modern date, then round-trips candidate instants to verify their local fields. It is a bounded implementation for this planner, not a complete replacement for a dedicated temporal library across every historical calendar transition. Planning dates whose local midnight does not exist are rejected and can be changed using the controls.

The balance heuristic is explainable, not a claim of globally optimal or personally preferred scheduling. It has no meeting history, holiday database or per-person priority weights. UTC quarter-hour enumeration targets modern quarter-hour-compatible offsets; it does not model historical sub-minute offsets.

## Storage and backup behavior

One IndexedDB object store holds a single workspace and revision. A save reads the revision and writes the new snapshot in the same read/write transaction. Two tabs using the same old revision cannot both succeed. The losing editor must reload before applying further changes. Invalid backup imports fail validation before replacing the workspace.

If browser storage is unavailable during startup, the app displays **Session only** and edits remain in memory. Backups are then needed to retain changes. Browser data can be cleared or evicted; persistence is not a managed backup service. Stored and exported data is not encrypted and can contain names, time zones and unavailable intervals. Keep backups appropriately private.

The application does not send workspace contents to a server. The hosting platform may handle ordinary page traffic. There is no cross-device synchronization or collaboration backend, and the page itself still requires hosting/network access to load; offline app-shell caching is not implemented.

## Calendar format

Calendar exports contain one VEVENT with a unique UID, DTSTAMP, UTC DTSTART/DTEND, summary and description. They use CRLF endings, escape text delimiters and newlines, and fold physical lines at no more than 75 UTF-8 octets without splitting a character. A repeated fall-back hour remains unambiguous because the exported times are UTC. Attendee properties and transport/sending behavior are deliberately absent.

References: [iCalendar format, RFC 5545](https://www.rfc-editor.org/rfc/rfc5545) and [IndexedDB transactions](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API). Interoperability with every calendar vendor/version has not been certified.

## Verification

**14 automated tests** cover daylight-saving gaps and repeated hours, 23-/25-hour planning days, fractional-hour offsets, the international date line, busy-interval boundaries, meeting duration, ranking determinism, no-overlap behavior, invalid workspaces, UTC exports, injection-safe text and UTF-8 line folding.

Chrome checks exercise people edits, escaped names, busy-time exclusion/removal, refresh recovery, actual JSON/ICS downloads, invalid-backup recovery, simultaneous stale-revision saves and a 390px layout. Screenshots are in `docs/`. To repeat browser checks with an installed Chrome:

```sh
# Start npm run dev in another terminal, then:
google-chrome --headless --no-sandbox --remote-debugging-port=9444 --user-data-dir=/tmp/common-hours-chrome about:blank
node scripts/browser-check.mjs
```

CI runs scheduling tests and the static build on Node 22 and 24. The browser helper is optional and Chrome is not a package dependency. See [the demo walkthrough](docs/demo-walkthrough.md) for a focused product and engineering presentation.

## Source layout

`time.mjs` handles zone conversion, `planner.mjs` validates and enumerates slots, `calendar.mjs` exports events, `storage.mjs` manages local transactions, `worker.mjs` isolates calculation and `app.mjs` implements the interface. These modules and their tests are self-contained.

MIT licensed. See [LICENSE](LICENSE).

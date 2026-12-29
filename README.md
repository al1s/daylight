# Daylight 2.2

A standalone symptom notebook for iPhone Safari and modern browsers. The app runs from static files with no build, account, API, external scripts, or sync service. A host may require sign-in to serve the files. The notebook records observations and offers no diagnosis or dosing advice.

## Upgrade an existing installation

1. On the device and in the app or browser you normally use, save unfinished entries and export a JSON backup from Settings if possible. Store it privately. Close other Daylight tabs.
2. For a self-hosted copy, extract the ZIP. Replace the old app assets at the existing address. Keep the same protocol, hostname, port and app path. Leave any custom domain configuration in place. Never upload exported health records or backup files to a web host or Git repository.
3. Launch from the same icon or browser while online. Check the Settings footer for Daylight 2.2. If it still shows the old interface, close it and reopen while online. Avoid clearing website data.
4. Check Notebook → All time. Review older days and any drafts. The first successful write, including a draft, migrates local data. The new app reads version 1 backups. Version 1 cannot read the new format. Avoid running the older version after migrating.
5. To move to another address, browser or phone, use Settings → Import backup in the destination. Safari and Home Screen apps can have separate storage. Select the preferences option to restore settings and history too. Save a new backup after verifying the move.

The app reads the original saved pages and drafts without changing them at launch. It validates both and writes them together under daylight.notebook.v2. It checks the written value before retiring the version 1 keys. A rejected write leaves the previous data in place. If a storage warning appears, stop editing and keep the tab open. Use any available recovery download and existing backups before troubleshooting. Old period answers remain as recorded. They do not imply bleeding intensity. Unanswered fields remain unknown.

## New installation

For GitHub Pages, put the extracted runtime files in the publishing directory with index.html at its root. Use a dedicated HTTPS origin for privacy. Browser storage is shared by scripts on the same origin, even at other paths. This static app has no deployment credentials. The source repository uses dist as its publishing directory. The standalone ZIP places those files at the root.

On iPhone, open the HTTPS URL in Safari, use Share → Add to Home Screen and enable Open as Web App if offered. Open the installed app online once. Check offline readiness under Settings. Service workers cache application assets. Private browsing, browser storage limits, app removal and clearing website data may result in data loss.

## Daily use

- Morning opens the breakfast check-in. Add sleep and fatigue as desired. Enter zero explicitly if there was no nausea.
- Evening opens the medication, bleeding and cramps questions. Select pain to open the body map. The right side of the body is on the viewer’s left in front view.
- Log event records time, nausea, pain, vomiting, later meals, relief or other observations. Add or edit as many events as needed, then save or update the day. Include event occurrences in any daily count you enter.
- Feeling good all day saves a symptom-free mark. Other fields stay unfilled. Logging a symptom removes the mark. A saved page can be reopened from Notebook or the calendar.
- In Settings, enter a confirmed first tablet date for a standard 28-day Tri-Lo-Marzia pack. Add new starts when correcting the schedule. Days 1–21 show three planned active weeks, followed by one inactive week. No dates are assumed before the first start. Leave starts empty or remove them if this plan does not apply. Missed doses, actual bleeding and planned weeks are independent. No estimates of ovulation are made.
- The optional history fields let you describe symptom onset, menstrual and family history, treatments and response. No personal history is prefilled.
- Patterns shows the selected time range with paired meal scores and comparison tables. Its calendar browses entire months independently. For ranges up to 120 days the morning chart overlays the planned pill weeks. The calendar shows numeric peaks only. A day with an event and daily answer counts once for that symptom. Unscored pain or vomiting events indicate occurrence. Blank answers never become zeros. Averages and counts may reflect few entries and overlapping groups. Associations do not identify causes.
- Preview visit summary in Patterns. Choose sections and inspect the preview before sharing text or printing. The compact layout targets a single page, but the paper size, print scale, and history length can affect pagination. Private notes, breakfast descriptions and event free text are omitted. Selecting medical history includes the text saved in those fields.

## Privacy and backups

Storage is local and unencrypted by default. Notebook lock encrypts the browser record, including drafts and settings, using Web Crypto AES-256-GCM with a fresh IV per write and PBKDF2-SHA-256 with a random salt and 600,000 iterations. Use a unique long passphrase. There is no password recovery. Lock now in Settings before handing someone the device. A reload requires the passphrase. After five minutes in the background the app requests it on return. Protect the phone and trust the host. The lock cannot protect data already displayed, exported, or read by malicious scripts while unlocked.

Encrypted backup creates a protected JSON file with a separately chosen passphrase. Import it like a regular backup. Regular JSON backups, CSV and full notebook prints include private notes in plain text even when the app is locked. A backup includes saved pages and preferences. Save drafts first. CSV is for review, not restore. Version 1 imports keep existing pages on overlapping dates. Version 2 imports use the newer timestamp, retaining the local page on a tie. Restoring preferences is optional.

## Verification

With Node.js 24, run the following from the extracted folder or repository root.

```sh
node --test tests/*.cjs
```

Runtime files are index.html, app.css, app.js, diary-core.js, insights.js, storage.js, sw.js, manifest.webmanifest and the four icons. When releasing a future change, update asset query versions and the cache version together.

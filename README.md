# Chore Deal

**Fair, rotating chores for the whole family.**

Chore Deal deals out your family's chores each week like a hand of cards. It splits them as evenly as possible, respects age limits, and rotates them so nobody gets the same chore again within a few weeks.

It's a single HTML file. Double-click it and it runs in your browser, with nothing to install, no account, no server, and no internet needed.

![Chore Deal: this week's chores, dealt to each family member](marketing/screenshots/week-desktop-light.png)

## Features

- **Fair dealing:** chores are split as evenly as possible across everyone old enough to do them.
- **Rotation:** nobody repeats a chore within 3 weeks (2 to 5, your choice) when the numbers allow. If they can't, the card says so.
- **Age limits:** Anyone, 6+, 8+, 10+, 13+, 16+ or Adults only.
- **Daily, weekly and monthly chores.** Monthly chores are dealt in the first week of each month.
- **"How many":** a chore like "Clean bathroom" with 3 bathrooms becomes 3 separate jobs.
- **Draft, reshuffle, lock it in,** then tick chores off as they're done.
- **Print** a one-page black and white fridge chart, with daily tick boxes.
- **Copy list** as plain text for a family group chat.
- **Rotation history** for the last 6 weeks, plus a running total of chores dealt to each person.
- **Backup and restore** to a JSON file.
- Dark mode, responsive layout, and support for reduced motion.

<p>
  <img src="marketing/screenshots/week-phone-light.png" alt="Chore Deal on a phone" width="260">
  <img src="marketing/screenshots/rotation-desktop-light.png" alt="Rotation history table" width="520">
</p>

## Download and open

1. Download [`app/ChoreDeal.html`](app/ChoreDeal.html) (open it, then use **Download raw file**), or grab it from the [latest release](../../releases/latest).
2. Double-click `ChoreDeal.html`. It opens in your web browser.
3. Edit the sample family and chores, go to **This week**, and tap **Lock it in**.

To use it on a phone, put the file in iCloud Drive, Google Drive, Dropbox or OneDrive (or email it to yourself) and open it in the phone's browser.

## Privacy

**Your data never leaves your browser.** Chore Deal has no server, no analytics and no account. Everything is saved in your browser's `localStorage` on your own device. The only network request is for the Google Fonts (Fredoka and Nunito), and it falls back to system fonts when you're offline.

Because data lives in one browser on one device, use **Setup › Back up my data** now and then.

## The paid version

Want a ready-to-use package with a friendly Quick Start guide (PDF) and a Read Me? It's available from The Victorian Curator:

- Etsy: *link coming soon*
- Gumroad: *link coming soon*

Buying it is also a nice way to support the project.

## For developers

```text
app/ChoreDeal.html      the whole app (HTML + CSS + vanilla JS)
tests/test-deal.js      Node tests for the dealing algorithm (no dependencies)
tests/ui-test.js        Playwright browser test + screenshots
scripts/make-pdf.js     renders the Quick Start guide to PDF (the guide ships with the paid package)
scripts/make-listing-images.js  makes the 10 Etsy listing images (Playwright)
scripts/make-listing-video.js   makes the short Etsy listing video (Playwright)
build.bat               builds dist/Chore-Deal-v<version>.zip (Windows)
```

```powershell
node tests\test-deal.js
npm install playwright; node tests\ui-test.js
```

The dealing algorithm is in the clearly marked `DEAL ENGINE` block of `ChoreDeal.html`. It runs 400 random trials and keeps the best one, scoring evenness first, then rotation, then avoiding the same chore twice in a week, then effort balance.

To release a new version, edit the app, bump `version` in `APP` near the top of the app script, and run `build.bat`.

## License

The code is under the [MIT License](LICENSE). The paid Etsy/Gumroad package (including the Quick Start guide) is under a separate [personal-use license](LICENSE-personal-use.txt).

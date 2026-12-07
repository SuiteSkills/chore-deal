# Listing image ideas (Etsy allows up to 10; Gumroad uses a cover plus gallery)

**The 10 images are ready in `marketing\listing-images\`** (`01-hero.png` to `10-what-you-get.png`). Each is 2700 × 2025 px (4:3), which meets Etsy's recommendation of at least 2000 px in both width and height. Upload them in number order. `01-hero.png` is the thumbnail shown in search.

To remake them after changing the app, run `node scripts\make-listing-images.js` (needs Playwright). The plan they follow is below. Image 3 is a mock-up. A real photo of the printout on your fridge would make an even better image 3.

To redo any of them by hand, the screenshots in `marketing\screenshots\` are the raw material. Place them on a soft background (warm white or a pale cobalt) in Canva or a similar tool, and add a short headline to each.

| # | Image | Use this screenshot | Headline |
|---|---|---|---|
| 1 | **Hero.** A laptop and phone mockup showing this week's cards | `week-desktop-light.png` + `week-phone-light.png` | "Fair, rotating chores for the whole family" |
| 2 | **The deal.** The week's cards, close up, with a few ticked off | `week-desktop-light.png` (crop to 2 columns) | "Everyone gets a fair hand, every week" |
| 3 | **Fridge chart.** The printed sheet held on a fridge with a magnet (photograph a real printout) | `print-sheet.png` | "Print a one-page fridge chart" |
| 4 | **Rotation.** The history table | `rotation-desktop-light.png` | "Rotates chores so nobody repeats the same job" |
| 5 | **Age limits.** The Chores tab with the "Who can do it" menu | `chores-desktop-light.png` | "Adults-only jobs stay with the grown-ups" |
| 6 | **Phone.** Two phones side by side, light and dark | `week-phone-light.png` + `week-phone-dark.png` | "Works on any phone or computer, in light or dark mode" |
| 7 | **Family setup** | `family-desktop-light.png` | "Set up your family in a minute" |
| 8 | **Features at a glance.** A text graphic: Even split · Rotation · Age limits · Daily/weekly/monthly · Print · Copy to chat · Backup | (no screenshot) | "Everything you need, nothing you don't" |
| 9 | **Private and offline.** A padlock icon with "No account · No subscription · Works offline · Your data stays on your device" | `setup-desktop-light.png` (faded) | "Private by design" |
| 10 | **What you get.** The ZIP contents shown as file icons, with "Digital download, nothing ships" | (no screenshot) | "Instant download" |

Tips:
- Keep the first image clean and readable at thumbnail size, since that's what shows in search.
- Use the app's colors (cobalt #2f4bd8, tomato #e0472b, purple #9a37a8) and the Fredoka font for headlines, so the images match the app.
- If your shop has a Victorian look, a simple ornamental border on the cover image can tie Chore Deal to The Victorian Curator brand without hiding the screenshots.
- **Listing video:** `marketinglisting-videochore-deal-etsy.mp4` is ready (12.7 seconds, 1440 × 1080, MP4, no sound). It deals the week, locks it in, ticks two chores off, shows the rotation table, and ends on a title card. Etsy plays listing videos without sound and accepts MP4 files up to 100 MB. To remake it after changing the app, run `node scriptsmake-listing-video.js` (needs Playwright).

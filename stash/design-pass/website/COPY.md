# Stash website copy

Design: `copy/design/stash.pen`, top-level frame "Website · stash.bernardyamoah.com". PNGs sit next to this file. System: `copy/DESIGN.md` (Schibsted Grotesk only, plum-black ink, one cobalt accent, light first with dark as the second theme).

Placeholders to fill at build time: every `0.0.0` is the release version and every `00 MB` / `00 KB` is the file size, both read from the latest GitHub Release. Every download button links to its asset on https://github.com/bernardyamoah/stash/releases/latest.

Composition follows ref.box (Bernard's pick): a pill nav, a product-first hero with one big headline and one button, three traits under it, a problem-against-us panel, a "save nearly anything" grid, capture shown as panels with live demos, a FAQ. Its dark violet look is not used.

## Page meta

- Title: Stash, a pinboard for everything you save
- Description: Save TikToks, posts, screenshots, articles and copied text from your phone, Mac or browser. Each one becomes a card. Open source, no account.

## Landing (/)

### Nav (floating pill, centred)
- Stash (logo, to /)
- Features (to #capture), Web app (to /app), GitHub (to the repo)
- Download (button, to /download)

### Hero
- Headline: A pinboard for everything you save.
- Line: Share a TikTok, copy a line, drop a screenshot. Each becomes a card.
- One button: Download for Mac. On a phone it reads Download for Android; on Windows, Download for Windows.
- Small links under it: Android, Windows, Chrome extension, Web app (real marks, to their rows on /download).
- Visual: the Mac app (sidebar C) at real size, cut off at the fold, with the phone's quick-save sheet as a satellite over its right edge. This frame is also the slot for the /brag launch video later.

Headline options considered:
- A pinboard for everything you save. (picked: names the thing and matches the app)
- Everything you save becomes a card.
- Keep what catches your eye.

### Traits (three across, under the hero)
- Saves from anywhere. Share sheet, text selection, clipboard, the extension, or drag and drop. (Visual: TikTok, X, Instagram, YouTube, Dribbble, Medium marks.)
- Sorts itself. Every save gets a type and tags. Boards are yours to make. (Visual: the app's Posts chip and two tags.)
- No account. Devices pair by QR or code, through a sync Worker you run. (Visual: the 8-character code boxes.)

### Problem and fix (rounded panel)
- Headline: Bookmarks in one app. Screenshots in another.
- Left, scattered: Notes, Pinterest boards, X bookmarks, Photos, TikTok favourites, Instagram saved, Chrome tabs, Screenshots.
- Right: Stash puts them on one board. Each save gets a type and tags, so search finds it by what it is. (Visual: an inset board with filter chips and real cards.)

### Save nearly anything.
Line: Each kind gets a card that fits it. Nothing is cropped to a square.
Real card components, each with one line:
- Images. Screenshots, photos and shots, kept at their own shape.
- Videos. TikToks, Reels and YouTube, with the thumbnail and length.
- X posts. The author, the text and the first image or clip.
- Articles. Title, site and read time. Opens in a clean reader.
- Quotes. Copied text keeps the page it came from.
- Code. Snippets in a monospace block, with the language.
- Notes. Your own words, written straight into Stash.
- Colours. Copy a hex code and it saves as a swatch.

### Save from where you are. (id: capture)
Line: Stash saves first and asks later. Boards, tags and notes can wait.
Bento of rounded panels, each with a live demo:
- Share sheet. Share from TikTok, X or any app. It saves before the sheet opens.
- Chrome extension. Keys: Option, Shift, S, "saves the page, no popup". One click saves the page. Right-click saves an image, a link or a selection.
- Text selection. Select a line in any app and tap Save to Stash. It keeps it as a quote.
- Clipboard tile. Copy something on Android, then tap Save clipboard in Quick Settings.
- Mac menu bar. Copy on your Mac and it lands in Clipboard, with the page it came from.
- Screenshots and files. Drag a screenshot onto the Mac app, or share it from your phone's gallery.

Mobile shows these as a swipe rail with short captions: Share from TikTok, X or any app. / Select a line, tap Save to Stash. / One click saves the page. / Copy, then tap Save clipboard. / Drag one onto the Mac app. / Copied text keeps its page.

### No account. Pair with a code.
Visual: the real Pair a device dialog in a rounded panel. Rows:
- Pair once. The Mac app shows a QR code. Your phone scans it, and the extension takes the 8-character code.
- Your own sync. Items and boards sync through a Cloudflare Worker on your own account, with D1 and R2.
- Or no sync. The phone works on its own if you never set one up.

### Open source, MIT licence.
Line: Read the code, change it, run your own copy.

```
git clone https://github.com/bernardyamoah/stash
cd stash/worker
npm install
npx wrangler deploy
```

Link: Full Worker setup on GitHub (to `worker/README.md`; the D1, R2 and secret steps come before deploy).
Repo index: app/ Android app and the web app, built with Expo. desktop/ Mac and Windows apps, built with Tauri. extension/ Chrome extension, Manifest V3. worker/ The sync backend, a Cloudflare Worker.

### Get Stash.
Line: Free on every platform. Every build comes from GitHub Releases. Link: All releases

| Platform | File | Note | Button |
| --- | --- | --- | --- |
| Mac | Apple silicon, .dmg | First launch: right-click Stash, then Open. | Download .dmg |
| Windows | Installer, .msi or .exe | Built by CI with each release. | Download .msi, .exe |
| Android | Phone app, .apk | Android asks to allow installs from this source. Allow it once. | Download .apk |
| Chrome extension | Unpacked, .zip | Unzip, open chrome://extensions, turn on Developer mode, then Load unpacked. | Download .zip |
| Web app | stash.bernardyamoah.com/app | Runs in the browser. Pair it like any other device. | Open web app |

The visitor's own platform gets the ink button; the rest are outlined.

### Questions.
Line: Privacy first, since it's your stuff.
- Do I need an account? No. There's no sign-up. Devices pair once, with a QR code or an 8-character code.
- Where do my saves live? On your devices, and in the sync Worker if you run one. The Worker runs on your own Cloudflare account, so no one else holds a copy.
- Does anything go to a third party? Only if you turn it on. With a TypeSafe key set, the Worker sends each save to TypeSafe to pick its type and tags. Without one, Stash uses simple rules instead.
- What if I delete something by mistake? It goes to Trash and stays there for 30 days. Restore it any time before then.
- Is it really free? Yes. Stash is open source under the MIT licence. Download a release or build it yourself.
- Which devices does it run on? Android, Mac with Apple silicon, Windows, any browser through the web app, and Chrome, Arc, Edge or Brave through the extension. iPhone isn't out yet.

### Footer
Stash (logo). GitHub, Releases, Web app. Made by Bernard Yamoah. MIT licence.

## Downloads (/download)

- H1: Download Stash.
- Line: Version 0.0.0. Free and open source. Every file comes from GitHub Releases.
- Links: Release notes, All releases

Mac. Apple silicon, .dmg. 0.0.0, 00 MB. Download .dmg
1. Open the .dmg and drag Stash into Applications.
2. First launch: right-click Stash, then Open.

Windows. Installer, .msi or .exe. 0.0.0, 00 MB. Download .msi, Download .exe
1. Run either installer. Both put the same app on your PC.

Android. Phone app, .apk. 0.0.0, 00 MB. Download .apk
1. Open the file on your phone.
2. Android asks to allow installs from this source. Allow it once.

Chrome extension. Unpacked, .zip. Also works in Arc, Edge and Brave. 0.0.0, 00 KB. Download .zip
1. Unzip it, then open chrome://extensions.
2. Turn on Developer mode, top right.
3. Click Load unpacked and pick the unzipped folder.

Web app. Nothing to install. It runs at stash.bernardyamoah.com/app. Open web app

After you install:
- Pair your devices. Open Settings, then Devices, on the Mac app. Scan the QR code with your phone, or type the 8-character code into the extension. Link: Open the web app
- Run your own sync. Sync is a Cloudflare Worker you deploy to your own account. The phone also works without it. Link: Worker setup on GitHub

## Web app: Get the apps (/app)

Where it lives: a "Get the apps" row at the bottom of sidebar C, above the sync, Trash and Settings icons. Web build only; the Mac and Windows apps don't show it. The web build hides the traffic lights, so the wordmark sits at the top.

- Page title: Get the apps
- Apps: Mac (Apple silicon, .dmg. 0.0.0, 00 MB. Download). Windows (Installer, .msi or .exe. .msi, .exe). Android (Phone app, .apk. Show QR code, Download). Chrome extension (Unpacked, .zip. Also Arc, Edge and Brave. How to install, Download).
- Devices: Pair a device. Scan or type the code in the new app. Show code
- Links: All releases on GitHub, Source code
- The detected platform's row gets the one ink button.

"How to install" dialog: Install the extension. 1. Unzip the file, then open chrome://extensions. 2. Turn on Developer mode, top right. 3. Click Load unpacked and pick the unzipped folder. Then pair it with the 8-character code from Devices. Buttons: Done, Download .zip.

"Show QR code" (Android) opens the same dialog shape with a QR code of the .apk link. Not drawn yet.

## Platform marks

Real marks as vector paths in the .pen file (export them as SVG):
- Apple, from Simple Icons, in `text-primary` (white on the ink button).
- Android robot head, from Simple Icons, in #3DDC84.
- Google Chrome, Simple Icons geometry split into its four parts: red #EA4335, green #34A853, yellow #FBBC04, blue #4285F4.
- Windows, the four-square mark in #0078D4. Simple Icons no longer carries Microsoft marks, so swap in Microsoft's official SVG at build time.
- Arc, Edge and Brave are named in text only. Edge has no free vector to hand; add all three marks together or none.

## Animated panels (stageshow)

Build these with the stageshow kit from our real components. The Pencil frames are the poster frame of each: the result held on screen. Each loops, plays once in view, and holds still under reduced motion.

1. Hero, 12 s. Beats: the phone satellite's sheet slides up over a dimmed TikTok, "Saved" ticks in; the Motion board gets its check; the sheet counts down and drops away; a new TikTok card lands at the top of the Mac grid and the cards below make room; poster holds the sheet over the grid. No cursor; the phone is touch.
2. Problem panel, 10 s. The scattered chips lift one at a time and fly across the arrow; each lands in the inset board as its card (a Pinterest pin as an image, an X bookmark as a post, a note as a quote); the filter chip "All" stays selected. Poster: board full, chips gone.
3. Chrome extension panel, 10 s. Cursor clicks the toolbar button; the popup opens on Saved; the cursor moves to the Onboarding board and clicks; its tile takes the selection ring; the in-page toast "Saved to Stash, Add to board" appears top right. Then the Option, Shift, S keys press in turn and the page saves with no popup. Poster: cursor on Onboarding.
4. Share sheet panel, 8 s. Touch on Stash in the system share sheet; the quick-save sheet rises with Saved; touch on Motion; the 3-second bar runs out. Poster: Motion selected, touch ring on it.
5. Screenshots panel, 6 s. A screenshot drags in from the left and the drop overlay appears; release; it lands as an Image card. Poster: "Drop to save" with the dragged stack.
6. Text selection, clipboard tile and menu bar panels stay still.

Mobile uses compact versions at 358 wide: the hero plays beats 1 to 4 inside the phone only.

A /brag launch video comes after the site is built; it can replace the hero's animated window as a poster with a play control, or sit under "Save from where you are".

## Motion

Dialogs and overlays (the extension steps, the Android QR, any download details) use Bernard's blur-fade from buddyvote-client:

- Enter: from opacity 0, scale 0.95, 20px lower, blur 10px, to sharp and in place. 400ms ease-out.
- Exit: to scale 0.95, 10px lower, blur 8px, opacity 0. 250ms ease-out.
- Backdrop: 20% black (`#00000033`), fading on the same durations.
- Reduced motion: drop the scale, the offset and the blur; keep the opacity fade.
- Ease-out is `cubic-bezier(0.23, 1, 0.32, 1)`. Use transitions, not keyframes, so a quick close reverses an open. Animate only `transform`, `opacity` and `filter`.

Toasts are Sileo. No scroll reveals beyond the stageshow panels, which start once in view and run once per visit.

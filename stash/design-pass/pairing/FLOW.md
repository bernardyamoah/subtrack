# Pairing v2

Designed 29 Nov 2026 in `copy/design/stash.pen`. PNGs sit next to this file.

## The rule

Every screen that explains pairing uses these words, unchanged:

> The device you already use shows a code. The new device scans it (or types it).

Screens that ask you to act use one hint, also unchanged: "Open Stash on your other device → Add a device". The Mac says "your phone" in place of "your other device", because it is joining from a phone.

No web addresses in the normal flow. The library address is built into the app. A self-hosted address rides inside the QR code, so only the first device ever types it ("Use your own server").

## Where it lives in stash.pen

| Section | Row or frame | Frames |
| --- | --- | --- |
| Mobile · Android | Flow · Pairing v2 (29 Nov 2026) | A20 to A26, then A25 demo beats; dark row: A22, A23 |
| Desktop · Mac, Windows, web | Flow · Pairing v2 (29 Nov 2026) | D20 to D24 |
| Browser extension | Flow · Popup states and pairing | E04 · Pairing v2 (the old E04 is untouched) |
| Website · stash.bernardyamoah.com | Flow · Connect in 10 seconds (29 Nov 2026) | W05 section, W05b beats (the landing frames are untouched) |

The demo illustration is one component, `Demo · phone scans Mac`, in A25. Its beats are instance overrides: phone position, scan line, the two ticks, and a typing variant (phone shows the code, the Mac shows eight boxes) used on the Mac screens.

## Phone (Android)

| Frame | What is on screen | Copy |
| --- | --- | --- |
| A20 First launch · question | Demo loop on top, the question, two choice tiles, a small link | "Do you already use Stash on another device?" / "Yes, connect it" / "No, start fresh" / "Use your own server" |
| A20b You're set | Cobalt tick, title. Holds 1.2s, then Home. No button. | "You're set" |
| A26 Use your own server | Address field, focused, keyboard | "Your own server" / "Server address" / "Continue" |
| A21 Scanner · hint | Camera opens straight away, viewfinder, scan line, close | "Open Stash on your other device → Add a device" / "Type the code" / "How do I connect?" |
| A21b How do I connect? · sheet | Material sheet over the scanner, demo loop, the rule | the rule / "Got it" |
| A21c Type the code | Eight boxes in two groups of four (JetBrains Mono), caret on the next box, Connect at 40% until all eight are in | "Type the code" / the hint / "Connect" / "Scan instead" |
| A22 Add a device (light and dark) | Big QR, code "K7QM 8XPL" at 40px in two groups, countdown | "Add a device" / "New code in 9:41" / "The new device scans it (or types it)." / "How do I connect?" |
| A23 Connected (light and dark) | Cobalt tick, other device's name, sync count, saves arriving under a fade | "Connected" / "MacBook Air" / "148 of 763" / "Done" |

Entry point: Settings › Devices › "Add a device". The existing A14 rows still say "Pair a device" and need renaming.

## Mac and web

The web app uses the same frames. Dialogs use the blur fade from motion-spec section 3.7b.

| Frame | What is on screen | Copy |
| --- | --- | --- |
| D20 Devices popover | Sidebar C's sync icon opens a popover: sync state, this Mac, Add a device | "Synced · Just now" / "MacBook Air · This Mac" / "Add a device" |
| D20b Add a device · dialog | QR, code at 32px, countdown, quiet link, Done | "Add a device" / "The new device scans it (or types it)." / "New code in 9:41" / "How do I connect?" / "Done" |
| D21 First launch · question | Typing demo, the question, two tiles, own server link | as A20 |
| D21b Type the code (Mac joins) | Eight boxes, Connect, demo link, Back | "Type the code" / "Open Stash on your phone → Add a device" |
| D22 Connected · dialog | The dialog swaps to a tick and the new device's name | "Connected" / "Pixel 9" / "Done" |
| D22b Connected · Mac joined | Tick, phone's name, sync count, saves arriving | "Connected" / "Pixel 9" / "148 of 763" / "Done" |
| D23 Join errors | Expired, not a Stash code, no internet | see Errors |
| D24 How do I connect? | Dialog with the typing demo and the rule | the rule / "Got it" |

## Browser extension (E04 · Pairing v2)

Type the code, typed, code expired, not a Stash code, no internet, connected. One line tells you where the code is: "Open Stash on your other device → Add a device". Connected shows a tick, "Connected" and the device name, then the popup goes back to saving.

## Errors

| Case | Words | Icon | Next step |
| --- | --- | --- | --- |
| Code expired | "This code expired. Ask for a new one." | timer-off | Scan again; typed codes clear and the caret goes back to box 1 |
| No internet | "No internet." | wifi-off | Try again |
| Not a Stash code | "That's not a Stash code." | scan-line on the phone, circle-x when typed | Scan again; a typed code shakes the row 3 times over 300ms, and with reduced motion the boxes get a red outline |
| Camera denied | "Stash can't use the camera." | camera-off | "Type the code" (primary), "Allow camera" opens system settings |

Red appears only on a wrong typed code, as motion-spec 3.8 already allows. Everything else stays in ink.

## The code and its countdown

- Eight characters in two groups of four, JetBrains Mono, 40px on the phone and 32px on desktop.
- "New code in 9:41" counts down once a second, with a 120 × 3px track that shrinks linearly over 10 minutes. No colour change and no warning state.
- At 0:00 the QR and code swap to a new pair with the contextual icon swap (scale 0.9 to 1, opacity, blur 4px to 0, spring-snap 0.30s). The countdown restarts. Nothing else moves.

## Success

Both screens change at once. The scanning device shows its tick first, and the showing device follows 120ms later. The tick uses the contextual icon swap: the QR (or the camera) leaves as the tick arrives, stacked, on spring-snap 0.30s. Saves then rise into the new device's grid: 8px, 300ms ease-out, 60ms apart, while "148 of 763" counts up.

## Demo: in-app loop (6.4s)

Used on A20, A21b, D21 and D24. It plays once when the screen opens, then loops while it is visible. With reduced motion it shows beat 3 as a still.

| Beat | Time | What happens | Motion |
| --- | --- | --- | --- |
| 1 | 0.0–1.2s | The Mac shows a code. The phone waits below. | none |
| 2 | 1.2–2.6s | The phone rises in front of the Mac and scans | rise 44px, 600ms, cubic-bezier(0.45, 0, 0.1, 1); scan line sweeps once, 700ms linear |
| 3 | 2.6s | Tick on both | icon swap on spring-snap 0.30s, the Mac 120ms after the phone |
| 4 | 3.2–5.8s | Saves appear on the phone | camera fades 200ms; cards rise 8px, 60ms apart, 300ms ease-out; hold |
| reset | 5.8–6.4s | Back to beat 1 | ticks and cards fade together, 250ms; the phone drops back, 400ms ease-out |

The Mac typing variant (D21, D24) has the same beats: the phone shows the code, the Mac's boxes fill one by one (60ms apart, no motion per box), then the ticks.

## Demo: website, "Connect in 10 seconds" (10s)

W05 is the section at its poster frame (beat 4). W05b shows beats 1 to 3 and notes 4 and 5. Built to stageshow rules: the Mac window runs off the right edge, the phone is a satellite that enters from below over the sidebar (never over the dialog), and the cursor rests on empty space between moves. It loops while in view, and reduced motion shows the poster.

| Beat | Time | What happens | Motion |
| --- | --- | --- | --- |
| 1 | 0.0–1.6s | Cursor goes to the sync icon and clicks. The devices popover opens. Cursor moves to Add a device. | travel 600ms then 400ms, cubic-bezier(0.45, 0, 0.1, 1); press 120ms; popover 180ms ease-out from the button |
| 2 | 1.6–2.8s | Click. The Add a device dialog opens, and the phone starts rising. | blur fade 400ms cubic-bezier(0, 0, 0.2, 1): opacity, scale 0.95 to 1, y 20px to 0, blur 10px to 0; backdrop black 20% |
| 3 | 2.8–4.6s | The phone settles in front and scans the QR | 800ms cubic-bezier(0.25, 0.8, 0.25, 1); scan line 700ms linear |
| 4 | 4.6–9.2s | Tick on both, then cards arrive on the phone, and a card saved on the phone appears in both grids at once | phone tick on spring-snap 0.30s, the Mac 120ms later; cards rise 8px, 60ms apart, 300ms; cursor clicks Done at 6.6s and the dialog leaves in 250ms; hold the result for 2s or more |
| 5 | 9.2–10.0s | Reset | the phone drops out of the crop in 320ms, then the stage crossfades to beat 1 over 300ms. It is the only cut, so saved data never rewinds in view. |

## Not designed here

- The A14 and D09 Settings rows still say "Pair a device".
- Windows title bar and a browser-only web first launch. The Mac frames stand in for both.
- Renaming a device, and removing one.
- A phone-width (390) version of the website section. W05 is desktop only.
- The keyboard in A21c and A26 is the existing one from A07b. It isn't a code-specific keyboard.

# Floating frames

Designed 29 Nov 2026 in `copy/design/stash.pen`, Desktop section, row "Floating frames (29 Nov 2026)". No code yet. The idea of pinning a reference over other apps came from Washi; only the idea was taken, not its look. Everything here uses Stash's own tokens, type and motion.

A floating frame is one saved card popped out of the Mac app into its own small always-on-top window. It sits over Figma, Pencil or the editor while you work, can be turned see-through, and can let clicks pass to the app underneath.

## Screens

| Frame | PNG | Shows |
| --- | --- | --- |
| F01 Float · card menu | `f01-float-card-menu.png`, `-dark` | "Float  F" added under Open in the D13 right-click menu, on sidebar C |
| F02 Float · detail panel | `f02-float-detail-panel.png` | Float button left of Expand in the D02 panel bar, with its tooltip |
| F03 Float · drag out of the window | `f03-drag-out-of-window.png` | A card dragged past the window edge has turned into a frame; its slot stays at 35% |
| F04 Float · the pop-out moment | `f04-pop-out-motion.png` | 0 / 120 / 350 ms storyboard and the full timing table |
| F05 Frame · anatomy and states | `f05-frame-anatomy-states.png`, `-dark` | At rest, hover tools, opacity slider, click-through, resize |
| F06 Frame · every card type | `f06-frame-every-card-type.png`, `-dark` | Image, landscape image, video (hover, scrubber), post, quote, code, article, link |
| F07 Frames over your work | `f07-frames-over-your-work.png`, `-dark` | A generic design app: a paywall reference at 50% traced over the artboard with click-through on, a quote at 70%, a post being snapped to the right edge with the snap preview |
| F08 Frame · arrow keys | `f08-arrow-keys-step.png` | → steps from an image to a post in the same board; width kept, height follows, position chip |
| F09 Menu bar · floating frames | `f09-menu-bar-floating.png` | D03 popover with a Floating section: rows, Hide all, Close all |
| F09b Menu bar · frames hidden · dark | `f09b-menu-bar-frames-hidden-dark.png` | The same section with frames hidden: Show all, rows dimmed |
| F10 Teaching demo | `f10-teaching-demo.png` | One stage, four beats, for the website and first use |

## The frame

- Borderless, 14px corners, the 1px `media-outline`, and the Float shadow (`0 12px 32px rgba(13,13,18,0.16)`; black at 45% in dark mode, where the light shadow disappears).
- Media fills the frame at its natural aspect. Text cards (post, quote, code, article, link) sit on `sunken`, like their grid cards, with the meta line (logo, source, time) at the foot. Image and video frames show the content only.
- Default sizes: portrait media 280 wide, landscape media 360 wide, text 320 wide. The smallest frame is 160 wide; the largest is 80% of the screen.
- The tools show only on hover, after the pointer rests for 80ms, and hide while dragging:
  - Close on the left (macOS keeps close on the left).
  - On the right, one bar: opacity, click-through, pin to all Spaces, Open in Stash.
  - Buttons are 28px on `media-overlay` with a 12px background blur, white 14px Lucide icons, 32px hit areas. The tools stay at full opacity even when the frame is at 30%.
- Opacity: clicking the contrast icon opens a 56px slider out of it with the value beside it ("60%"). Range 10–100%.
- Click-through (lock): clicks, scrolls and hovers go to the app below. A locked frame shows a 22px lock chip at its bottom right, at 85%. Nothing else changes.
- Pin to all Spaces: the frame follows you across Spaces and over full-screen apps. Unpinned frames stay on the Space they were opened on.
- Open in Stash: brings Stash forward with that card's detail panel open.

## Interactions

**Popping out**
- Card menu: Float, second item, key F.
- Detail panel: the Float button (picture-in-picture icon) left of Expand, tooltip "Float  F".
- Drag: the D04 card drag, carried past the window edge. Once the pointer leaves the window, the lifted card turns into the frame (caption gone, natural aspect) and a small ink badge with the float icon rides on the cursor. Release outside the window and the frame stays there. Release inside and D04 rules apply (board drop, or the card flies home).
- Keyboard: F on the selected card.

**Where it opens.** A board remembers where its frames last sat: screen, position, size, opacity, lock and pin. A card floated from Paywalls opens on Paywalls' spot. If that spot already holds a frame, the new one cascades 24px down and right. The first frame ever opens 32px in from the right edge of the screen Stash is on, 96px from the top. Cards floated from All items or Clipboard share one "All items" spot.

**Moving and resizing**
- Drag anywhere on the frame to move it (the tools excepted). Double-click opens the card in Stash.
- Resize from any edge or corner (an invisible 8px band). Media keeps its aspect; hold Shift to free it. Text frames change width and their text reflows; past 70% of the screen height the text scrolls inside.
- Snap: within 24px of a screen edge, the menu bar, or another frame's edge, a preview appears where the frame will land: a cobalt wash (accent at 8%) with a 1.5px accent ring, inset 16px from the screen edge. Release and it springs into place. A fast throw uses Apple's projection, `(v/1000)·0.998/(1−0.998)`, to pick the nearest edge in the direction of the throw. The preview is the only cobalt on screen.

**Video.** Plays muted and on loop as soon as it opens, so it works as a moving reference. On hover: pause/play, a 3px scrubber, the time, and mute. Space plays and pauses in a focused frame. It pauses while the frame is hidden or off-screen.

**Stepping through a board.** In a focused frame, ← and → show the previous or next card of the same board, in the board's current sort. The width stays and the height follows the new card, whatever its type. A chip at the bottom right says "Paywalls  4 of 36" for 1.2s. At either end nothing happens: no wrap, no beep.

**Getting back into a locked frame.** A locked frame never takes a click, so there are three ways back:
1. Hold Control over it for 300ms. Its tools wake and it takes clicks until the pointer leaves it.
2. The lock icon on its row in the menu-bar popover.
3. ⌃⌥⌘L toggles click-through on the frame under the pointer.

**Managing frames (menu-bar popover, F09).** A Floating section sits between Search and Last saved. Each open frame is a row: thumbnail, title, board · opacity, and its state icons (lock, pin). On hover a row adds hide (eye-off) and close (×). Clicking a row brings that frame forward, showing it if hidden. The label row holds "Hide all ⌃⌥⌘F" (becomes "Show all" while hidden) and "Close all". Close all closes every frame but keeps each board's remembered spot. Open frames come back after a restart.

## Shortcuts

| Where | Key | Action |
| --- | --- | --- |
| Stash, card selected | F | Float |
| Anywhere | ⌃⌥⌘F | Show or hide all frames |
| Anywhere | ⌃⌥⌘L | Click-through on or off for the frame under the pointer |
| Focused frame | ← → | Previous or next card in the same board |
| Focused frame | 1–9, 0 | Opacity 10–90%, 100% (Figma's opacity keys, which designers already know) |
| Focused frame | L | Turn click-through on (the frame lets go of focus) |
| Focused frame | Space | Play or pause video |
| Focused frame | ↵ | Open in Stash (D13's Open key) |
| Focused frame | ⌘C | Copy the image, text or code |
| Focused frame | ⌘W | Close |
| Over a locked frame | hold Control 300ms | Wake its tools |

- Esc does nothing in a frame, so a reflex Esc never closes your reference.
- Why ⌃⌥⌘F and not ⌥⇧F: ⇧⌥F is Format Document in VS Code and Cursor. That collides with coding, one of the main places frames are meant for. ⌃⌥⌘ chords aren't used by macOS or Figma by default. Rectangle-style window managers use ⌃⌥ with letters (⌃⌥F is Rectangle's centre third), so the third modifier matters. I checked this from memory of the default keymaps, not on a machine, so test on Bernard's setup before shipping. Both shortcuts can be changed in Settings.
- Stash's existing global stays ⌥⌘S (Open Stash).
- Pencil draws ⌃ as "^" because the font lacks the glyph. The app uses the system font, which has it.

## Motion

Tokens from `copy/motion-spec.md`. Only transform, opacity and clip-path animate. Keyboard actions never animate.

| Moment | Starts | Duration | Curve | What moves |
| --- | --- | --- | --- | --- |
| Grow (menu, panel, drop) | 0 | 350ms `t-morph` | `ease-in-out` | position and size from the card's media rect to the frame rect; 14px corners kept |
| Frame shadow | 150ms | 200ms | `ease-out` | shadow layer opacity 0 to 1 |
| Full-size image | on decode | 150ms `t-micro` | `ease` | thumbnail crossfades to full resolution |
| F key | — | none | — | the frame appears settled |
| Drag-out release | release | `spring-release` 0.45s, bounce 0.15 | spring | settles with the pointer's speed; dropped inside, it flies home as in D04 |
| Hover tools | 80ms rest | 150ms in, 120ms out | `ease` | opacity |
| Opacity slider | click | 180ms `t-pop` | `ease-out` | `clip-path: inset()` opens from the contrast icon; the value tracks 1:1 |
| Snap preview | within 24px | 120ms | `ease` | opacity in and out |
| Snap on release | release | `spring-release` | spring | into the preview rect, seeded with velocity |
| Lock toggle | click | `spring-snap` | spring | lock icon contextual swap; the lock chip fades in over 150ms |
| Close button | click | 180ms | `ease-out` | opacity to 0, scale to 0.96. ⌘W is instant |
| Show or hide all | popover click | 150ms | `ease-out` | opacity. ⌃⌥⌘F is instant |
| Position chip | arrow key | instant in, 150ms out after 1.2s | `ease` | opacity |
| Arrow keys | — | none | — | content swaps, height jumps |
| Resize, move, opacity drag | — | 1:1 | — | follows the pointer, no easing |

Reduced motion: the grow becomes a 200ms crossfade at the frame's spot, snaps settle over 150ms with no bounce, and the icon swap is opacity only. Reduced transparency: the tools drop the blur and use solid `ink`.

## Teaching demo (F10)

The stage is a 16:9 crop: the Stash window bleeds off the left edge, and a generic design app with a paywall artboard fills the rest. It runs as a 12s loop, and beat 4 is the poster (the still for thumbnails and reduced motion).

1. 0–3s: the cursor grabs the Lumen paywall card and drags it past the window edge. The card lifts (2° tilt, `spring-lift`) and its slot drops to 35%.
2. 3–5.5s: outside the window it becomes a frame and settles beside the artboard (`spring-release`).
3. 5.5–8.5s: the frame is dragged over the artboard. Hover tools show, the slider opens, and opacity eases from 100% to 50% as the thumb moves. The traced layout lines up with the artboard below.
4. 8.5–12s: click-through is on and the lock chip fades in. The cursor clicks the artboard's button through the frame, and the design app's selection handles appear under it. Hold 1.5s.

Reset: the frame closes with its 180ms exit, the slot fills back in, and the cursor returns to its start. The reset has a visible cause, so the loop doesn't rewind data in view. Build it with the stageshow kit (`Stage`, `Act`, `Window`) when the website gets it; this file is the plan.

## Tauri implementation notes

**One window per frame.** Use a `WebviewWindow` with:
- `decorations(false)`, `transparent(true)`, `always_on_top(true)`, `skip_taskbar(true)`, `resizable(true)`;
- a route like `/frame/:cardId` rendering only the frame;
- macOS's native shadow (`shadow(true)`), which follows the content's alpha. Call `invalidateShadow` on the `NSWindow` after resizing.

Don't draw the CSS shadow inside a padded transparent window. The padding would catch clicks meant for the app below.

**Make it an NSPanel.** Use the `tauri-nspanel` plugin with a non-activating panel style. Then clicking a frame doesn't pull Stash forward or take focus from Figma, and the panel can still become key when the arrow keys are needed (`becomesKeyOnlyIfNeeded`). Set `acceptsMouseMovedEvents` so hover works while the frame isn't key. Check on a device that WKWebView sends `pointerenter` to a non-key panel.

**Click-through.** Call `window.set_ignore_cursor_events(true)`. To wake a locked frame with Control:
- While any frame is locked, poll at 30Hz from Rust: `CGEventSourceFlagsState(.combinedSessionState)` for Control, and `NSEvent.mouseLocation` for the pointer.
- Polling the modifier state needs no Accessibility or Input Monitoring permission. A global key monitor would need both.
- Control held 300ms with the pointer inside a locked frame's rect: call `set_ignore_cursor_events(false)` and emit `frame://wake`. When the pointer leaves the rect, lock it again.

**Spaces.**
- `set_visible_on_all_workspaces(true)` for pinned frames.
- To show over full-screen apps, also set `NSWindowCollectionBehaviorFullScreenAuxiliary` through the panel. `always_on_top` alone stops at the full-screen Space.

**Opacity.** Put CSS `opacity` on the content layer only, so the hover tools stay at 100%. `NSWindow.alphaValue` is cheaper but would fade the tools too.

**Moving, snapping, throwing.** Use a custom drag, not `data-tauri-drag-region`. The native drag doesn't report a reliable position stream for the snap preview or the throw:
- On `pointerdown`, capture the pointer and track `screenX/screenY` with a short history.
- Call a Rust command that does `set_position`, batched to one call per frame (rAF).
- On release, project the velocity, pick the snap target, and run the spring in JS while calling `set_position`. Interrupting with a new pointerdown starts from the live position.

**Drag out of the main window.**
- macOS keeps sending drag events to the window where the mouse went down. With pointer capture, the D04 drag keeps getting `pointermove` with coordinates outside the viewport.
- When the pointer crosses the window edge, open the frame window hidden at the card's size, show it, and move it with `set_position` from `screenX/Y`. Hide the in-page lifted card at the same moment.
- On `pointerup` outside the window, keep the frame. Inside, close it and finish the D04 drop.
- Prototype this first. It is the riskiest piece. If the IPC lag shows, try a native `NSDraggingSession` with a custom image.

**The grow animation crosses two windows.**
- Open the frame window over the union of the card's screen rect and the target rect, transparent and ignoring the cursor.
- Animate the content's `transform` from the card rect to the target over 350ms.
- Then `set_size`/`set_position` the window to the target and stop ignoring the cursor. Content and window line up, so the jump doesn't show.
- The card rect comes from the main webview (`getBoundingClientRect` plus the window's `outer_position` and scale factor).

**Persistence.** Use the same local SQLite store as items:
- `frame_spots(board_id, display_key, x, y, w, h, opacity, locked, pinned, updated_at)`: one row per board. `x/y` are relative to the display's visible frame, below the menu bar.
- `open_frames(card_id, board_id, display_key, x, y, w, h, opacity, locked, pinned, z)`: session restore.
- `display_key` is the `NSScreen` localizedName plus its size. If the display is gone, clamp to the main display.
- Write 300ms after a move or resize ends (`WindowEvent::Moved`/`Resized`, debounced), and on close.
- Close all clears `open_frames` and keeps `frame_spots`.

**Global shortcuts.** `tauri-plugin-global-shortcut` with `Control+Alt+Super+F` and `Control+Alt+Super+L`. Show and hide with `window.show()`/`hide()` on every frame.

**Video.** Use `<video muted loop playsinline>`. Pause on `frame://occluded`, emitted from `NSWindow.occlusionState` changes, since `visibilitychange` doesn't fire for a covered panel.

**Cost.** Each frame is a WKWebView. Measure memory with 10 open. If it's heavy, cap the count and grey out Float past the cap. Don't add an explainer sentence.

**Windows.** `set_ignore_cursor_events` and always-on-top work there too. Spaces and the NSPanel behaviour are Mac-only, so the pin button hides on Windows.

## Not decided

- Whether frames go back to 100% on hover. Designed: no, they keep their opacity and only the tools show at 100%. Tracing needs the see-through view while you adjust.
- Floating several selected cards at once (F with a multi-selection, cascaded 24px).
- The default for the global shortcut, until it's tested on Bernard's own keymap.

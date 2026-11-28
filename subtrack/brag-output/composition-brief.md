# Hyperframes Composition Brief: subtrack

## Objective
Create a short launch-style brag video for subtrack.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Format: landscape — 1920x1080, 30 fps
- Duration: 22 seconds

## Source Material
- Project root: `subtrack/` (Expo app in `app/`, design in `design/subtrack.pen`, site in `site/`)
- Primary files read: `app/src/theme/tokens.ts`, `app/src/app/onboarding/index.tsx` (welcome copy and art), `app/src/components/sms-bubble.tsx`, `app/src/components/sub-row.tsx`, `app/src/data/sample-sms.ts`, `design/BRIEF.md`
- Product name: subtrack
- Tagline / strongest claim: "Every cedi that leaves, found for you."
- Key UI or visual moment to recreate: the welcome illustration (payment text → arrow → Netflix row), plus real captures of Home, Notifications and Spending from the running app (sample data)
- Copy that must appear verbatim:
  - Every cedi that leaves, found for you.
  - Your card ending 4471 was debited GHS 140.00 at NETFLIX.COM.
  - Telecel Broadband renews in 1 day
  - subtrack

## Creative Direction
- Tone preset: default
- Creative direction: warm Accra fintech, tactile and playful, proud of the cedi
- Interpretation: 6 scenes with room to breathe; clean wipes and colour floods; short, specific copy; real app world only.
- Angle: Your money already tells you where it goes, in a pile of MoMo texts. subtrack turns the pile into a tidy list of everything on repeat.
- Hook: three payment texts drop in on ink; "Your money leaves by text."
- Outro / punchline: celebrating coin mascot, "subtrack", the tagline, "Free for Android · subtrack.bernardyamoah.com".
- Avoid:
  - Generic SaaS language
  - Abstract filler visuals
  - Unrelated visual redesign
  - Emojis (the person's standing rule)

## Visual Identity
- Background: paper #FFF4E0; ink #1E1712 (hook); sun #FFD23F (reveal, outro)
- Text: #1E1712 (on paper/sun), #FFF4E0 (on ink); soft text #6B5E52
- Accent: sun #FFD23F; tomato #FF5A36, mint #3DDC97 as support
- Display font: Nunito 900 (bundled, plus the app's own TTF in `assets/fonts/`)
- Body font: DM Sans 500 / 800 (`assets/fonts/`, from the app)
- Visual references from the project: 2px ink outlines with hard offset shadows (scale to ~4px outline / 10–14px shadow for video), rounded 20–26px cards, brand logos in rounded tiles, the coin mark, the celebrating mascot.

## Storyboard
Use the storyboard in `brag-output/brag-plan.md` as the creative contract.

Scene summary:
1. Hook — 3.5s — three payment texts drop in on ink; "Your money leaves by text."
2. Reveal — 4.0s — sun flood, coin mark, "subtrack", the tagline
3. Detect — 4.0s — text → arrow → Netflix row, then 4 more rows; "Reads your MoMo and bank texts."
4. Home and nudge — 4.0s — real Home on a phone; the Telecel renewal notification drops; "A nudge before every renewal."
5. Spending — 3.0s — real Spending on a phone; "And every other cedi, sorted."
6. Outro — 3.5s — mascot, wordmark, tagline, "On your phone. No bank login.", CTA pill

## Audio
- Audio role: warm bed with sparse, motion-matched accents
- Audio arc: curious start on the texts, lift on the reveal, steady groove through the app, ring-out and fade on the outro
- Music: `assets/music/happy-beats-business-moves-vol-1-by-ende-dot-app.mp3`
- Music treatment: from 0 at ~0.5 volume, fade out over the last 1.5s
- Music cue guidance: bundled preset (120.19 BPM; beats at x.02 / x.52 s). Lock the outro payoff near 18.02s. Sequential rows on readable spacing.
- Audio-reactive treatment: subtle or none; never a visualiser
- Audio-coupled moments:
  - Hook — texts arriving (soft drops, first and last)
  - Reveal — colour flood (soft impact)
  - Detect — Netflix row landing; row stack
  - Home — notification drop (light accent)
  - Outro — mascot pop (warm bell)
- SFX selection guidance: prefer the low-HF-risk picks in `sfx-analysis.md`; everything under the music.
- Exact SFX choice: chosen against the built animation.
- Audio files: in `composition/assets/`

## Hyperframes Instructions
Built with the `hyperframes` contract (one scene per sub-composition, `data-*` timing, seek-safe GSAP), `hyperframes-cli` (`check` is the gate, then `snapshot` and render). Local only.

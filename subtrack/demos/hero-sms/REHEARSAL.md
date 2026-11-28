# Hero demo: a MoMo text becomes a subscription

Built with the stageshow skill for the subtrack website hero (`site/public`, `.hero-phone`).

- **Gold copied:** `phone-touch` (a phone pinned from the top, cropped at the bottom). The motion was borrowed from `subscriptions` (an amount chip flies into a new row, and the total rolls).
- **Brand:** taken from `design/subtrack.pen`: Mood A variables and the measurements of `12 Home` (390pt screen, 2pt outlines, 4pt hard shadows, 70pt rows, Nunito 900 for names and amounts, DM Sans for detail). The cedi notes are PNG exports of the notes in `12 Home`.
- **Story (about 9 s, loops):** Home at GH₵ 1,723 → an MTN MoMo text drops in ("Payment made for GHS 140.00 to NETFLIX.COM") → the amount buds off the text as a sun chip while a Netflix row opens between Boomplay and YouTube → the chip lands as the row's amount → the total rolls to GH₵ 1,863 and the pill rolls to GH₵ 1,268 → the payoff holds → the screen sleeps, the row is snapped away while it's dark, and the phone wakes on the same Home.
- **Poster (reduced motion):** the landed state with Netflix in the list and GH₵ 1,863.
- **Compact (358 wide):** a smaller phone with no action tiles, so the list the story lands in stays in frame. The smallest type steps up.
- **Gate:** `film.mjs --gate` passes at 1280 and 390.
- **Deliberate:** the cedi notes are cut by the card, as in subtrack.pen (the card is marked `data-crop`). The SMS banner is Android's own heads-up, not a subtrack sticker.
- **Liberties to confirm:**
  - In the app, a detection goes to Review and a charge counts once it has shown up twice. Here it lands straight in Coming up.
  - The SMS wording and its reference number are made up.
  - Netflix is shown paid by MTN MoMo here, but by Ecobank card in `12 Home`.
- **Not checked:** dark mode (the site follows the system; this demo is light only), Safari, and how it's embedded in the static site.

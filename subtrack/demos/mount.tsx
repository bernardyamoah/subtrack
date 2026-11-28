import { createRoot } from 'react-dom/client'
import type { ComponentType } from 'react'
import HeroSms from './hero-sms'
import ReadCard from './cards/st-read'
import RepeatCard from './cards/st-repeat'
import SortCard from './cards/st-sort'
import RemindCard from './cards/st-remind'

// Mounts every demo on the page into its slot. The hero's static screenshot
// stays in the page as the fallback and is hidden only once the demo is in.
const slot = document.getElementById('hero-demo')
if (slot) {
  createRoot(slot).render(<HeroSms />)
  slot.closest('.hero-phone')?.classList.add('has-demo')
}

// The "What it does" cards: each has an empty slot named for its picture
const cards: Record<string, ComponentType> = { read: ReadCard, repeat: RepeatCard, sort: SortCard, remind: RemindCard }
for (const el of document.querySelectorAll<HTMLElement>('[data-card-demo]')) {
  const Card = cards[el.dataset.cardDemo!]
  if (Card) createRoot(el).render(<Card />)
}

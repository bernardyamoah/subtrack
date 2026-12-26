import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { MARKERS, PAYMENTS } from './data'
import { bearing, glow, scanOrder } from './scan'

const IDS = PAYMENTS.map((p) => p.id)
/** The radar's centre at 1280px and up, from the top of the hero */
const CENTRE = 494
const newestFirst = (order: [string, number][]) => order.map(([id]) => id).reverse()
const RESTING = newestFirst(scanOrder(new Map(MARKERS.map((m) => [m.id, bearing(m.x, m.y - CENTRE)])), IDS))

/**
 * The first sweep of the radar fills the list: each payment flies from its marker into the top row.
 * Marker styles are written straight to the elements, so a frame never renders React.
 */
export function useScan() {
  const radar = useRef<HTMLDivElement>(null)
  const markers = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const sky = useRef<HTMLDivElement>(null)
  const scan = useRef({
    phase: 'waiting' as 'waiting' | 'running' | 'over',
    at: new Map<string, number>(),
    order: [] as [string, number][],
    sent: new Set<string>(),
  })
  // beat counts the payments that landed, null once the list no longer moves by itself
  const [feed, setFeed] = useState<{ ids: string[]; beat: number | null }>({ ids: RESTING, beat: null })

  useEffect(() => {
    const box = markers.current!
    const measure = () => {
      const from = radar.current!.getBoundingClientRect(), to = box.getBoundingClientRect()
      const x = from.left + from.width / 2 - to.left, y = from.top + from.height * 0.6 - to.top
      const at = new Map<string, number>()
      ;[...box.children].forEach((el, i) => {
        // offsets, not rects: a rect would carry the marker's own scale
        const e = el as HTMLElement
        if (e.offsetWidth) at.set(MARKERS[i].id, bearing(e.offsetLeft + 18 - x, e.offsetTop + 18 - y))
      })
      scan.current.at = at
      scan.current.order = scanOrder(at, IDS)
    }
    const resized = new ResizeObserver(measure)
    resized.observe(box)
    return () => resized.disconnect()
  }, [])

  function land(id: string) {
    if (scan.current.phase === 'over') return
    setFeed((f) => ({ ids: [id, ...f.ids], beat: (f.beat ?? 0) + 1 }))
  }

  function fly(id: string) {
    const pip = markers.current!.children[MARKERS.findIndex((m) => m.id === id)].firstElementChild!
    const from = pip.getBoundingClientRect(), to = pane.current!.getBoundingClientRect(), origin = sky.current!.getBoundingClientRect()
    const left = from.left + from.width / 2 - 18, top = from.top + from.height / 2 - 18
    const ghost = pip.cloneNode(true) as HTMLElement
    ghost.classList.add('ghost')
    ghost.style.left = `${left - origin.left}px`
    ghost.style.top = `${top - origin.top}px`
    sky.current!.append(ghost)
    const x = to.left + 20 - left, y = to.top + 61 - top
    pane.current!.querySelector('[data-slot="command-list"]')!.scrollTop = 0
    ghost.animate(
      [
        { opacity: 1, transform: 'none', filter: 'blur(0px)' },
        { opacity: 1, transform: `translate(${x * 0.55}px, ${y * 0.38}px) scale(1.12)`, filter: 'blur(3px)', offset: 0.5 },
        { opacity: 1, transform: `translate(${x}px, ${y}px) scale(0.7778)`, filter: 'blur(0px)' },
      ],
      { duration: 620, delay: 380, easing: 'cubic-bezier(.65,0,.35,1)' },
    ).onfinish = () => {
      ghost.remove()
      land(id)
    }
  }

  function sweep(beam: number, turned: number) {
    const s = scan.current
    const page = document.documentElement.classList
    ;[...markers.current!.children].forEach((el, i) => {
      const at = s.at.get(MARKERS[i].id)
      if (at === undefined) return
      const { come, show } = glow(at, beam, turned)
      const { style } = el as HTMLElement
      style.opacity = show.toFixed(3)
      style.transform = `scale(${(0.7 + 0.3 * come).toFixed(3)})`
      style.filter = show > 0.99 ? '' : `blur(${((1 - show) * 8).toFixed(1)}px)`
    })
    if (s.phase === 'waiting') {
      // The head script gave up waiting and showed the full list, so leave it alone
      s.phase = page.contains('scan') ? 'running' : 'over'
      if (s.phase === 'running') flushSync(() => setFeed({ ids: [], beat: 0 }))
      page.remove('scan')
    }
    if (s.phase === 'over') return
    for (const [id, at] of s.order) {
      if (turned < at || s.sent.has(id)) continue
      s.sent.add(id)
      if (s.at.has(id)) fly(id)
      else land(id)
    }
  }

  /** The visitor has taken over: show the whole list now and drop any payment still in the air. */
  function take() {
    const s = scan.current
    if (s.phase === 'over') return
    const full = newestFirst(s.order)
    s.phase = 'over'
    // Text typed before the page's code loaded calls this during hydration, before the sky is mounted
    sky.current?.replaceChildren()
    document.documentElement.classList.remove('scan')
    setFeed((f) => ({ ids: f.ids.length === IDS.length ? f.ids : full, beat: null }))
  }

  return { radar, markers, pane, sky, feed, sweep, take }
}

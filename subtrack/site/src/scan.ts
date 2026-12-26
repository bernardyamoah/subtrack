import type { Payment } from './data'

const TURN = Math.PI * 2

/** Radians clockwise from the top, the way the radar's beam turns. y grows downwards. */
export const bearing = (x: number, y: number) => (Math.atan2(x, -y) + TURN) % TURN

/**
 * When the beam finds each payment. Those with no marker are spread over the widest stretch
 * between two markers, which is where the window hides the beam.
 */
export function scanOrder(markers: Map<string, number>, ids: string[]): [id: string, at: number][] {
  const found = [...markers].sort((a, b) => a[1] - b[1])
  const rest = ids.filter((id) => !markers.has(id))
  let [from, to] = found.length > 1 ? [0, 0] : [0, TURN]
  found.forEach(([, at], i) => {
    if (i && at - found[i - 1][1] > to - from) [from, to] = [found[i - 1][1], at]
  })
  return [...found, ...rest.map((id, i): [string, number] => [id, from + ((to - from) * (i + 1)) / (rest.length + 1)])]
    .sort((a, b) => a[1] - b[1])
}

/** How visible a marker is: up as the beam passes, gone before it comes back. */
export function glow(at: number, beam: number, turned: number) {
  const since = turned < at ? 1 : ((beam - at + TURN) % TURN) / TURN
  const come = 1 - (1 - Math.min(1, since / 0.05)) ** 3
  const go = Math.max(0, Math.min(1, (since - 0.72) / 0.2))
  return { come, show: come * (1 - go) }
}

export function search(payments: Payment[], query: string) {
  const q = query.trim().toLowerCase()
  return payments.filter((p) => `${p.name} ${p.source} ${p.category}`.toLowerCase().includes(q))
}

export const total = (payments: Payment[]) => payments.reduce((sum, p) => sum + p.amount, 0)

import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@ui-sdk/react/command'
import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
// react-doctor-disable-next-line react-doctor/no-flush-sync -- the page has no View Transitions to skip
import { flushSync } from 'react-dom'
import { Backdrop } from './Backdrop'
import { MARKERS, PAYMENTS, type Marker, type Payment } from './data'
import { Brand, Icon, Mark } from './icons'
import Radar from './react-bits/Radar'
import { search, total } from './scan'
import { useScan } from './useScan'

const WEEKDAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const NOVEMBER = 30
const TODAY = 17

const byId = new Map(PAYMENTS.map((p) => [p.id, p]))
const weekday = (day: number) => `${WEEKDAYS[day % 7]} ${day > NOVEMBER ? day - NOVEMBER : day}`
const cedis = (n: number) => `GH₵ ${n.toLocaleString('en-GB')}`

const onResize = (changed: () => void) => {
  addEventListener('resize', changed)
  return () => removeEventListener('resize', changed)
}

function Pip({ payment, size, glyph, className = '' }: { payment: Payment; size: number; glyph: number; className?: string }) {
  return <span className={`pip ${className}`}>{payment.icon ? <Icon name={payment.icon} size={glyph} stroke={1.8} /> : <Brand id={payment.id} size={size} />}</span>
}

function markerStyle({ x, y, narrow = [x, y], phone }: Marker) {
  return {
    '--x': x, '--y': y, '--nx': narrow[0], '--ny': narrow[1],
    ...(phone && { '--phone-left': `calc(${phone.left})`, '--phone-top': `calc(${phone.top})` }),
  } as CSSProperties
}

const markerClass = ({ narrow, phone }: Marker) =>
  ['marker', !narrow && 'wide-only', !phone && 'not-phone', phone?.iconOnly && 'icon-only'].filter(Boolean).join(' ')

/** Twelve dashes round a circle, from one month to another. */
function dashes(from: number, to: number) {
  const point = (degrees: number) => {
    const t = (degrees * Math.PI) / 180
    return `${(118 + 109 * Math.sin(t)).toFixed(1)} ${(118 - 109 * Math.cos(t)).toFixed(1)}`
  }
  return Array.from({ length: to - from }, (_, i) => `M${point((from + i) * 30 + 6)}A109 109 0 0 1 ${point((from + i) * 30 + 24)}`).join('')
}

function Details({ payment }: { payment: Payment }) {
  const { amount, day, source, category, icon } = payment
  const toCome = day > TODAY
  const paid = icon ? 0 : toCome ? 6 : 7
  const facts = icon
    ? [['Paid', `${weekday(day)} Nov`], ['Paid with', source], ['Sorted as', category]]
    : [
        ['Next charge', toCome ? `${weekday(day)} Nov` : `${weekday(day + NOVEMBER)} Dec`],
        ['Paid with', source],
        ['Paid so far', `${cedis(amount * paid)}, ${paid} charges`],
        ['If you cancel', `${cedis(amount * 12)} a year`],
      ]
  return (
    <div className="details">
      <div className="ring">
        <svg viewBox="0 0 236 236" width="236" height="236" aria-hidden="true">
          <path d={dashes(0, 12)} />
          <path className="ring-paid" d={dashes(0, paid)} />
          {!icon && <path className="ring-next" d={dashes(paid, paid + 1)} />}
        </svg>
        <div className="ring-label">
          <Pip payment={payment} size={44} glyph={24} className="pip-large" />
          <strong>GH₵ {amount}</strong>
          <span>{icon ? 'this month' : 'a month'}</span>
        </div>
      </div>
      <dl>
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={label === 'If you cancel' ? 'saving' : undefined}>{value}</dd></div>)}
      </dl>
    </div>
  )
}

/** The radar, what it finds round the hero, and the window the payments land in. */
export function Finder({ header, hero, steps }: { header: ReactNode; hero: ReactNode; steps: ReactNode }) {
  const { radar, markers, pane, sky, feed, sweep, take } = useScan()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState('chatgpt')
  // Command scrolls to its value, so it only gets one once the visitor uses the list
  const [active, setActive] = useState(false)
  const width = useSyncExternalStore(onResize, () => innerWidth, () => 1440)

  const rows = search(feed.ids.map((id) => byId.get(id)!), query)
  const current = !query.trim() || rows.some((p) => p.id === picked) ? picked : rows[0]?.id
  // Two names for one animation, so each landing restarts it
  const beat = feed.beat === null ? null : feed.beat % 2
  const reach = width < 900 ? 511 : 659, short = Math.min(width, width > 720 ? 1080 : 1000)

  return (
    <>
      <div ref={radar} className="radar-box">
        <Backdrop className="radar">
          <Radar color="#998EFF" centerY={0.6} scale={(reach * 2) / short} ringCount={5} spokeCount={0} trail={0.4} gridOpacity={0.7} clutter={0.4} targets={0} speed={0.8} brightness={0.9} onSweep={sweep} />
        </Backdrop>
      </div>
      <div className="page top">
        {header}
        <div>
          <div className="lead">
            <div className="markers" ref={markers} aria-hidden="true">
              {MARKERS.map((m) => {
                const payment = byId.get(m.id)!
                return (
                  <div className={markerClass(m)} style={markerStyle(m)} key={m.id}>
                    <Pip payment={payment} size={36} glyph={20} />
                    <span className="tag">{m.label}<span>GH₵ {payment.amount}</span></span>
                  </div>
                )
              })}
            </div>
            {hero}
          </div>
          {steps}
        </div>
        <section className="window" aria-label="Search a sample month of payments">
          <Command
            filter={false}
            loop={false}
            autoHighlight={false}
            query={query}
            onQueryChange={(next) => {
              take()
              setQuery(next)
            }}
            value={active ? (current ?? null) : null}
            onValueChange={(next, { reason }) => {
              if (next && reason === 'list-navigation') setPicked(next)
            }}
            onAction={(id) => {
              take()
              setActive(true)
              setPicked(id)
            }}
          >
            <label className="search">
              <Icon name="search" size={20} />
              <CommandInput
                aria-label="Search payments, banks or categories"
                placeholder="Search your payments"
                autoComplete="off"
                spellCheck={false}
                onKeyDown={(e) => {
                  // The arrow has to move through the full list, so it must be on the page first
                  if (!/^(Arrow|Page)/.test(e.key)) return
                  flushSync(() => {
                    take()
                    setActive(true)
                  })
                }}
              />
            </label>
            <div className="panes">
              <div className="found" ref={pane} onWheel={take} onTouchMove={take}>
                <div className="tally"><span>{rows.length} found</span><span>{cedis(total(rows))}</span></div>
                <CommandList>
                  {rows.map((p, i) => (
                    <CommandItem key={p.id} value={p.id} label={p.name} data-picked={p.id === current || undefined} className={beat === null ? undefined : `${i ? 'down' : 'new'}-${beat}`}>
                      <Pip payment={p} size={28} glyph={17} className="pip-small" />
                      <span className="words">{p.name}</span>
                      <span className="words when">{weekday(p.day)}</span>
                    </CommandItem>
                  ))}
                </CommandList>
                <CommandEmpty>{!rows.length && query.trim() ? <>No payment matches “{query}”</> : null}</CommandEmpty>
              </div>
              <Details payment={byId.get(current ?? picked)!} />
            </div>
          </Command>
          <div className="window-foot">
            <Mark size={20} />
            <span>November, sample month</span>
            <span className="hint">Move <kbd>↑</kbd><kbd>↓</kbd></span>
          </div>
        </section>
      </div>
      <div className="sky" ref={sky} aria-hidden="true" />
    </>
  )
}

import { Bell, Eye, Inbox, ScanLine, History, Receipt } from 'lucide-react'
import { Stage, Phone, Notification, Collapse, Fly, Count, Roll, Bar, type Act, type Rect } from '../kit'
// Images are served next to the bundle (site/public/demo/img), not inlined into it
const netflix = '/demo/img/netflix.png'
const momo = '/demo/img/mtnmomo.png'
const boomplay = '/demo/img/boomplay.png'
const youtube = '/demo/img/youtube.png'
const note50 = '/demo/img/note-50.png'
const note20 = '/demo/img/note-20.png'
const note10 = '/demo/img/note-10.png'
const telecel = '/demo/img/telecel.png'
const spotify = '/demo/img/spotify.png'
import './subtrack.css'

// subtrack's website hero, a system story with no cursor. Home is open, drawn
// from subtrack.pen's 12 Home: this month's total and what's coming up. An
// MTN MoMo text drops in, paying Netflix GH₵ 140. The amount buds off the
// text and rides down into Coming up, where a Netflix row opens between
// Boomplay and YouTube to take it, and the month's total rolls up by the same
// 140. subtrack read the text on the phone; nothing else had to happen.
//
// The loop resets the way a phone does: the screen sleeps, the new row is
// snapped away while it is dark, and it wakes on the same Home.
//
// Real strings: November, This month and its amount, still to come, Coming up,
// the three rows, and the text itself. Everything else is a bar or an icon.

type S = { sms: 'off' | 'in' | 'out'; open: boolean; landed: boolean; total: number; due: number; dark: boolean; fly: null | { from: Rect; to: Rect; go: boolean } }

const START: S = { sms: 'off', open: false, landed: false, total: 1723, due: 1128, dark: false, fly: null }
const POSTER: S = { ...START, open: true, landed: true, total: 1863, due: 1268 }

const figure = (n: number) => n.toLocaleString('en-US')

// Home is drawn on subtrack.pen's 390pt screen; the Pixel's is 412pt, so the
// whole screen is zoomed to fit, and the phone itself is 412 + 2 × 11pt wide
const ZOOM = 412 / 390
const scaleFor = (width: number) => (width / (412 + 22)) * ZOOM

async function script(a: Act<S>) {
  await a.wait(1200)
  a.mark('text')
  await a.set({ sms: 'in' })
  // Reading time for the text before anything takes it
  await a.wait(1800)
  a.mark('carry')
  // The amount buds off the text while Netflix's row opens its room below
  const from = a.rect('sms-amount')
  await a.set({ fly: { from, to: from, go: false }, open: true })
  // Let the row finish dropping in, so the landing spot is where it rests
  await a.wait(900)
  // The room is open now, so the landing spot is where the amount will sit
  const to = a.rect('nf-amount')
  await a.set({ fly: { from, to, go: true } })
  await a.wait(240)
  await a.set({ sms: 'out' })
  await a.wait(720)
  a.mark('landed')
  await a.set({ fly: null, landed: true })
  await a.wait(240)
  await a.set({ total: 1863, due: 1268 })
  await a.wait(2600)
  // The phone sleeps, and wakes on the same Home
  a.mark('sleep')
  await a.set({ dark: true })
  await a.wait(480)
  await a.snap({ sms: 'off', open: false, landed: false, total: 1723, due: 1128 })
  await a.wait(360)
  await a.set({ dark: false })
  await a.wait(600)
}

function Row({ logo, name, detail, amount, due, tone, target, amountTarget, hideAmount }: {
  logo: string; name: string; detail: string; amount: string; due: string; tone?: 'navy' | 'soon'; target?: string; amountTarget?: string; hideAmount?: boolean
}) {
  return (
    <div className="st-row" data-tone={tone} data-target={target}>
      <img className="st-row__logo" src={logo} alt="" width={46} height={46} />
      <span className="st-row__meta">
        <span className="st-row__name">{name}</span>
        <span className="st-row__detail">{detail}</span>
      </span>
      <span className="st-row__right">
        <span className="st-row__amount" data-target={amountTarget} data-hide={hideAmount || undefined}>{amount}</span>
        <span className="st-row__due">{due}</span>
      </span>
    </div>
  )
}

const TILES = [
  { Icon: Inbox, tone: 'sun', badge: true, w: 38 },
  { Icon: ScanLine, tone: 'sky', w: 54 },
  { Icon: History, tone: 'bubble', w: 40 },
  { Icon: Receipt, tone: 'grape', w: 46 },
]

export default function SubtrackSms() {
  return (
    <Stage<S>
      width={420}
      height={640}
      compact={{ below: 420, width: 358, height: 480 }}
      initial={START}
      poster={POSTER}
      script={script}
      className="st"
    >
      {(s, _rect, layout) => {
        const width = layout === 'compact' ? 318 : 360
        const k = scaleFor(width)
        return (
          <>
            <Phone frame="android" width={width} time="9:41" className="st-phone" data-asleep={s.dark || undefined}>
              <div className="st-home">
                <header className="st-top">
                  <span className="st-greeting">
                    <Bar w={132} h={8} r={4} tone={3} />
                    <span className="st-month-name">November</span>
                  </span>
                  <span className="st-actions">
                    <span className="st-round"><Eye size={20} strokeWidth={2.25} /></span>
                    <span className="st-round"><Bell size={20} strokeWidth={2.25} /><span className="st-round__dot" /></span>
                  </span>
                </header>

                <div className="st-content">
                  <section className="st-hero" data-crop>
                    {/* The notes as subtrack.pen places them (x, y and turn from 12 Home), cut by the card on purpose */}
                    <span className="st-notes" data-crop>
                    <img className="st-note" src={note50} alt="" style={{ left: 247, top: 37, width: 156, rotate: '16deg' }} />
                    <img className="st-note" src={note20} alt="" style={{ left: 254, top: 58, width: 163, rotate: '6deg' }} />
                    <img className="st-note" src={note10} alt="" style={{ left: 258, top: 82, width: 171, rotate: '-5deg' }} />
                    </span>
                    <span className="st-hero__copy">
                      <span className="st-hero__label">This month</span>
                      <span className="st-hero__total">GH₵ <Count value={s.total} format={figure} duration={700} /></span>
                      {/* DM Sans has no even-width digits, so the pill rolls its changed figures rather than counting in fixed slots */}
                      <span className="st-hero__pill"><Roll>{`GH₵ ${figure(s.due)} still to come`}</Roll></span>
                    </span>
                  </section>

                  {/* On a phone column the tiles go, so the list the story lands in stays in frame */}
                  {layout === 'wide' && <div className="st-tiles">
                    {TILES.map(({ Icon, tone, badge, w }, i) => (
                      <span key={i} className="st-tile">
                        <span className="st-tile__chip" data-tone={tone}><Icon size={18} strokeWidth={2.25} /></span>
                        {badge && <span className="st-tile__count">3</span>}
                        <Bar w={w} h={7} r={3.5} tone={4} />
                      </span>
                    ))}
                  </div>}

                  <div className="st-all">
                    <span className="st-all__title">Coming up</span>
                    <span className="st-sort"><Bar w={52} h={7} r={3.5} tone={4} /></span>
                  </div>

                  <div className="st-list">
                    <Row logo={boomplay} name="Boomplay Premium" detail="Monthly · MTN MoMo" amount="GH₵ 25" due="Today" tone="navy" />
                    <Collapse open={s.open} reveal="drop">
                      <div className="st-new">
                        <Row logo={netflix} name="Netflix" detail="Monthly · MTN MoMo" amount="GH₵ 140" due="Thu · in 2 days" tone="soon" target="nf-row" amountTarget="nf-amount" hideAmount={!s.landed} />
                      </div>
                    </Collapse>
                    <Row logo={youtube} name="YouTube Premium" detail="Monthly · GCB card" amount="GH₵ 75" due="Mon 9 Nov" />
                    <Row logo={telecel} name="Telecel Broadband" detail="Monthly · Telecel Cash" amount="GH₵ 250" due="Tue 10 Nov" />
                    <Row logo={spotify} name="Spotify" detail="Monthly · Ecobank card" amount="GH₵ 59" due="Thu 12 Nov" />
                  </div>
                </div>
              </div>

              <Notification
                banner
                className="st-sms"
                data-state={s.sms}
                icon={<img src={momo} alt="" />}
                title="MobileMoney"
                time="now"
                body={<>Payment made for <span data-target="sms-amount" className="st-sms__amount" data-gone={s.fly?.go || s.sms === 'out' || undefined}>GHS 140.00</span> to NETFLIX.COM. Ref 48213977.</>}
              />
            </Phone>

            {s.fly && (
              <Fly from={s.fly.from} to={s.fly.to} go={s.fly.go} held duration={900} className="st-fly">
                <span className="st-chip" style={{ width: s.fly.from.width, height: s.fly.from.height }}>
                  <span className="st-chip__inner" style={{ transform: `scale(${k})` }}>GH₵ 140</span>
                </span>
              </Fly>
            )}
          </>
        )
      }}
    </Stage>
  )
}

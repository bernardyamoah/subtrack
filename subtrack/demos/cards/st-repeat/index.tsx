import { Stage, type Act } from '../../kit'
import '../st-cards/cards.css'
import './repeat.css'

// Card two, "Finds what repeats". A diagram, no screen: DStv charged on the
// 14th three months running. Each charge lands on the line, an arc joins it to
// the last, and once three agree subtrack names it, with the next date drawn
// in as a dashed dot. It plays once as the card scrolls in.
//
// Real strings: the three dates, the next date, and the one chip.

type S = { dots: number; arcs: number; named: boolean }

const START: S = { dots: 0, arcs: 0, named: false }
const DONE: S = { dots: 3, arcs: 2, named: true }

async function script(a: Act<S>) {
  await a.wait(500)
  await a.set({ dots: 1 })
  for (let i = 2; i <= 3; i++) {
    await a.wait(520)
    await a.set({ dots: i })
    await a.wait(200)
    await a.set({ arcs: i - 1 })
  }
  await a.wait(900)
  await a.set({ named: true })
}

const DATES = ['14 Sep', '14 Oct', '14 Nov']
// Columns as fractions of the stage width; the fourth is the predicted charge
const COLS = [0.14, 0.39, 0.64, 0.88]
// Narrower, the columns pull in so the last label stays whole
const COLS_COMPACT = [0.13, 0.36, 0.59, 0.82]

export default function RepeatCard() {
  return (
    <Stage<S> width={440} height={220} compact={{ below: 400, width: 300, height: 210 }} initial={START} poster={DONE} script={script} play="once" className="stc strp">
      {(s, _rect, layout) => {
        const w = layout === 'compact' ? 300 : 440
        const line = layout === 'compact' ? 146 : 156
        const x = (layout === 'compact' ? COLS_COMPACT : COLS).map((c) => Math.round(c * w))
        const arc = (i: number) => {
          const a = x[i], b = x[i + 1], peak = line - 18 - (b - a) * 0.5
          return `M ${a} ${line - 18} Q ${(a + b) / 2} ${peak} ${b} ${line - 18}`
        }
        return (
          <>
            <div className="strp-name stc-in" data-on={s.named || undefined}>
              <span className="stc-chip" data-tone="sun">Repeats monthly · GH₵ 365</span>
            </div>

            <svg className="strp-lines" width={w} height={220} viewBox={`0 0 ${w} 220`} aria-hidden>
              <line x1={x[0] - 30} x2={x[3] + 20} y1={line} y2={line} className="strp-base" />
              {[0, 1].map((i) => (
                <path key={i} d={arc(i)} pathLength={1} className="strp-arc" data-on={s.arcs > i || undefined} />
              ))}
              <path d={arc(2)} pathLength={1} className="strp-arc strp-arc--next" data-on={s.named || undefined} />
            </svg>

            {DATES.map((d, i) => (
              <div key={d} className="strp-col" style={{ left: x[i], top: line }}>
                <img className="strp-dot" src="/demo/img/dstv.png" alt="" data-on={s.dots > i || undefined} />
                <span className="strp-date" data-on={s.dots > i || undefined}>{d}</span>
              </div>
            ))}
            <div className="strp-col" style={{ left: x[3], top: line }}>
              <span className="strp-dot strp-dot--next" data-on={s.named || undefined} />
              <span className="strp-date strp-date--next" data-on={s.named || undefined}>{layout === 'compact' ? '14 Dec' : 'Next: 14 Dec'}</span>
            </div>
          </>
        )
      }}
    </Stage>
  )
}

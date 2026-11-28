import { Stage, type Act } from '../../kit'
import '../st-cards/cards.css'
import './remind.css'

// Card four, "Reminds you first". An object: subtrack's own reminder, as
// subtrack.pen draws it (22 Notification & Widget), arriving on Tuesday for a
// charge on Thursday. Three days sit behind it; today is marked, and the day
// it charges is ringed once the reminder has landed. It plays once as the card
// scrolls in.
//
// Real strings: the three days, and the reminder's head, title and body.

type S = { note: boolean; ring: boolean }

async function script(a: Act<S>) {
  await a.wait(600)
  await a.set({ note: true })
  await a.wait(700)
  await a.set({ ring: true })
}

const DAYS = [
  { d: 'Tue', n: 7, today: true },
  { d: 'Wed', n: 8 },
  { d: 'Thu', n: 9, due: true },
]

export default function RemindCard() {
  return (
    <Stage<S> width={440} height={220} compact={{ below: 400, width: 300, height: 230 }} initial={{ note: false, ring: false }} poster={{ note: true, ring: true }} script={script} play="once" className="stc strm">
      {(s) => (
        <div className="strm-wrap">
          <div className="strm-days">
            {DAYS.map(({ d, n, today, due }) => (
              <span key={d} className="strm-day" data-today={today || undefined} data-due={due || undefined} data-ring={(due && s.ring) || undefined}>
                <span className="strm-day__name">{today ? 'Today' : d}</span>
                <span className="strm-day__num">{n}</span>
              </span>
            ))}
          </div>
          <div className="strm-note stc-in" data-on={s.note || undefined}>
            <img className="strm-logo" src="/demo/img/primevideo.png" alt="" />
            <span className="strm-text">
              <span className="strm-head"><span>subtrack</span><span>now</span></span>
              <span className="strm-title">Prime Video renews Thursday</span>
              <span className="strm-body">GH₵ 75 from your GCB card. Still watching? Tap to review.</span>
            </span>
          </div>
        </div>
      )}
    </Stage>
  )
}

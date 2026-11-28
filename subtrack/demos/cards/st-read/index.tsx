import { Stage, type Act } from '../../kit'
import '../st-cards/cards.css'
import './read.css'

// Card one, "Reads your texts". One bank text, as it sits in Messages. The
// three facts subtrack takes from it are marked in place, one after another,
// and come out under it as chips. It plays once as the card scrolls in.
//
// Real strings: the sender, the text, and the three chips.

type S = { marks: number; chips: number }

const START: S = { marks: 0, chips: 0 }
const DONE: S = { marks: 3, chips: 3 }

async function script(a: Act<S>) {
  await a.wait(500)
  for (let i = 1; i <= 3; i++) {
    await a.set({ marks: i })
    await a.wait(260)
  }
  await a.wait(240)
  for (let i = 1; i <= 3; i++) {
    await a.set({ chips: i })
    await a.wait(110)
  }
}

const Mark = ({ n, s, children }: { n: number; s: S; children: string }) => (
  <span className="str-mark" data-on={s.marks >= n || undefined}>{children}</span>
)

export default function ReadCard() {
  return (
    <Stage<S> width={440} height={220} compact={{ below: 400, width: 300, height: 230 }} initial={START} poster={DONE} script={script} play="once" className="stc str">
      {(s) => (
        <div className="str-wrap">
          <div className="str-from">
            <img className="stc-logo" src="/demo/img/ecobank.png" alt="" />
            <span>Ecobank</span>
          </div>
          <div className="str-bubble">
            Your acct ****4471 was debited <Mark n={1} s={s}>GHS 89.00</Mark> at <Mark n={2} s={s}>SHOPRITE</Mark> ACCRA MALL on <Mark n={3} s={s}>02-Nov-26</Mark>.
          </div>
          <div className="str-chips">
            {['GH₵ 89', 'Shoprite', '2 Nov'].map((t, i) => (
              <span key={t} className="stc-chip stc-in" data-tone={i === 0 ? 'sun' : undefined} data-on={s.chips > i || undefined}>{t}</span>
            ))}
          </div>
        </div>
      )}
    </Stage>
  )
}

import { ShoppingBasket, Utensils, CarTaxiFront, Smartphone } from 'lucide-react'
import { Stage, type Act } from '../../kit'
import '../st-cards/cards.css'
import './sort.css'

// Card three, "Sorts the rest". A stat: what the month's other spending came
// to, and one bar split by where it went, in subtrack's category colours
// (subtrack.pen, 35 Categories). The bar fills a category at a time, each
// lighting its row below. It plays once as the card scrolls in.
//
// Real strings: the total, its label, and the four categories with amounts.

type S = { step: number }

const CATS = [
  { name: 'Groceries', amount: 470, tone: 'mint', Icon: ShoppingBasket },
  { name: 'Eating out', amount: 300, tone: 'tomato', Icon: Utensils },
  { name: 'Transport', amount: 275, tone: 'sky', Icon: CarTaxiFront },
  { name: 'Data & airtime', amount: 195, tone: 'sun', Icon: Smartphone },
]
const TOTAL = CATS.reduce((n, c) => n + c.amount, 0)

async function script(a: Act<S>) {
  await a.wait(500)
  for (let i = 1; i <= CATS.length; i++) {
    await a.set({ step: i })
    await a.wait(420)
  }
}

export default function SortCard() {
  return (
    <Stage<S> width={440} height={220} compact={{ below: 400, width: 300, height: 250 }} initial={{ step: 0 }} poster={{ step: 4 }} script={script} play="once" className="stc sts">
      {(s) => (
        <div className="sts-wrap">
          <div className="sts-stat">
            <span className="sts-total">GH₵ {TOTAL.toLocaleString('en-US')}</span>
            <span className="sts-label">on everything else in November</span>
          </div>
          <div className="sts-bar">
            {CATS.map((c, i) => (
              <span key={c.name} className="sts-seg" data-tone={c.tone} data-on={s.step > i || undefined} style={{ flexGrow: c.amount / TOTAL }} />
            ))}
          </div>
          <div className="sts-legend">
            {CATS.map(({ name, amount, tone, Icon }, i) => (
              <span key={name} className="sts-cat" data-on={s.step > i || undefined}>
                <span className="sts-icon" data-tone={tone}><Icon size={14} strokeWidth={2.4} /></span>
                <span className="sts-name">{name}</span>
                <span className="sts-amount">{amount}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </Stage>
  )
}

import { useEffect, useRef, useState } from 'react'
import { RECEIPT } from './data'
import { Icon, Mark } from './icons'

const STATUS = { processing: 'Adding up your month…', printing: 'Printing your receipt…', done: 'Ready to share' }

const BARS = 'M0 0h1v50h-1zM3 0h2v50h-2zM8 0h1v50h-1zM11 0h2v50h-2zM16 0h3v50h-3zM20 0h2v50h-2zM24 0h2v50h-2zM29 0h1v50h-1zM32 0h4v50h-4zM38 0h1v50h-1zM41 0h1v50h-1zM43 0h4v50h-4zM49 0h4v50h-4zM54 0h2v50h-2zM57 0h2v50h-2zM61 0h4v50h-4zM66 0h3v50h-3zM70 0h1v50h-1zM74 0h1v50h-1zM76 0h1v50h-1zM79 0h1v50h-1zM83 0h1v50h-1zM87 0h2v50h-2zM91 0h1v50h-1zM94 0h3v50h-3zM99 0h1v50h-1zM102 0h3v50h-3zM107 0h2v50h-2zM112 0h2v50h-2zM115 0h4v50h-4zM120 0h2v50h-2zM124 0h1v50h-1zM128 0h1v50h-1zM132 0h4v50h-4zM138 0h1v50h-1zM141 0h2v50h-2zM145 0h3v50h-3zM150 0h4v50h-4zM156 0h2v50h-2zM159 0h2v50h-2zM164 0h2v50h-2zM168 0h1v50h-1zM171 0h1v50h-1zM174 0h2v50h-2zM177 0h1v50h-1zM180 0h2v50h-2zM184 0h1v50h-1zM188 0h2v50h-2zM192 0h3v50h-3zM198 0h2v50h-2zM202 0h2v50h-2zM205 0h3v50h-3zM210 0h1v50h-1zM214 0h1v50h-1zM217 0h1v50h-1zM220 0h1v50h-1zM222 0h4v50h-4zM228 0h1v50h-1zM232 0h3v50h-3zM237 0h2v50h-2z'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Printer() {
  const [stage, setStage] = useState<keyof typeof STATUS>('done')
  const box = useRef<HTMLDivElement>(null)
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined)

  function print() {
    clearTimeout(wait.current)
    setStage('processing')
    wait.current = setTimeout(() => {
      if (still()) return setStage('done')
      setStage('printing')
      wait.current = setTimeout(() => setStage('done'), 1750)
    }, 500)
  }

  useEffect(() => {
    if (still()) return
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      seen.disconnect()
      print()
    }, { threshold: 0.15 })
    seen.observe(box.current!)
    return () => {
      seen.disconnect()
      clearTimeout(wait.current)
    }
  }, [])

  return (
    <div className="printer" data-stage={stage} ref={box}>
      <div className="machine">
        <div className="machine-top">
          <span className="machine-logo"><Mark size={19} /></span>
          <button className="again press" type="button" onClick={print}><Icon name="again" size={15} stroke={2.2} />Print again</button>
        </div>
        <div className="screen">
          <div className="screen-total"><span>November 2026</span><strong>GH₵ 1,134.00</strong></div>
          <div className="screen-status">
            <span className="stage-icon"><Icon className="spin" name="spin" size={16} stroke={2.2} /><Icon className="ok" name="done" size={16} stroke={2.2} /></span>
            <span aria-live="polite">{STATUS[stage]}</span>
          </div>
        </div>
        <span className="slot" />
      </div>
      <div className="out">
        <div className="paper">
          <div className="till">
            <div className="till-head"><Mark size={30} /><strong>subtrack</strong><span>November 2026, 8 paid</span></div>
            <div className="cut" />
            <ul className="till-lines">
              {RECEIPT.map(([name, amount]) => <li key={name}><span>{name}</span><i /><strong>{amount}</strong></li>)}
            </ul>
            <div className="till-total"><strong>Total</strong><strong>GH₵ 1,134.00</strong></div>
            <div className="cut" />
            <svg className="bars" viewBox="0 0 240 50" preserveAspectRatio="none" aria-hidden="true"><path d={BARS} /></svg>
          </div>
        </div>
      </div>
    </div>
  )
}

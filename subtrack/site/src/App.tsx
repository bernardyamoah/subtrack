import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from '@ui-sdk/react/accordion'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { useEffect, useRef, useState } from 'react'
import latest from '../public/downloads/latest.json'
import { Backdrop } from './Backdrop'
import { FAQ, SENDERS, SHOTS } from './data'
import { Finder } from './Finder'
import { Brand, Icon, Lock, Mark } from './icons'
import { Printer } from './Printer'
import LightRays from './react-bits/LightRays'
import { useMotion } from './useMotion'

function Download({ onTap, small }: { onTap: () => void; small?: boolean }) {
  return (
    <a className={small ? 'button button-small press' : 'button press'} href={latest.url} download onClick={onTap}>
      {small ? 'Download' : <><Icon name="download" size={18} />Download for Android</>}
    </a>
  )
}

function InstallSteps({ shown }: { shown: boolean }) {
  return (
    <div className="install" aria-live="polite">
      {shown && (
        <div className="install-card">
          <p>Once it’s downloaded</p>
          <ol>
            <li>Open the file</li>
            <li>Allow installs from your browser, if your phone asks</li>
            <li>Tap Install</li>
          </ol>
        </div>
      )}
    </div>
  )
}

const BARS = [['Subscriptions', '1,134', 100], ['Transfers', '900', 79], ['Giving', '200', 18], ['Transport', '27', 3]] as const

function WhatItDoes() {
  return (
    <section id="what" className="stack">
      <h2 data-move="">What it does</h2>
      <div className="cards">
        <article className="card card-wide">
          <div className="card-copy">
            <h3>Reads your texts</h3>
            <p>MoMo and bank alerts, read right on your phone. Chats are never touched, and login codes are skipped.</p>
          </div>
          <div className="texts" data-move="">
            <div className="text">
              <span className="text-from"><Brand id="ecobank" size={22} />Ecobank<span>5 Nov</span></span>
              <span className="text-body">Card ending 4471 debited <mark data-text="GHS 140.00">GHS 140.00</mark> at <mark data-text="NETFLIX.COM">NETFLIX.COM</mark></span>
            </div>
            <div className="text text-found">
              <Brand id="netflix" size={40} />
              <span><strong>Netflix</strong><small>Next, Sat 5 Dec</small></span>
              <strong>GH₵ 140</strong>
            </div>
          </div>
        </article>
        <article className="card card-demo">
          <div>
            <div className="months" data-move="" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /></div>
            <div className="months-ends"><span>May</span><span>Next, 1 Dec</span></div>
          </div>
          <div className="card-copy"><h3>Finds what repeats</h3><p>DStv, seven months running. It goes on your list with its next date.</p></div>
        </article>
        <article className="card card-demo">
          <div className="bars-chart" data-move="">
            {BARS.map(([name, amount, width]) => <div key={name}><span>{name}</span><i style={{ width: `${width}%` }} /><span>{amount}</span></div>)}
          </div>
          <div className="card-copy"><h3>Sorts the rest</h3><p>Transfers, giving, transport. See where everything else goes.</p></div>
        </article>
        <article className="card card-demo">
          <div className="notice" data-move=""><Mark size={36} /><span><strong>ChatGPT Plus charges Wednesday</strong><small>GH₵ 260 from your Stanbic card</small></span></div>
          <div className="card-copy"><h3>Reminds you first</h3><p>A heads-up two days before a subscription charges.</p></div>
        </article>
      </div>
    </section>
  )
}

function InsideTheApp() {
  const section = useRef<HTMLElement>(null)

  useEffect(() => {
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      near.disconnect()
      for (const [id] of SHOTS) new Image().src = `/img/screens/ray-${id}.webp`
    }, { rootMargin: '600px' })
    near.observe(section.current!)
    return () => near.disconnect()
  }, [])

  return (
    <section id="app" className="card inside" ref={section}>
      <Tabs defaultValue="home" orientation="vertical">
        <div className="inside-copy">
          <h2 data-move="">Inside the app</h2>
          <TabsList aria-label="Screens">
            {SHOTS.map(([id, name, text]) => (
              <TabsTab key={id} value={id} aria-labelledby={`shot-${id}`} aria-describedby={`shot-${id}-text`}>
                <span id={`shot-${id}`}>{name}</span>
                <span id={`shot-${id}-text`} className="shot-text"><span>{text}</span></span>
              </TabsTab>
            ))}
          </TabsList>
        </div>
        {SHOTS.map(([id, name]) => (
          <TabsPanel key={id} value={id}>
            <div className="phone" data-move="">
              <img src={`/img/screens/ray-${id}.webp`} alt={`${name} screen in subtrack`} width={780} height={1688} loading="lazy" decoding="sync" />
            </div>
          </TabsPanel>
        ))}
      </Tabs>
    </section>
  )
}

function Questions() {
  return (
    <section id="faq" className="split split-top">
      <h2 data-move="">Questions</h2>
      <Accordion className="card faq" multiple hiddenUntilFound defaultValue={[FAQ[0][0]]}>
        {FAQ.map(([question, answer]) => (
          <AccordionItem key={question} value={question}>
            <AccordionHeader><AccordionTrigger>{question}<Icon name="chevron" size={18} /></AccordionTrigger></AccordionHeader>
            <AccordionPanel><p>{answer}</p></AccordionPanel>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}

export default function App() {
  const [steps, setSteps] = useState<'hero' | 'end' | null>(null)
  const heroTap = () => setSteps('hero')
  useMotion()

  return (
    <>
      <a className="skip" href="#download">Skip to download</a>
      <div className="site" id="top">
        <main>
          <Finder
            header={
              <header>
                <a className="logo" href="#top"><Mark size={26} /><span translate="no">subtrack</span></a>
                <nav aria-label="Page">
                  <a href="#what">What it does</a>
                  <a href="#app">The app</a>
                  <a href="#privacy">Privacy</a>
                  <a href="#faq">Questions</a>
                </nav>
                <Download small onTap={heroTap} />
              </header>
            }
            hero={
              <div className="hero">
                <h1>Every payment that leaves, found for you</h1>
                <p>subtrack reads your MoMo and bank texts, finds every subscription you pay for, and reminds you before each one charges.</p>
                <div id="download" className="hero-button"><Download onTap={heroTap} /></div>
              </div>
            }
            steps={<InstallSteps shown={steps === 'hero'} />}
          />
          <div className="page sections">
            <WhatItDoes />
            <InsideTheApp />
            <section className="split">
              <Printer />
              <div className="receipt-copy"><h2 data-move="">Your month, on a receipt</h2><p>Save it, or share it in one tap.</p></div>
            </section>
            <section id="privacy" className="privacy">
              <Lock />
              <h2>Your texts stay on your phone</h2>
              <div>
                <p>They are read on the phone. Nothing from them is sent unless you turn on Use AI.</p>
                <p>No account, and it never asks for your PIN or bank password.</p>
                <p>Wipe everything from Settings.</p>
              </div>
            </section>
            <section className="stack">
              <h2 data-move="">Works with the texts you already get</h2>
              <ul className="senders">
                {SENDERS.map(([id, name, kind]) => <li className="card" data-move="" key={id}><Brand id={id} size={44} /><span><strong>{name}</strong><small>{kind}</small></span></li>)}
              </ul>
            </section>
            <Questions />
          </div>
        </main>
        <div className="end">
          <Backdrop className="beam"><LightRays raysColor="#998EFF" lightSpread={0.8} rayLength={3} raysSpeed={0.7} intensity={0.9} /></Backdrop>
          <div className="page end-inner">
            <div data-move=""><Mark size={88} /></div>
            <h2>Find yours</h2>
            <Download onTap={() => setSteps('end')} />
            <InstallSteps shown={steps === 'end'} />
            <footer><span>{`Version ${latest.version}`}</span><a href="https://bernardyamoah.com">Made by Bernard Yamoah</a></footer>
          </div>
        </div>
      </div>
    </>
  )
}

import { useMemo, useState } from 'react'
import { go, useApp } from '../App'
import { useData } from '../store'
import { current, plan } from '../progress'
import { fa, DAY, nowS } from '../fa'
import { AccessBanner } from './AccessBanner'

const GOLD = '#C9A23F'
const podStyle: React.CSSProperties = {
  position: 'absolute', bottom: 0, width: 74, height: 112, textDecoration: 'none', borderRadius: 9999,
  background: 'linear-gradient(170deg,#3E7376,#0E3E4A 60%)', color: '#DDEEEE',
  boxShadow: '0 8px 14px rgba(20,20,20,.35),0 0 0 3px #E4E3DF,0 0 0 4px #C9A65E',
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px 6px', textAlign: 'center',
}

export function Home() {
  const { course, joinedAt } = useApp()
  const data = useData()
  const slots = useMemo(() => (course ? plan(course, data) : []), [course, data])
  const cur = current(slots)
  const curPhase = cur ? cur.phaseIndex : (course?.phases.length ?? 1) - 1
  const [sel, setSel] = useState<number | null>(null)
  const shown = sel ?? curPhase
  const days = joinedAt ? Math.max(1, Math.ceil((nowS() - joinedAt) / DAY)) : 1

  const phaseSlots = slots.filter(x => x.phaseIndex === shown)
  const doneInPhase = phaseSlots.filter(x => x.done).length
  const phase = course?.phases[shown]

  let cta = 'در حال بارگذاری…', action = () => {}, note = ''
  if (course && !cur) { cta = 'همهٔ جلسه‌ها را گذراندی'; note = 'فازهای بعدی به‌زودی اضافه می‌شوند.' }
  else if (cur) {
    if (cur.reason === 'paywall') { cta = 'تمدید اشتراک برای ادامه'; action = () => go('/subscription'); note = cur.s.title }
    else if (cur.reason === 'wait') {
      const h = Math.ceil((cur.openAt - nowS()) / 3600)
      cta = `جلسهٔ بعد ${fa(h)} ساعت دیگر باز می‌شود`; note = 'فاصله برای جا افتادن تمرین است. فعلاً یک پرونده در دادگاه باز کن.'
      action = () => go('/court')
    } else { cta = 'درس امروز: ' + cur.s.title; action = () => go('/session/' + cur.s.code); note = cur.phase.title }
  }
  const steps = cur ? ['گوش دادن درس', 'تمرین جلسه', 'باز شدن جلسهٔ بعد'] : []

  return (
    <div className="screen" style={{ background: '#F1F1EF', color: '#151515', padding: '20px 22px 14px', justifyContent: 'space-between', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
          <span style={{ fontSize: 34, fontWeight: 800 }}>{fa(days)}</span>
          <span style={{ fontSize: 13, fontWeight: 500, color: '#5B5B58' }}>روز حاکمیت</span>
        </div>
        <a href="#/settings" aria-label="تنظیمات و نوشته‌های من" style={{ width: 50, height: 50, borderRadius: '50%', background: `radial-gradient(circle at 34% 28%,#F6E2A8 0%,${GOLD} 42%,#8A5A14 100%)`, boxShadow: '0 6px 12px rgba(120,80,20,.35),0 0 0 4px #E4E3DF,0 0 0 5px #C9A65E', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#151515" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l3 3v15H6z" /><path d="M9 10h6M9 14h6M9 18h3" /></svg>
        </a>
      </div>
      <AccessBanner />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div style={{ height: 1, background: '#C9A65E', opacity: .55 }} /><div style={{ height: 1, background: '#fff' }} />
      </div>

      <div style={{ position: 'relative', width: 346, maxWidth: '100%', height: 300, alignSelf: 'center' }}>
        <div style={{ position: 'absolute', top: 0, left: '50%', marginLeft: -125, width: 250, height: 250, borderRadius: '50%', padding: 9, background: 'linear-gradient(145deg,#E8D29C,#C9A65E 55%,#9A6B1F)', boxShadow: '0 10px 22px rgba(20,20,20,.18),inset 0 1px 1px rgba(255,255,255,.6)' }}>
          <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', background: '#D8D7D3' }}>
            <img src={import.meta.env.BASE_URL + "img/compass.jpg"} alt="قطب‌نمای سیاه و طلایی" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, borderRadius: '50%', boxShadow: 'inset 8px 10px 18px rgba(20,20,20,.45),inset -6px -6px 14px rgba(255,255,255,.35)' }} />
          </div>
        </div>
        <div style={{ position: 'absolute', top: 258, left: 0, right: 0, textAlign: 'center', fontSize: 13, fontWeight: 500, color: '#5B5B58' }}>ناخدای کشتی ذهن</div>
        <a href="#/court" style={{ ...podStyle, right: 0 }}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#DDEEEE" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v18M7 21h10M4 8h16M6 8l-3 6a3 3 0 0 0 6 0zM18 8l-3 6a3 3 0 0 0 6 0z" /></svg>
          <span style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.3 }}>دادگاه باورها</span>
        </a>
        <a href="#/voice" style={{ ...podStyle, left: 0 }}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#DDEEEE" strokeWidth="1.6" strokeLinecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" /></svg>
          <span style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.3 }}>صدای درون</span>
        </a>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
        <div role="radiogroup" aria-label="فازهای سفر" style={{ display: 'flex', gap: 4 }}>
          {course?.phases.map((p, i) => {
            const on = i === shown
            let dot: React.CSSProperties = { width: 16, height: 16, borderRadius: '50%', transform: on ? 'scale(1.25)' : undefined }
            if (i < curPhase) dot = { ...dot, background: 'radial-gradient(circle at 35% 30%,#3E7376,#0E3E4A)', boxShadow: '0 2px 3px rgba(20,20,20,.35)' }
            else if (i === curPhase) dot = { ...dot, background: `radial-gradient(circle at 35% 30%,#F6E2A8,${GOLD})`, boxShadow: `0 0 0 3px #F1F1EF,0 0 0 4px #151515,0 0 10px ${GOLD}` }
            else dot = { ...dot, background: '#E4E3DF', boxShadow: 'inset 2px 2px 3px rgba(90,90,86,.5),inset -1px -1px 2px #fff' }
            return <button key={p.code} role="radio" aria-checked={on} aria-label={'فاز ' + fa(i + 1) + ': ' + p.title} onClick={() => setSel(i)} style={{ width: 36, height: 40, border: 'none', background: 'transparent', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><span style={dot} /></button>
          })}
        </div>
        {phase && <div style={{ fontSize: 13, color: '#5B5B58', textAlign: 'center' }}>
          <span style={{ fontWeight: 700, color: '#151515' }}>فاز {fa(shown + 1)}: {phase.title}</span> · {fa(doneInPhase)} از {fa(phaseSlots.length)} جلسه
        </div>}
        <div style={{ width: 200, height: 6, borderRadius: 9999, background: '#E4E3DF', boxShadow: 'inset 1px 1px 2px rgba(90,90,86,.45)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: (phaseSlots.length ? Math.round(doneInPhase / phaseSlots.length * 100) : 0) + '%', background: '#0E3E4A', borderRadius: 9999 }} />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="well"><button className="cta" onClick={action} disabled={!cur}>{cta}</button></div>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 6, textAlign: 'center' }}>
          {steps.map((s, i) => (
            <li key={s} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
              <span style={{ width: 28, height: 28, lineHeight: '28px', borderRadius: '50%', fontSize: 13, fontWeight: 800, color: '#5B5B58', boxShadow: 'inset 1px 1px 3px rgba(90,90,86,.45),inset -1px -1px 2px #fff' }}>{fa(i + 1)}</span>
              <span style={{ fontSize: 13, lineHeight: 1.3 }}>{s}</span>
            </li>
          ))}
        </ol>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(201,166,94,.6)', paddingTop: 2 }}>
        <span style={{ fontSize: 13, color: '#5B5B58' }}>{note}</span>
        <a href="#/mountain" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>کوهستان تحول
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
        </a>
      </div>
    </div>
  )
}

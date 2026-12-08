import { useMemo } from 'react'
import { useApp } from '../App'
import { useData } from '../store'
import { plan, current } from '../progress'
import { fa, nowS, DAY } from '../fa'
import { AccessBanner } from './AccessBanner'

const accent = '#8FD3D0'

export function Mountain() {
  const { course, joinedAt } = useApp()
  const data = useData()
  const slots = useMemo(() => (course ? plan(course, data) : []), [course, data])
  const done = slots.filter(x => x.done).length
  const pct = slots.length ? done / slots.length : 0
  const cur = current(slots)
  // The needle climbs the main ridge from the foot (y 380) to the summit (y 60).
  const nx = 200 - pct * 20, ny = 380 - pct * 320
  const days = joinedAt ? Math.max(1, Math.ceil((nowS() - joinedAt) / DAY)) : 1
  const metrics = [
    { label: 'جلسهٔ گذرانده', value: fa(done) },
    { label: 'روز حاکمیت', value: fa(days) },
    { label: 'باور محاکمه‌شده', value: fa(data.cases.length) },
    { label: 'خودگویی ثبت‌شده', value: fa(data.voices.length) },
  ]

  return (
    <div className="screen" style={{ background: '#04131C', color: '#DDEEEE' }}>
      <div className="topbar">
        <a className="iconbtn" href="#/" aria-label="بازگشت به اتاق فرمان">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </a>
        <span style={{ fontSize: 14, fontWeight: 500, opacity: .85 }}>کوهستان تحول</span>
        <span style={{ width: 44 }} />
      </div>
      <AccessBanner dark />
      <div style={{ padding: '8px 24px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
            <span style={{ fontSize: 13, opacity: .75 }}>ارتفاع صعود</span>
            <span style={{ fontSize: 50, fontWeight: 800, color: accent, letterSpacing: -1 }}>{fa(Math.round(pct * 100))}٪</span>
          </div>
          {cur && <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 9999, background: '#0A2430', marginBottom: 8 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: accent, boxShadow: `0 0 8px ${accent}` }} />
            <span style={{ fontSize: 13, fontWeight: 700, color: accent }}>فاز {fa(cur.phaseIndex + 1)}: {cur.phase.title}</span>
          </div>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', columnGap: 20, rowGap: 10 }}>
          {metrics.map(m => (
            <div key={m.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 8, borderTop: '1px solid rgba(221,238,238,.14)' }}>
              <span style={{ fontSize: 13, opacity: .75 }}>{m.label}</span>
              <span style={{ fontSize: 20, fontWeight: 700, color: accent }}>{m.value}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ position: 'relative', flexGrow: 1, minHeight: 380, marginTop: 8 }}>
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
          <img src={import.meta.env.BASE_URL + "img/night-mountain.jpg"} alt="رشته‌کوه برفی در شب" style={{ position: 'absolute', top: -107, left: '50%', marginLeft: -195, width: 390, height: 771 }} />
          <span aria-hidden="true" style={{ position: 'absolute', inset: '0 0 auto 0', height: 40, background: 'linear-gradient(#04131C,rgba(4,19,28,0))' }} />
          <span aria-hidden="true" style={{ position: 'absolute', inset: 'auto 0 0 0', height: 90, background: 'linear-gradient(rgba(10,34,40,0),#0A2228)' }} />
          <svg aria-hidden="true" viewBox="0 0 390 412" width="390" height="412" style={{ position: 'absolute', top: 0, left: '50%', marginLeft: -195, overflow: 'visible' }}>
            <defs><filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="4" /></filter></defs>
            <line x1={nx} y1={-200} x2={nx} y2={ny} stroke={accent} strokeWidth="1" />
            <circle cx={nx} cy={ny} r="9" fill={accent} opacity=".8" filter="url(#glow)" />
            <circle cx={nx} cy={ny} r="4.5" fill={accent} stroke="#F4FAF9" strokeWidth="1.2" />
            <text x={nx + 12} y={ny - 12} fill={accent} fontSize="13" fontWeight="700" fontFamily="Vazirmatn, sans-serif">تو اینجایی</text>
          </svg>
        </div>
      </div>

      <div style={{ background: '#0A2228', padding: '8px 16px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {course?.phases.map((p, i) => {
          const ps = slots.filter(x => x.phaseIndex === i)
          const d = ps.filter(x => x.done).length
          return (
            <div key={p.code} style={{ display: 'grid', gridTemplateColumns: '1fr 120px 48px', alignItems: 'center', gap: 10, fontSize: 13 }}>
              <span style={{ fontWeight: cur?.phaseIndex === i ? 800 : 500 }}>فاز {fa(i + 1)}: {p.title}</span>
              <span style={{ height: 6, borderRadius: 9999, background: '#061A20', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: (ps.length ? d / ps.length * 100 : 0) + '%', background: accent }} /></span>
              <span style={{ textAlign: 'left', color: '#9FB8B8' }}>{fa(d)}/{fa(ps.length)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

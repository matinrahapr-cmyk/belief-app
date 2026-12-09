import { useState } from 'react'
import { update, useData, uid, type Case } from '../store'
import { fa, nowS } from '../fa'

const ink = '#1F180E', muted = '#5E5246', bronze = '#7A6450'
const S = [
  { label: 'کیفرخواست', q: 'یک قانون ذهنی‌ات را بنویس که «باید»، «هرگز» یا «همیشه» دارد.', hint: 'آن را به شکل یک ادعا بنویس، نه حقیقت. مثلاً: «ادعا می‌شود که من باید در هر کاری بهترین باشم، وگرنه بازنده‌ام.»', field: 'متن کیفرخواست', ph: 'ادعا می‌شود که من باید ...', key: 'charge' as const },
  { label: 'تبارشناسی', q: 'این قانون در کودکی، از چه چیزی محافظتت می‌کرد؟', hint: 'به سال‌های اول زندگی برگرد، حدود ۲ تا ۶ سالگی. به یک خاطره یا جملهٔ تکراری فکر کن. صدای چه کسی است؟ آن موقع چه دردی را از تو دور نگه می‌داشت؟', field: 'ریشه و انگیزهٔ این قانون', ph: 'وقتی بچه بودم ...', key: 'origin' as const },
  { label: 'استماع شهود', q: 'چه شواهدی له و علیه آن داری؟', hint: 'ذهن فقط شواهد موافق را جمع می‌کند، پس ستون «علیه» مهم‌تر است. آزمون تاریخی: آیا این قانون در تمام زندگی‌ات، حتی یک بار، اشتباه درآمده؟' },
  { label: 'صدور حکم', q: 'این باور تو را به ارزش‌هایت نزدیک می‌کند یا دور؟', hint: 'دنبال درست یا غلط نباش؛ بپرس به کارت می‌آید یا نه. اگر دورت می‌کند، با آن نجنگ. فقط نامش را بگذار.' },
]
const VERDICTS = ['نزدیکم می‌کند', 'دورم می‌کند'], OPS = ['توسعه', 'اصلاح', 'انقباض']
const nameOf = (charge: string) => `ذهنم دوباره دارد کیفرخواست قدیمیِ «${charge.trim().slice(0, 60)}» را می‌خواند.`

function Rate({ label, value, onChange, disabled }: { label: string; value: number | undefined; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: muted }}>
      <span>{label}: <strong style={{ color: ink }}>{value === undefined ? '—' : fa(value) + '٪'}</strong></span>
      <input type="range" min={0} max={100} step={5} value={value ?? 50} disabled={disabled} onChange={e => onChange(+e.target.value)}
        aria-valuetext={value === undefined ? 'انتخاب نشده' : fa(value) + ' درصد'} style={{ width: '100%', accentColor: '#0E3E4A' }} />
    </label>
  )
}
const blank = (): Case => ({ id: uid(), at: 0, charge: '', origin: '', pro: '', con: '', verdict: -1, op: -1 })

const pill = (on: boolean): React.CSSProperties => ({ minHeight: 44, borderRadius: 9999, fontSize: 14, fontWeight: 700, padding: '0 6px',
  ...(on ? { border: 'none', background: '#0E3E4A', color: '#DDEEEE' } : { border: '1px solid rgba(31,24,14,.3)', background: 'transparent', color: ink }) })

export function Court() {
  const data = useData()
  const [st, setSt] = useState(0)
  const [c, setC] = useState<Case>(blank)
  const [stamped, setStamped] = useState(false)
  const [archive, setArchive] = useState(false)
  const caseNo = data.cases.length + (stamped ? 0 : 1)
  const s = S[st]
  const set = (k: keyof Case, v: string | number) => setC({ ...c, [k]: v })
  const from = new URLSearchParams(location.hash.split('?')[1] || '').get('from')
  const canNext = st === 0 ? c.charge.trim() && c.before !== undefined : st === 1 ? c.origin.trim() : st === 2 ? c.con.trim() : c.verdict >= 0 && c.after !== undefined && (c.verdict === 0 || (c.name || '').trim())
  const last = data.cases[data.cases.length - 1]

  async function next() {
    if (st < 3) return setSt(st + 1)
    if (stamped) { setC(blank()); setSt(0); setStamped(false); return }
    await update(d => ({ ...d, cases: [...d.cases, { ...c, at: nowS() }] }))
    setStamped(true)
  }

  if (archive) return (
    <div className="screen" style={{ background: '#E7E1D9', color: ink, padding: '12px 22px 24px', gap: 12 }}>
      <div className="topbar" style={{ padding: 0 }}>
        <button className="iconbtn" onClick={() => setArchive(false)} aria-label="بازگشت به دادگاه">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
        <span style={{ fontWeight: 700 }}>بایگانی پرونده‌ها</span><span style={{ width: 44 }} />
      </div>
      {[...data.cases].reverse().map((x, i) => (
        <article key={x.id} style={{ padding: 14, borderRadius: 18, background: '#F3EFE9', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <strong>پروندهٔ {fa(data.cases.length - i)}: «{x.charge}»</strong>
          <span style={{ fontSize: 13, color: muted }}>{x.op >= 0 ? 'حکم: ' + ['کارآمد', 'ناکارآمد', 'نیاز به اصلاح'][x.verdict] + ' · عملیات: ' + OPS[x.op] : 'حکم: ' + (VERDICTS[x.verdict] ?? '—')}{x.before !== undefined && x.after !== undefined ? ` · باور: ${fa(x.before)}٪ ← ${fa(x.after)}٪` : ''} · {new Date(x.at * 1000).toLocaleDateString('fa-IR')}</span>
        </article>
      ))}
      {!data.cases.length && <p style={{ color: muted }}>هنوز پرونده‌ای بسته نشده.</p>}
    </div>
  )

  return (
    <div className="screen" style={{ background: '#E7E1D9', color: ink }}>
      <div style={{ position: 'relative', height: 260, flex: 'none' }}>
        <img src={import.meta.env.BASE_URL + "img/hand-scales.jpg"} alt="دستی که ترازوی برنجی را نگه داشته" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 58%' }} />
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(rgba(231,225,217,.55),rgba(231,225,217,0) 25%,rgba(231,225,217,0) 70%,#E7E1D9)' }} />
        <div className="topbar" style={{ position: 'relative' }}>
          <a className="iconbtn" href="#/" aria-label="بازگشت به اتاق فرمان">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </a>
          <span style={{ padding: '4px 12px', borderRadius: 9999, background: 'rgba(243,239,233,.85)', fontSize: 13, fontWeight: 700 }}>پروندهٔ {fa(caseNo)}</span>
          <button className="iconbtn" aria-label="بایگانی دادگاه" onClick={() => setArchive(true)}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4" /></svg>
          </button>
        </div>
      </div>

      <ol aria-label="مراحل دادرسی" style={{ listStyle: 'none', margin: '0 20px', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 6 }}>
        {S.map((x, i) => (
          <li key={x.label} aria-current={i === st ? 'step' : undefined} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ height: 4, borderRadius: 9999, background: i < st ? ink : i === st ? bronze : 'rgba(31,24,14,.15)' }} />
            <span style={{ fontSize: 13, fontWeight: i === st ? 800 : 500, color: i === st ? ink : muted }}>{x.label}</span>
          </li>
        ))}
      </ol>

      <div style={{ flexGrow: 1, padding: '18px 22px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.35, fontWeight: 800 }}>{s.q}</h1>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: muted }}>{s.hint}</p>
        {st < 2 && s.key && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: muted }}>{s.field}
            <textarea className="field" rows={5} placeholder={s.ph} value={c[s.key]} onChange={e => set(s.key!, e.target.value)} />
          </label>
        )}
        {st === 0 && <Rate label="الان چقدر این را باور داری؟" value={c.before} onChange={v => set('before', v)} />}
        {st === 2 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: muted }}>شواهد له
              <textarea className="field" rows={7} style={{ padding: 12 }} placeholder="چه چیزی این باور را تأیید می‌کند؟" value={c.pro} onChange={e => set('pro', e.target.value)} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: muted }}>شواهد علیه
              <textarea className="field" rows={7} style={{ padding: 12 }} placeholder="کجا این قانون درست درنیامد؟" value={c.con} onChange={e => set('con', e.target.value)} />
            </label>
          </div>
        )}
        {st === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div role="radiogroup" aria-label="حکم" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 13, color: muted }}>حکم</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 6 }}>
                {VERDICTS.map((l, i) => <button key={l} role="radio" aria-checked={c.verdict === i} disabled={stamped}
                  onClick={() => setC({ ...c, verdict: i, name: i === 1 && !c.name ? nameOf(c.charge) : c.name })} style={pill(c.verdict === i)}>{l}</button>)}
              </div>
            </div>
            {c.verdict === 1 && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: muted }}>نام‌گذاری (هر وقت این فکر آمد، همین را به خودت بگو)
                <textarea className="field" rows={3} disabled={stamped} value={c.name || ''} onChange={e => set('name', e.target.value)} />
              </label>
            )}
            {c.verdict >= 0 && <Rate label="بعد از این دادرسی، چقدر باورش داری؟" value={c.after} disabled={stamped} onChange={v => set('after', v)} />}
            {stamped && (
              <div role="status" style={{ alignSelf: 'center', marginTop: 6, padding: '12px 22px', border: `2px solid ${bronze}`, borderRadius: 14, color: bronze, fontWeight: 800, fontSize: 16, transform: 'rotate(-4deg)', textAlign: 'center', lineHeight: 1.5 }}>
                مهر حکم<br /><span style={{ fontSize: 13, fontWeight: 500 }}>پروندهٔ {fa(caseNo)} بسته و بایگانی شد</span>
                {c.before !== undefined && c.after !== undefined && <><br /><span style={{ fontSize: 13, fontWeight: 500 }}>باور: از {fa(c.before)}٪ به {fa(c.after)}٪</span></>}
              </div>
            )}
            {stamped && from && <a href={'#/' + from} className="cta" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>بازگشت به جلسهٔ امروز</a>}
          </div>
        )}
      </div>

      <div style={{ margin: '12px 22px 0', padding: '10px 0', borderTop: '1px solid rgba(31,24,14,.14)', fontSize: 13, color: muted }}>
        بایگانی: {fa(data.cases.length)} پرونده{last ? ` · آخرین: «${last.charge.slice(0, 40)}»` : ''}
      </div>
      <div style={{ display: 'flex', gap: 10, padding: '6px 22px 22px' }}>
        <button onClick={() => { setSt(Math.max(0, st - 1)); setStamped(false) }} aria-label="مرحلهٔ قبل" disabled={stamped} style={{ flex: 'none', width: 56, height: 56, border: 'none', borderRadius: '50%', background: '#F3EFE9', color: '#0E3E4A', boxShadow: '0 4px 8px rgba(31,24,14,.18),0 0 0 1px rgba(14,62,74,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </button>
        <button className="cta" style={{ flexGrow: 1, width: 'auto' }} disabled={!stamped && !canNext} onClick={next}>
          {st < 3 ? 'مرحلهٔ بعد: ' + S[st + 1].label : stamped ? 'پروندهٔ تازه' : 'صدور حکم'}
        </button>
      </div>
    </div>
  )
}

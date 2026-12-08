import { useRef, useState } from 'react'
import { saveAudio, loadAudio, update, useData, uid } from '../store'
import { fa, nowS, DAY } from '../fa'

const TRAPS = ['کمال‌گرایی', 'امروز و فردا کردن', 'دلیل‌تراشی', 'نقش قربانی', 'درام‌سازی', 'لذت‌های آسان', 'انتقاد و عیب‌جویی', 'شفای بی‌نهایت']

export function Voice() {
  const data = useData()
  const [text, setText] = useState('')
  const [trap, setTrap] = useState(0)
  const [rec, setRec] = useState(false)
  const [secs, setSecs] = useState(0)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [saved, setSaved] = useState(false)
  const [micErr, setMicErr] = useState('')
  const mr = useRef<MediaRecorder | null>(null)
  const timer = useRef<number>(0)

  async function toggleRec() {
    if (rec) { mr.current?.stop(); return }
    setMicErr('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream)
      const chunks: Blob[] = []
      r.ondataavailable = e => chunks.push(e.data)
      r.onstop = () => { stream.getTracks().forEach(t => t.stop()); clearInterval(timer.current); setRec(false); setBlob(new Blob(chunks, { type: r.mimeType })) }
      r.start(); mr.current = r; setRec(true); setSecs(0); setSaved(false)
      timer.current = window.setInterval(() => setSecs(s => s + 1), 1000)
    } catch { setMicErr('دسترسی به میکروفون داده نشد. می‌توانی بنویسی.') }
  }

  async function save() {
    if (saved) { setSaved(false); return }
    const id = uid()
    if (blob) await saveAudio(id, blob)
    await update(d => ({ ...d, voices: [...d.voices, { id, at: nowS(), text: text.trim(), trap, hasAudio: !!blob }] }))
    setText(''); setBlob(null); setSaved(true)
  }

  async function play(id: string) {
    const b = await loadAudio(id)
    if (b) new Audio(URL.createObjectURL(b)).play()
  }

  const week = data.voices.filter(v => v.at > nowS() - 7 * DAY)
  const counts = TRAPS.map((_, i) => week.filter(v => v.trap === i).length)
  const order = counts.map((n, i) => [n, i]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 3)
  const max = order[0]?.[0] || 1
  const recent = [...data.voices].reverse().slice(0, 5)
  const mm = `${fa(Math.floor(secs / 60))}:${fa(String(secs % 60).padStart(2, '0'))}`

  return (
    <div className="screen" style={{ background: '#1B2B25', color: '#F4F2DC' }}>
      <div className="topbar">
        <a className="iconbtn" href="#/" aria-label="بازگشت به اتاق فرمان">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </a>
        <span style={{ fontSize: 14, fontWeight: 500, opacity: .85 }}>صدای درون</span>
        <span style={{ width: 44 }} />
      </div>
      <div style={{ padding: '8px 22px 0', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.35, fontWeight: 800 }}>صدای قدیمی را همان لحظه مچ بگیر.</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button onClick={toggleRec} aria-pressed={rec} aria-label="ضبط خودگویی" style={{ flex: 'none', width: 88, height: 88, border: 'none', borderRadius: '50%', padding: 0, background: 'radial-gradient(circle at 34% 28%,#FFE2B0 0%,#E6A85C 45%,#B97A35 100%)', boxShadow: '0 8px 18px rgba(0,0,0,.4),0 0 0 5px #162A24,0 0 0 6px rgba(230,168,92,.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#162A24" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{rec ? <rect x="7" y="7" width="10" height="10" rx="2" /> : <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>}</svg>
          </button>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: rec ? '#E6A85C' : '#F4F2DC' }}>{rec ? 'در حال ضبط · ' + mm : blob ? 'ضبط آماده است' : 'ضبط صوتی'}</span>
            <span style={{ fontSize: 13, color: '#D3D4C1', lineHeight: 1.5 }}>{micErr || (rec ? 'دوباره بزن تا ضبط تمام شود.' : 'همان جمله‌ای را که در سرت پیچید بلند بگو.')}</span>
          </div>
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#D3D4C1' }}>یا بنویس دقیقاً چه گفت
          <textarea rows={2} value={text} onChange={e => setText(e.target.value)} placeholder="«باز هم نمی‌رسی، بی‌خیالش شو...»" style={{ resize: 'none', border: 'none', borderRadius: 18, padding: '12px 14px', fontSize: 16, lineHeight: 1.5, color: '#F4F2DC', background: '#162A24', boxShadow: 'inset 3px 3px 8px rgba(0,0,0,.45)' }} />
        </label>
        <div role="radiogroup" aria-label="برچسب تله" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 13, color: '#D3D4C1' }}>کدام تله حرف می‌زد؟</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {TRAPS.map((l, i) => <button key={l} role="radio" aria-checked={trap === i} onClick={() => setTrap(i)} style={{ minHeight: 40, padding: '0 14px', borderRadius: 9999, fontSize: 13, fontWeight: 700, ...(trap === i ? { border: 'none', background: '#E6A85C', color: '#162A24' } : { border: '1px solid rgba(244,242,220,.3)', background: 'transparent', color: '#F4F2DC' }) }}>{l}</button>)}
          </div>
        </div>
        <button onClick={save} disabled={!saved && !text.trim() && !blob} style={{ height: 52, border: 'none', borderRadius: 9999, background: '#F4F2DC', color: '#162A24', fontSize: 16, fontWeight: 700, boxShadow: '0 6px 14px rgba(0,0,0,.35)', opacity: !saved && !text.trim() && !blob ? .5 : 1 }}>{saved ? 'ثبت شد · یکی دیگر' : 'ثبت در دفتر صدای درون'}</button>
      </div>

      {recent.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '16px 22px 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {recent.map(v => (
            <li key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, padding: '8px 12px', borderRadius: 14, background: '#162A24' }}>
              {v.hasAudio && <button onClick={() => play(v.id)} aria-label="پخش ضبط" style={{ border: 'none', background: '#E6A85C', color: '#162A24', borderRadius: '50%', width: 32, height: 32, flex: 'none' }}>▶</button>}
              <span style={{ flexGrow: 1 }}>{v.text || 'ضبط صوتی'}</span>
              <span style={{ color: '#D3D4C1', whiteSpace: 'nowrap' }}>{TRAPS[v.trap]}</span>
            </li>
          ))}
        </ul>
      )}

      <div style={{ margin: 'auto 12px 14px', marginTop: 16, padding: '16px 16px 14px', borderRadius: 24, background: '#F4F2DC', color: '#162A24' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>الگوی این هفته</h2>
          <span style={{ fontSize: 13, color: '#5E6A62' }}>{fa(week.length)} خودگویی</span>
        </div>
        {order.length ? (
          <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 9 }}>
            {order.map(([n, i]) => (
              <li key={i} style={{ display: 'grid', gridTemplateColumns: '112px minmax(0,1fr) 28px', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <span>{TRAPS[i]}</span>
                <span style={{ height: 10, borderRadius: 9999, background: '#EFE8D1', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', borderRadius: 9999, background: '#162A24', width: Math.round(n / max * 100) + '%' }} /></span>
                <span style={{ fontWeight: 800, textAlign: 'left' }}>{fa(n)}</span>
              </li>
            ))}
          </ul>
        ) : <p style={{ margin: '10px 0 0', fontSize: 13, color: '#5E6A62' }}>هنوز چیزی ثبت نشده. اولین خودگویی را همین امروز مچ بگیر.</p>}
        {order.length > 0 && <p style={{ margin: '10px 0 0', fontSize: 13, color: '#5E6A62', lineHeight: 1.5 }}>پیشنهاد: یک پرونده در دادگاه باورها برای «{TRAPS[order[0][1]]}». <a href="#/court" style={{ fontWeight: 700 }}>باز کن</a></p>}
      </div>
    </div>
  )
}

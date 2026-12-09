import { useEffect, useMemo, useRef, useState } from 'react'
import { go, useApp } from '../App'
import { api, ApiError, errorText, type Lesson } from '../api'
import { update, useData } from '../store'
import { plan } from '../progress'
import { fa, nowS } from '../fa'
import { Day } from './Day'

const ink = '#151515', muted = '#5B5B58'

export function Player({ lesson }: { lesson: Lesson }) {
  const [src, setSrc] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const ref = useRef<HTMLAudioElement>(null)
  const posKey = 'belief.pos.' + lesson.code

  async function start() {
    setErr('')
    try { setSrc((await api.audioUrl(lesson.code)).url) }
    catch (e) { setErr(e instanceof ApiError ? errorText[e.code] || 'پخش ممکن نشد.' : 'اتصال برقرار نشد.') }
  }
  useEffect(() => {
    const a = ref.current
    if (!a || !src) return
    a.currentTime = +(localStorage.getItem(posKey) || 0)
    a.play().catch(() => {})
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: lesson.title, artist: 'مهندسی سیستم باورها' })
  }, [src])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {src ? (
        <audio ref={ref} src={src} controls preload="auto" style={{ width: '100%' }}
          onTimeUpdate={e => localStorage.setItem(posKey, String(Math.floor(e.currentTarget.currentTime)))} />
      ) : (
        <div className="well"><button className="cta" onClick={start}>▶ پخش {lesson.duration_sec ? `· ${fa(Math.round(lesson.duration_sec / 60))} دقیقه` : ''}</button></div>
      )}
      {err && <p role="alert" style={{ margin: 0, color: '#9A3B2E', fontSize: 14 }}>{err}</p>}
    </div>
  )
}

export function SessionView({ code }: { code: string }) {
  const { course } = useApp()
  const data = useData()
  const slot = useMemo(() => (course ? plan(course, data).find(x => x.s.code === code) : undefined), [course, data, code])
  const answers = data.answers[code] || {}
  const [showText, setShowText] = useState<string | null>(null)

  if (!course) return null
  if (!slot) return <div className="screen" style={{ padding: 24 }}>این جلسه پیدا نشد. <a href="#/">بازگشت</a></div>
  const { s } = slot
  if (s.locked) { go('/subscription'); return null }

  const ex = s.exercise
  const questions = ex?.questions?.length ? ex.questions : ex && ex.type !== 'court' ? ['مهم‌ترین چیزی که از این جلسه برداشتی چیست؟', 'امروز چه کار کوچکی برخلاف باور قدیمی‌ات انجام می‌دهی؟'] : []
  const courtDone = ex?.type === 'court' ? data.cases.some(c => c.at >= (slot.openAt || 0)) : true
  const answered = questions.every((_, i) => (answers['q' + i] || '').trim().length > 0) && courtDone
  const setAnswer = (k: string, v: string) => update(d => ({ ...d, answers: { ...d.answers, [code]: { ...d.answers[code], [k]: v } } }))
  const finish = () => update(d => ({ ...d, progress: { ...d.progress, [code]: { doneAt: nowS() } } })).then(() => go('/'))

  return (
    <div className="screen" style={{ background: '#F1F1EF', color: ink }}>
      <div className="topbar">
        <a className="iconbtn" href="#/" aria-label="بازگشت به اتاق فرمان">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </a>
        <span style={{ fontSize: 13, color: muted }}>{slot.phase.title}</span>
        <span style={{ width: 44 }} />
      </div>
      {ex?.intention ? <Day slot={slot} session={s} /> : <div style={{ padding: '8px 22px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, lineHeight: 1.35 }}>{s.title}</h1>

        {s.lessons.map(l => (
          <section key={l.code} style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderRadius: 24, background: '#E4E3DF', boxShadow: 'inset 3px 3px 8px rgba(90,90,86,.25),inset -2px -2px 6px #fff' }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{l.title}</h2>
            {l.has_audio && <Player lesson={l} />}
            {l.body && (showText === l.code
              ? <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.9, fontSize: 15 }}>{l.body}</div>
              : <button onClick={() => setShowText(l.code)} style={{ alignSelf: 'flex-start', border: 'none', background: 'none', color: '#0E3E4A', fontWeight: 700, minHeight: 44, padding: 0 }}>خواندن متن درس</button>)}
          </section>
        ))}

        {ex && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>تمرین: {ex.title || (ex.type === 'court' ? 'دادستانِ خودت باش' : 'نوشتن')}</h2>
            {ex.type === 'court' && (
              <>
                <p style={{ margin: 0, color: muted, lineHeight: 1.7 }}>یک باور محدودکننده را در دادگاه باورها محاکمه کن. وقتی حکم صادر شد، این جلسه کامل می‌شود.</p>
                <a href="#/court" className="cta" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>{courtDone ? 'پرونده ثبت شد ✓ · پروندهٔ دیگر' : 'رفتن به دادگاه باورها'}</a>
              </>
            )}
            {questions.map((q, i) => (
              <label key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, color: muted }}>{q}
                <textarea className="field" rows={4} value={answers['q' + i] || ''} onChange={e => setAnswer('q' + i, e.target.value)} />
              </label>
            ))}
          </section>
        )}

        <div className="well">
          <button className="cta" disabled={slot.done || !answered} onClick={finish}>
            {slot.done ? 'این جلسه را گذرانده‌ای ✓' : answered ? 'پایان جلسه' : 'اول تمرین را انجام بده'}
          </button>
        </div>
        <p style={{ margin: 0, fontSize: 12, color: muted, textAlign: 'center' }}>پاسخ‌هایت فقط روی همین گوشی ذخیره می‌شود.</p>
      </div>}
    </div>
  )
}

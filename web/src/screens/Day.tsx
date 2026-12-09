// One course day: morning intention, short audio bites, the mandatory court exercise, evening review.
// Each part opens after the one before it, so the day reads as a short guided path (pattern from
// Five Minute Journal's morning/evening split and Noom-style bite-sized lessons).
import { useState } from 'react'
import { go } from '../App'
import type { Lesson, Session } from '../api'
import { update, useData } from '../store'
import type { Slot } from '../progress'
import { fa, nowS } from '../fa'
import { Player } from './Session'

const ink = '#151515', muted = '#5B5B58', teal = '#0E3E4A'
const panel: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10, padding: 16, borderRadius: 24, background: '#E4E3DF', boxShadow: 'inset 3px 3px 8px rgba(90,90,86,.25),inset -2px -2px 6px #fff' }
const link: React.CSSProperties = { alignSelf: 'flex-start', border: 'none', background: 'none', color: teal, fontWeight: 700, minHeight: 44, padding: 0, fontSize: 15 }
const PARTS = ['صبح', 'لقمه‌ها', 'دادگاه', 'شب']

function Check({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} disabled={on} className={on ? undefined : 'cta'} style={on
      ? { minHeight: 48, border: 'none', borderRadius: 9999, background: 'transparent', color: teal, fontWeight: 800, fontSize: 15 }
      : { height: 48 }}>{on ? '✓ ' : ''}{children}</button>
  )
}

function Bite({ l, card, more, minutes, n, done, onDone }: { l: Lesson; card?: string; more?: string; minutes?: number; n: number; done: boolean; onDone: () => void }) {
  const [text, setText] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  return (
    <section style={panel} aria-label={'لقمهٔ صوتی ' + fa(n)}>
      <span style={{ fontSize: 13, color: muted }}>لقمهٔ {fa(n)}{minutes ? ` · حدود ${fa(minutes)} دقیقه` : ''}</span>
      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{l.title}</h3>
      {l.has_audio ? <Player lesson={l} /> : <p style={{ margin: 0, fontSize: 13, color: muted }}>صوت این لقمه به‌زودی اضافه می‌شود. فعلاً متنش را بخوان.</p>}
      {l.body && (text
        ? <div style={{ whiteSpace: 'pre-wrap', lineHeight: 2, fontSize: 16 }}>{l.body}</div>
        : <button style={link} onClick={() => setText(true)}>خواندن متن</button>)}
      {card && (
        <div style={{ padding: '14px 16px', borderRadius: 18, background: teal, color: '#DDEEEE' }}>
          <span style={{ display: 'block', fontSize: 12, opacity: .8, marginBottom: 4 }}>کارت خلاصه</span>
          <strong style={{ fontSize: 17, lineHeight: 1.6 }}>{card}</strong>
        </div>
      )}
      {more && (moreOpen
        ? <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.9, fontSize: 14, color: '#2E2E2C', padding: 12, borderRadius: 16, background: '#F1F1EF' }}>{more}</div>
        : <button style={link} onClick={() => setMoreOpen(true)}>بیشتر بدان</button>)}
      <Check on={done} onClick={onDone}>{done ? 'این لقمه را گذراندی' : 'گوش دادم یا خواندم'}</Check>
    </section>
  )
}

export function Day({ session }: { slot: Slot; session: Session }) {
  const data = useData()
  const code = session.code
  const ex = session.exercise!
  const a = data.answers[code] || {}
  const set = (k: string, v: string) => update(d => ({ ...d, answers: { ...d.answers, [code]: { ...d.answers[code], [k]: v } } }))

  const intentDone = !!a.intent
  const bitesDone = session.lessons.every(l => a['bite:' + l.code])
  // Only a case filed after this day began counts.
  const courtCase = a.intent ? data.cases.find(c => c.at >= +a.intent) : undefined
  const evening = ex.evening || []
  const eveningDone = evening.every((_, i) => (a['e' + i] || '').trim())
  const doneFlags = [intentDone, bitesDone, !!courtCase, eveningDone]
  const finish = () => update(d => ({ ...d, progress: { ...d.progress, [code]: { doneAt: nowS() } } }))
  const doneAt = data.progress[code]?.doneAt

  return (
    <div style={{ padding: '8px 22px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, lineHeight: 1.35 }}>{session.title}</h1>
      <ol aria-label="بخش‌های امروز" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 6 }}>
        {PARTS.map((p, i) => (
          <li key={p} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <span style={{ height: 4, borderRadius: 9999, background: doneFlags[i] ? teal : 'rgba(21,21,21,.15)' }} />
            <span style={{ fontSize: 13, color: doneFlags[i] ? ink : muted, fontWeight: doneFlags[i] ? 700 : 500 }}>{doneFlags[i] ? '✓ ' : ''}{p}</span>
          </li>
        ))}
      </ol>

      {ex.intention && (
        <section style={panel} aria-label="نیت صبح">
          <span style={{ fontSize: 13, color: muted }}>نیت صبح · یک دقیقه</span>
          <p style={{ margin: 0, fontSize: 19, fontWeight: 700, lineHeight: 1.8 }}>{ex.intention}</p>
          <Check on={intentDone} onClick={() => set('intent', String(nowS()))}>{intentDone ? 'با این نیت شروع کردی' : 'با این نیت شروع می‌کنم'}</Check>
        </section>
      )}

      {intentDone && session.lessons.map((l, i) => {
        const prevDone = session.lessons.slice(0, i).every(x => a['bite:' + x.code])
        if (!prevDone) return null
        const c = ex.cards?.[l.code] || {}
        return <Bite key={l.code} l={l} n={i + 1} card={c.card} more={c.more} minutes={c.minutes ?? (l.duration_sec ? Math.round(l.duration_sec / 60) : undefined)}
          done={!!a['bite:' + l.code]} onDone={() => set('bite:' + l.code, String(nowS()))} />
      })}

      {intentDone && bitesDone && (
        <section style={{ ...panel, background: '#E7E1D9' }} aria-label="تمرین اجباری">
          <span style={{ fontSize: 13, color: muted }}>تمرین اجباری · حدود ده دقیقه</span>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{ex.title || 'دادستانِ خودت باش'}</h2>
          {ex.intro && <p style={{ margin: 0, lineHeight: 1.8 }}>{ex.intro}</p>}
          <ol style={{ margin: 0, paddingInlineStart: 22, lineHeight: 1.9, color: '#2E2E2C', listStyleType: 'persian' }}>
            <li>کیفرخواست: قانون را به شکل یک ادعا بنویس.</li>
            <li>تبارشناسی: این قانون از چه چیزی محافظتت می‌کرد؟</li>
            <li>استماع شهود: شواهد له و علیه.</li>
            <li>صدور حکم: نزدیکت می‌کند یا دور؟</li>
          </ol>
          {courtCase
            ? <p role="status" style={{ margin: 0, fontWeight: 700, color: teal }}>✓ پرونده ثبت شد: «{courtCase.charge.slice(0, 50)}»
                {courtCase.before !== undefined && courtCase.after !== undefined ? ` · باور از ${fa(courtCase.before)}٪ به ${fa(courtCase.after)}٪` : ''}</p>
            : <a href={'#/court?from=session/' + code} className="cta" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>ورود به دادگاه</a>}
        </section>
      )}

      {courtCase && !doneAt && (
        <div className="well"><button className="cta" onClick={finish}>ثبت روز و شروع شمارش روز بعد</button></div>
      )}
      {doneAt && (
        <p role="status" style={{ margin: 0, padding: 14, borderRadius: 18, background: '#DDEEEE', color: teal, lineHeight: 1.7 }}>
          امروز ثبت شد. روز بعد {new Date((doneAt + 24 * 3600) * 1000).toLocaleString('fa-IR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })} باز می‌شود. این فاصله برای جا افتادن تمرین است.
        </p>
      )}

      {courtCase && evening.length > 0 && (
        <section style={panel} aria-label="بازنگری شب">
          <span style={{ fontSize: 13, color: muted }}>بازنگری شب · قبل از خواب، سه دقیقه</span>
          {evening.map((q, i) => (
            <label key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 15, fontWeight: 700 }}>{q}
              <textarea className="field" rows={3} value={a['e' + i] || ''} onChange={e => set('e' + i, e.target.value)} />
            </label>
          ))}
          {eveningDone && <p role="status" style={{ margin: 0, color: teal, fontWeight: 700 }}>✓ بازنگری امشب ذخیره شد. شب بخیر.</p>}
        </section>
      )}

      {doneAt && <button className="cta" style={{ background: 'transparent', color: teal, boxShadow: 'none' }} onClick={() => go('/')}>بازگشت به اتاق فرمان</button>}
      <p style={{ margin: 0, fontSize: 12, color: muted, textAlign: 'center' }}>نوشته‌هایت فقط روی همین گوشی، رمزنگاری‌شده، ذخیره می‌شود.</p>
    </div>
  )
}

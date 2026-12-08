import { useState } from 'react'
import { api, ApiError, errorText, setToken } from '../api'
import { isDemo } from '../demo'

export function Login({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const fail = (e: unknown) => setErr(e instanceof ApiError ? errorText[e.code] || 'خطایی پیش آمد.' : 'اتصال برقرار نشد.')

  async function send() {
    setBusy(true); setErr('')
    try { await api.requestCode(phone); setStep('code') } catch (e) { fail(e) } finally { setBusy(false) }
  }
  async function verify() {
    setBusy(true); setErr('')
    try { const r = await api.verify(phone, code); setToken(r.token); onDone() } catch (e) { fail(e) } finally { setBusy(false) }
  }

  return (
    <div className="screen" style={{ background: '#F1F1EF', color: '#151515', padding: '40px 24px', gap: 18, justifyContent: 'center' }}>
      <div style={{ alignSelf: 'center', width: 200, height: 200, borderRadius: '50%', padding: 8, background: 'linear-gradient(145deg,#E8D29C,#C9A65E 55%,#9A6B1F)', boxShadow: '0 10px 22px rgba(20,20,20,.18)' }}>
        <img src={import.meta.env.BASE_URL + "img/compass.jpg"} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', display: 'block' }} />
      </div>
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, textAlign: 'center' }}>مهندسی سیستم باورها</h1>
      <p style={{ margin: 0, textAlign: 'center', color: '#5B5B58', lineHeight: 1.7 }}>
        ده روز اول رایگان است. نوشته‌هایت فقط روی همین گوشی می‌ماند.
      </p>
      {step === 'phone' ? (
        <form onSubmit={e => { e.preventDefault(); send() }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#5B5B58' }}>شمارهٔ موبایل
            <input className="field" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="09xx xxx xxxx" value={phone} onChange={e => setPhone(e.target.value)} />
          </label>
          <div className="well"><button className="cta" disabled={busy || phone.length < 10}>دریافت کد</button></div>
        </form>
      ) : (
        <form onSubmit={e => { e.preventDefault(); verify() }} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#5B5B58' }}>کدی که به {phone} پیامک شد
            <input className="field" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={5} value={code} onChange={e => setCode(e.target.value)} autoFocus />
          </label>
          <div className="well"><button className="cta" disabled={busy || code.length < 5}>ورود</button></div>
          <button type="button" onClick={() => { setStep('phone'); setCode('') }} style={{ border: 'none', background: 'none', color: '#5B5B58', minHeight: 44 }}>تغییر شماره</button>
        </form>
      )}
      {isDemo && <p style={{ margin: 0, textAlign: 'center', fontSize: 13, background: '#E4E3DF', borderRadius: 12, padding: 10 }}>نسخهٔ نمایشی: هر شمارهٔ موبایلی بزن، کد ورود ۱۲۳۴۵ است.</p>}
      {err && <p role="alert" style={{ margin: 0, color: '#9A3B2E', textAlign: 'center' }}>{err}</p>}
      <p style={{ margin: 0, fontSize: 12, color: '#5B5B58', textAlign: 'center', lineHeight: 1.7 }}>
        این دوره آموزشی است و جایگزین درمان نیست. اگر حالت خوب نیست، با اورژانس اجتماعی ۱۲۳ یا صدای مشاور ۱۴۸۰ تماس بگیر.
      </p>
    </div>
  )
}

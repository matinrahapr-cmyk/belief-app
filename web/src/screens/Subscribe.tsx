import { useEffect, useState } from 'react'
import { useApp } from '../App'
import { api, ApiError, errorText, type Plan } from '../api'
import { fa, faDate, toman } from '../fa'

export function Subscribe() {
  const { access, refresh } = useApp()
  const [plans, setPlans] = useState<Plan[]>([])
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const result = new URLSearchParams(location.hash.split('?')[1] || '').get('result')

  useEffect(() => { api.plans().then(r => setPlans(r.plans)).catch(() => setErr('اتصال برقرار نشد.')) }, [])
  useEffect(() => { if (result) { refresh(); setBusy('') } }, [result])

  async function buy(code: string) {
    setBusy(code); setErr('')
    try { location.href = (await api.pay(code)).pay_url }
    catch (e) { setErr(e instanceof ApiError ? errorText[e.code] || 'پرداخت شروع نشد.' : 'اتصال برقرار نشد.'); setBusy('') }
  }

  const status = !access ? '' : access.state === 'trial' ? `دورهٔ رایگان: ${fa(access.days_left)} روز مانده`
    : access.state === 'subscribed' ? `اشتراک فعال تا ${faDate(access.access_until)}`
    : 'دورهٔ رایگان تمام شده است.'

  return (
    <div className="screen" style={{ background: '#F1F1EF', color: '#151515', padding: '12px 22px 24px', gap: 16 }}>
      <div className="topbar" style={{ padding: 0 }}>
        <a className="iconbtn" href="#/" aria-label="بازگشت به اتاق فرمان">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </a>
        <span style={{ fontWeight: 700 }}>اشتراک</span><span style={{ width: 44 }} />
      </div>
      {result === 'ok' && <div role="status" className="banner" style={{ margin: 0, background: '#0E3E4A', color: '#DDEEEE' }}>پرداخت موفق بود. ممنون که ادامه می‌دهی.</div>}
      {result === 'cancel' && <div role="status" className="banner" style={{ margin: 0, background: '#E4E3DF' }}>پرداخت لغو شد. مبلغی کم نشده است.</div>}
      {result === 'error' && <div role="alert" className="banner" style={{ margin: 0, background: '#F3D9D4' }}>پرداخت تأیید نشد. اگر مبلغ کم شده، ظرف ۷۲ ساعت برمی‌گردد.</div>}
      <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>ادامهٔ مسیر</h1>
      <p style={{ margin: 0, color: '#5B5B58', lineHeight: 1.7 }}>{status} با اشتراک، همهٔ جلسه‌ها و صوت‌ها باز می‌ماند. نوشته‌هایت در هر حالت مال خودت است و روی گوشی می‌ماند.</p>
      {plans.map(p => (
        <div key={p.code} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 16, borderRadius: 24, background: '#E4E3DF', boxShadow: 'inset 3px 3px 8px rgba(90,90,86,.25),inset -2px -2px 6px #fff' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <strong style={{ fontSize: 17 }}>{p.title}</strong>
            <span style={{ fontSize: 13, color: '#5B5B58' }}>{fa(p.days)} روز · {toman(p.price_rial)}</span>
          </div>
          <button className="cta" style={{ width: 120, height: 48 }} disabled={!!busy} onClick={() => buy(p.code)}>{busy === p.code ? '…' : 'خرید'}</button>
        </div>
      ))}
      {err && <p role="alert" style={{ margin: 0, color: '#9A3B2E' }}>{err}</p>}
      <p style={{ margin: 0, fontSize: 12, color: '#5B5B58' }}>پرداخت امن از طریق زرین‌پال انجام می‌شود.</p>
    </div>
  )
}

import { useState } from 'react'
import { useApp } from '../App'
import { exportJson, useData, wipe } from '../store'
import { fa } from '../fa'
import { demoExpireTrial, isDemo } from '../demo'

export function Settings() {
  const { signOut } = useApp()
  const data = useData()
  const [confirm, setConfirm] = useState(false)
  const row: React.CSSProperties = { minHeight: 52, width: '100%', border: 'none', borderRadius: 18, background: '#E4E3DF', color: '#151515', fontSize: 15, fontWeight: 700, textAlign: 'right', padding: '0 16px', textDecoration: 'none', display: 'flex', alignItems: 'center' }
  return (
    <div className="screen" style={{ background: '#F1F1EF', color: '#151515', padding: '12px 22px 24px', gap: 12 }}>
      <div className="topbar" style={{ padding: 0 }}>
        <a className="iconbtn" href="#/" aria-label="بازگشت به اتاق فرمان">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </a>
        <span style={{ fontWeight: 700 }}>من و نوشته‌هایم</span><span style={{ width: 44 }} />
      </div>
      <p style={{ margin: 0, color: '#5B5B58', lineHeight: 1.7 }}>
        {fa(Object.keys(data.progress).length)} جلسه، {fa(data.cases.length)} پرونده و {fa(data.voices.length)} خودگویی روی همین گوشی، رمزنگاری‌شده ذخیره شده است. سرور هیچ‌کدام را نمی‌بیند، پس اگر گوشی را عوض می‌کنی، اول خروجی بگیر.
      </p>
      <a href="#/subscription" style={row}>اشتراک</a>
      <button style={row} onClick={exportJson}>خروجی گرفتن از نوشته‌ها</button>
      <button style={row} onClick={signOut}>خروج از حساب</button>
      {!confirm
        ? <button style={{ ...row, color: '#9A3B2E' }} onClick={() => setConfirm(true)}>پاک کردن همهٔ نوشته‌ها از این گوشی</button>
        : <button style={{ ...row, background: '#9A3B2E', color: '#fff' }} onClick={() => { wipe(); setConfirm(false) }}>مطمئنم، پاک کن (برگشت‌پذیر نیست)</button>}
      {isDemo && <button style={row} onClick={() => { demoExpireTrial(); location.hash = '/'; location.reload() }}>نمایشی: تمام کردن دورهٔ رایگان</button>}
      <p style={{ marginTop: 'auto', fontSize: 12, color: '#5B5B58', lineHeight: 1.7 }}>اگر حالت خوب نیست، با اورژانس اجتماعی ۱۲۳ یا صدای مشاور ۱۴۸۰ تماس بگیر.</p>
    </div>
  )
}

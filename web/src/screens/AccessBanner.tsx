import { useApp } from '../App'
import { fa } from '../fa'

export function AccessBanner({ dark = false }: { dark?: boolean }) {
  const { access, offline } = useApp()
  if (!access) return null
  const tone = dark ? { background: '#0A2430', color: '#DDEEEE' } : { background: '#E4E3DF', color: '#151515' }
  let text = ''
  if (access.state === 'trial') text = `دورهٔ رایگان: ${fa(access.days_left)} روز مانده`
  else if (access.state === 'expired') text = 'دورهٔ رایگان تمام شده. نوشته‌هایت سر جایش است.'
  else if (access.state === 'subscribed' && access.days_left <= 5) text = `اشتراک ${fa(access.days_left)} روز دیگر تمام می‌شود`
  if (!text && !offline) return null
  return (
    <div className="banner" style={tone}>
      <span>{offline ? 'آفلاین هستی؛ جلسه‌هایی که قبلاً باز شده‌اند در دسترس‌اند.' : text}</span>
      {!offline && text && <a href="#/subscription" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>اشتراک</a>}
    </div>
  )
}

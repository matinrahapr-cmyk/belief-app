import { demoCall, isDemo } from './demo'

const TOKEN = 'belief.token'

export type Access = { state: 'trial' | 'subscribed' | 'expired' | 'blocked'; access_until: number; trial_ends_at: number; days_left: number }
export type Lesson = { code: string; title: string; duration_sec: number | null; has_audio: boolean; body?: string }
export type Card = { card?: string; more?: string; minutes?: number }
export type Exercise = { type: string; title?: string; questions?: string[]; intention?: string; intro?: string; evening?: string[]; cards?: Record<string, Card> } | null
export type Session = { code: string; title: string; is_free: boolean; locked: boolean; min_hours_after_prev: number; lessons: Lesson[]; exercise: Exercise }
export type Phase = { code: string; title: string; sessions: Session[] }
export type Course = { version: number; phases: Phase[]; access: Access }
export type Plan = { code: string; title: string; days: number; price_rial: number }

export const getToken = () => localStorage.getItem(TOKEN)
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN, t) : localStorage.removeItem(TOKEN))

export class ApiError extends Error { constructor(public status: number, public code: string) { super(code) } }

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (isDemo) {
    try { return (await demoCall(path, init)) as T } catch (e) { const x = e as { status: number; code: string }; throw new ApiError(x.status, x.code) }
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const t = getToken()
  if (t) headers.Authorization = 'Bearer ' + t
  const r = await fetch('/api' + path, { ...init, headers })
  const body = await r.json().catch(() => ({}))
  if (r.status === 401) setToken(null)
  if (!r.ok) throw new ApiError(r.status, body.error || 'error')
  return body as T
}

export const api = {
  requestCode: (phone: string) => call<{ ok: true; ttl: number }>('/auth/request-code', { method: 'POST', body: JSON.stringify({ phone }) }),
  verify: (phone: string, code: string) => call<{ token: string; access: Access }>('/auth/verify', { method: 'POST', body: JSON.stringify({ phone, code }) }),
  logout: () => call('/auth/logout', { method: 'POST' }),
  me: () => call<{ phone: string; created_at: number; access: Access }>('/me'),
  course: () => call<Course>('/course'),
  plans: () => call<{ plans: Plan[] }>('/plans'),
  audioUrl: (lesson: string) => call<{ url: string }>(`/lessons/${lesson}/audio-url`),
  pay: (plan: string) => call<{ pay_url: string }>('/pay/start', { method: 'POST', body: JSON.stringify({ plan }) }),
}

export const errorText: Record<string, string> = {
  bad_phone: 'شمارهٔ موبایل درست نیست.', wait: 'یک دقیقه صبر کن و دوباره بخواه.',
  too_many: 'تلاش‌ها زیاد شد. کمی بعد دوباره امتحان کن.', sms_failed: 'پیامک فرستاده نشد. دوباره امتحان کن.',
  expired: 'کد منقضی شده. کد تازه بگیر.', wrong: 'کد درست نیست.', gateway: 'درگاه پرداخت در دسترس نیست.',
  subscription_required: 'برای این جلسه اشتراک لازم است.',
}

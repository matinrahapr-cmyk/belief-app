// Demo mode (VITE_DEMO=1): no server. Everything runs in the browser so the app can be tried on GitHub Pages.
// Login takes any mobile number with code 12345. Purchases are simulated. Nothing leaves the phone.
import type { Access, Course, Plan } from './api'

const DAY = 86400
const now = () => Math.floor(Date.now() / 1000)
const K = 'belief.demo'
type St = { joined: number; trialEnds: number; subUntil: number }
const st = (): St => JSON.parse(localStorage.getItem(K) || 'null') || { joined: 0, trialEnds: 0, subUntil: 0 }
const save = (s: St) => localStorage.setItem(K, JSON.stringify(s))

function access(): Access {
  const s = st(), t = now(), until = Math.max(s.trialEnds, s.subUntil)
  const state = s.subUntil > t ? 'subscribed' : s.trialEnds > t ? 'trial' : 'expired'
  return { state, access_until: until, trial_ends_at: s.trialEnds, days_left: until > t ? Math.ceil((until - t) / DAY) : 0 }
}

const plans: Plan[] = [
  { code: 'm1', title: 'یک‌ماهه', days: 30, price_rial: 2_000_000 },
  { code: 'm3', title: 'سه‌ماهه', days: 90, price_rial: 5_000_000 },
  { code: 'y1', title: 'سالانه', days: 365, price_rial: 15_000_000 },
]

function course(): Course {
  const open = access().state !== 'expired'
  const S = (code: string, title: string, opts: Partial<Course['phases'][0]['sessions'][0]> = {}) => ({
    code, title, is_free: false, locked: !open && !opts.is_free, min_hours_after_prev: 0,
    lessons: [{ code: code + '-l1', title, duration_sec: 600, has_audio: false,
      body: !open && !opts.is_free ? undefined : 'این متن نمونه است. در نسخهٔ واقعی، متن و صوت این درس از پنل مدیریت می‌آید.' }],
    exercise: null, ...opts,
  })
  return {
    version: 1, access: access(), phases: [
      { code: 'p1', title: 'دادگاه بیداری', sessions: [
        S('d1', 'روز اول: نعمت انسان بودن', { is_free: true, locked: false }),
        S('p1-s01', 'دادگاه باورها', { exercise: { type: 'court', title: 'دادستانِ خودت باش' } }),
        S('p1-s02', 'معماری باور', { exercise: { type: 'journal', questions: ['کدام باور تو مثل یک قانون رفتار می‌کند؟', 'این قانون کجا به تو کمک کرده و کجا جلویت را گرفته؟'] } }),
        S('p1-s03', 'کالبدشناسی یک اعتیاد بیولوژیک'),
      ] },
      { code: 'p2', title: 'آزمایشگاه بازسازی', sessions: [S('p2-s01', 'معماری هویت'), S('p2-s02', 'قطب‌نمای هویت')] },
      { code: 'p3', title: 'حرکت به جلو', sessions: [S('p3-s01', 'نیازهای اساسی'), S('p3-s02', 'نقش‌های ما')] },
    ],
  }
}

export async function demoCall(path: string, init: RequestInit = {}): Promise<unknown> {
  await new Promise(r => setTimeout(r, 250))
  const body = init.body ? JSON.parse(String(init.body)) : {}
  const err = (status: number, code: string) => Object.assign(new Error(code), { status, code })
  switch (path) {
    case '/auth/request-code':
      if (!/^(\+98|0)?9\d{9}$/.test(String(body.phone).replace(/\D/g, '').replace(/^98/, '0'))) throw err(400, 'bad_phone')
      return { ok: true, ttl: 120 }
    case '/auth/verify': {
      if (String(body.code) !== '12345') throw err(400, 'wrong')
      const s = st()
      if (!s.joined) save({ joined: now(), trialEnds: now() + 10 * DAY, subUntil: 0 })
      return { token: 'demo', access: access() }
    }
    case '/auth/logout': return { ok: true }
    case '/me': return { phone: 'نسخهٔ نمایشی', created_at: st().joined, access: access() }
    case '/course': return course()
    case '/plans': return { plans }
    case '/pay/start': {
      const p = plans.find(x => x.code === body.plan)!
      const s = st()
      s.subUntil = Math.max(now(), s.trialEnds, s.subUntil) + p.days * DAY
      save(s)
      return { pay_url: location.pathname + '#/subscription?result=ok' }
    }
  }
  if (path.endsWith('/audio-url')) throw err(404, 'not_found')
  throw err(404, 'not_found')
}

/** Demo-only helper on the settings screen: jump to the end of the free trial. */
export function demoExpireTrial() {
  const s = st(); s.trialEnds = now() - 1; s.subUntil = 0; save(s)
}
export const isDemo = import.meta.env.VITE_DEMO === '1'

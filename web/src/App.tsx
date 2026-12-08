import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken, type Access, type Course } from './api'
import { cacheCourse, cachedCourse, load } from './store'
import { Login } from './screens/Login'
import { Home } from './screens/Home'
import { Mountain } from './screens/Mountain'
import { Court } from './screens/Court'
import { Voice } from './screens/Voice'
import { SessionView } from './screens/Session'
import { Subscribe } from './screens/Subscribe'
import { Settings } from './screens/Settings'

type Ctx = { course: Course | null; access: Access | null; joinedAt: number; offline: boolean; refresh: () => Promise<void>; signOut: () => void }
const AppCtx = createContext<Ctx>(null as unknown as Ctx)
export const useApp = () => useContext(AppCtx)

export function useRoute() {
  const [hash, setHash] = useState(location.hash.slice(1) || '/')
  useEffect(() => {
    const f = () => { setHash(location.hash.slice(1) || '/'); window.scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return hash
}
export const go = (path: string) => { location.hash = path }

export function App() {
  const route = useRoute()
  const [authed, setAuthed] = useState(!!getToken())
  const [ready, setReady] = useState(false)
  const [course, setCourse] = useState<Course | null>(null)
  const [access, setAccess] = useState<Access | null>(null)
  const [joinedAt, setJoinedAt] = useState(0)
  const [offline, setOffline] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const [c, me] = await Promise.all([api.course(), api.me()])
      setCourse(c); setAccess(me.access); setJoinedAt(me.created_at); setOffline(false)
      localStorage.setItem('belief.joined', String(me.created_at))
      cacheCourse(c)
    } catch (e) {
      if (!getToken()) { setAuthed(false); return }
      const c = await cachedCourse()
      if (c) { setCourse(c); setAccess(c.access); setJoinedAt(+(localStorage.getItem('belief.joined') || 0)) }
      setOffline(true)
    }
  }, [])

  useEffect(() => { load().then(() => setReady(true)) }, [])
  useEffect(() => { if (authed) refresh() }, [authed, refresh])

  const signOut = () => { api.logout().catch(() => {}); setToken(null); setAuthed(false); go('/') }

  if (!ready) return null
  if (!authed) return <Login onDone={() => setAuthed(true)} />

  const [, page, arg] = route.split('?')[0].split('/')
  let view
  if (page === 'mountain') view = <Mountain />
  else if (page === 'court') view = <Court />
  else if (page === 'voice') view = <Voice />
  else if (page === 'session') view = <SessionView code={arg} />
  else if (page === 'subscription') view = <Subscribe />
  else if (page === 'settings') view = <Settings />
  else view = <Home />
  return <AppCtx.Provider value={{ course, access, joinedAt, offline, refresh, signOut }}>{view}</AppCtx.Provider>
}

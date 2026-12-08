import type { Course, Phase, Session } from './api'
import type { Data } from './store'
import { nowS } from './fa'

export type Slot = { s: Session; phase: Phase; phaseIndex: number; index: number; done: boolean; openAt: number; reason: 'open' | 'done' | 'wait' | 'prev' | 'paywall' }

/** Every session in order, with whether it can be opened now and why not. */
export function plan(course: Course, data: Data): Slot[] {
  const out: Slot[] = []
  let prevDoneAt: number | null = 0
  course.phases.forEach((phase, pi) => phase.sessions.forEach(s => {
    const done = !!data.progress[s.code]
    let openAt = 0
    let reason: Slot['reason'] = 'open'
    if (done) reason = 'done'
    else if (prevDoneAt === null) reason = 'prev'
    else {
      openAt = prevDoneAt ? prevDoneAt + s.min_hours_after_prev * 3600 : 0
      if (s.locked) reason = 'paywall'
      else if (openAt > nowS()) reason = 'wait'
    }
    out.push({ s, phase, phaseIndex: pi, index: out.length, done, openAt, reason })
    prevDoneAt = done ? data.progress[s.code].doneAt : null
  }))
  return out
}

export const current = (slots: Slot[]) => slots.find(x => !x.done) ?? null

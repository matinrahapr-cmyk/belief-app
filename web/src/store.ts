// The user's own writing lives only on this device, encrypted with AES-GCM.
// The key is a non-extractable CryptoKey kept in IndexedDB: page scripts can use it but never read it out.
import { createStore, get, set, del } from 'idb-keyval'
import { useSyncExternalStore } from 'react'
import type { Course } from './api'

const db = createStore('belief', 'kv')

// verdict: 0 = moves me toward my values, 1 = away. before/after: how strongly I believe it, 0-100.
export type Case = { id: string; at: number; charge: string; origin: string; pro: string; con: string; verdict: number; op: number; name?: string; before?: number; after?: number }
export type Voice = { id: string; at: number; text: string; trap: number; hasAudio: boolean }
export type Data = {
  progress: Record<string, { doneAt: number }>
  answers: Record<string, Record<string, string>>
  cases: Case[]
  voices: Voice[]
}
const empty: Data = { progress: {}, answers: {}, cases: [], voices: [] }

async function key(): Promise<CryptoKey> {
  let k = await get<CryptoKey>('key', db)
  if (!k) {
    k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    await set('key', k, db)
  }
  return k
}

async function seal(bytes: ArrayBuffer | Uint8Array) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), bytes as BufferSource)
  return { iv, ct }
}
async function open(box: { iv: Uint8Array; ct: ArrayBuffer }) {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv as BufferSource }, await key(), box.ct)
}

let data: Data = empty
let loaded = false
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

export async function load() {
  const box = await get('data', db)
  if (box) {
    try { data = { ...empty, ...JSON.parse(new TextDecoder().decode(await open(box))) } } catch { data = empty }
  }
  loaded = true
  emit()
}

export async function update(fn: (d: Data) => Data) {
  data = fn(data)
  emit()
  await set('data', await seal(new TextEncoder().encode(JSON.stringify(data))), db)
}

export function useData(): Data {
  return useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb) }, () => data)
}
export const isLoaded = () => loaded

export async function saveAudio(id: string, blob: Blob) {
  await set('voice:' + id, { ...(await seal(await blob.arrayBuffer())), type: blob.type }, db)
}
export async function loadAudio(id: string): Promise<Blob | null> {
  const box = await get('voice:' + id, db)
  return box ? new Blob([await open(box)], { type: box.type }) : null
}

// The last course we fetched, so the app opens offline. It holds no personal data.
export const cacheCourse = (c: Course) => set('course', c, db)
export const cachedCourse = () => get<Course>('course', db)

export function exportJson() {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'my-belief-journal.json'
  a.click()
}

export async function wipe() {
  for (const k of ['data', 'course', 'key']) await del(k, db)
  data = empty
  emit()
}

export const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36)

import { useSyncExternalStore } from 'react'
import { localDate } from './time.ts'

const listeners = new Set<() => void>()
let now = Date.now()
let interval: ReturnType<typeof setInterval> | undefined

function refresh() {
  now = Date.now()
  listeners.forEach(callback => callback())
}

function subscribe(callback: () => void) {
  listeners.add(callback)
  if (listeners.size === 1) {
    refresh()
    interval = setInterval(refresh, 250)
    document.addEventListener('visibilitychange', refresh)
  }
  return () => {
    listeners.delete(callback)
    if (!listeners.size) {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }
}

const second = () => Math.floor(now / 1000) * 1000
const day = () => localDate(now)
export const useNow = () => useSyncExternalStore(subscribe, second)
export const useToday = () => useSyncExternalStore(subscribe, day)
const minute = () => Math.floor(now / 60_000) * 60_000
export const useMinute = () => useSyncExternalStore(subscribe, minute)

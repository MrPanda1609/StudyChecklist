export const ZONE = 'Asia/Ho_Chi_Minh'
export const DAY = 86_400_000
const MINUTE = 60_000
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
const clockFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
const longFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const at = (date: string, time = '00:00') => Date.parse(`${date}T${time}:00+07:00`)
export const localDate = (ms: number) => dateFormat.format(ms)
export const offsetDay = (date: string, days: number) => localDate(at(date) + days * DAY)
export const clock = (ms: number) => clockFormat.format(ms)
export const hhmm = (ms: number) => clock(ms).slice(0, 5)
export const longDate = (date: string) => longFormat.format(at(date))
export const shortDate = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`
export const validTime = (time: unknown): time is string => typeof time === 'string' && /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(time)

export function duration(ms: number, seconds = false) {
  const total = Math.max(0, seconds ? Math.ceil(ms / 1000) : Math.ceil(ms / MINUTE))
  if (seconds) {
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor(total / 60) % 60
    return [hours, minutes, total % 60].map(value => String(value).padStart(2, '0')).join(':')
  }
  const days = Math.floor(total / 1440)
  const hours = Math.floor(total / 60) % 24
  const minutes = total % 60
  return [days ? `${days} ngày` : '', hours ? `${hours} giờ` : '', minutes || (!days && !hours) ? `${minutes} phút` : ''].filter(Boolean).join(' ')
}

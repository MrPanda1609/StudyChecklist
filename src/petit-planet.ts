import { DAY, hhmm, localDate, shortDate } from './time.ts'

export const planetServers = {
  asia: { label: 'Asia', utcOffset: 8 },
  america: { label: 'America', utcOffset: -5 },
  europe: { label: 'Europe', utcOffset: 1 },
  'tw-hk-mo': { label: 'TW, HK, MO', utcOffset: 8 },
  luca: { label: 'Trái Tim Luca', utcOffset: 8 },
} as const
export type PlanetServer = keyof typeof planetServers

export const planetRoutine = [
  { id: 'login', label: 'Kiểm tra quà đăng nhập', hint: 'Nhận quà nếu có trong mục Sự kiện.' },
  { id: 'garden', label: 'Tưới cây và xem luống trồng', hint: 'Thu hoạch cây đã chín, gieo lại nếu cần.' },
  { id: 'neighbors', label: 'Trò chuyện với Hàng Xóm', hint: 'Tặng quà nếu muốn tăng mức gắn bó.' },
  { id: 'footprints', label: 'Xem Sổ Dấu Chân', hint: 'Kiểm tra tiến độ và nhận phần thưởng đã mở.' },
] as const

export const planetOutings = [
  { id: 'stardash', label: 'Giao đơn StarDash', hint: 'Chọn đơn có sẵn và kiểm tra nguyên liệu trước khi nhận.' },
  { id: 'bazaar', label: 'Ghé Chợ Phiên Ngân Hà', hint: 'Thử mục Giao Lưu Hằng Ngày nếu đã mở Chợ Phiên.' },
  { id: 'anchors', label: 'Kiểm tra Neo Sao ở Loomix', hint: 'Bổ sung Neo Sao nếu chuẩn bị đi Biển Sao.' },
  { id: 'starsea', label: 'Đi Biển Sao', hint: 'Nếu đã mở chuyến đi và có Neo Sao, ghé Đảo Sao để tìm nguyên liệu hoặc Hàng Xóm.' },
  { id: 'collect', label: 'Đi câu, bắt côn trùng hoặc nhặt đồ bờ biển', hint: 'Chọn một hoạt động theo thời gian bạn có.' },
] as const

export type PlanetTask = typeof planetRoutine[number] | typeof planetOutings[number]
export type PlanetTaskId = PlanetTask['id']
export type PlanetDaily = {
  server: PlanetServer
  entries: Partial<Record<PlanetServer, { day: string; done: PlanetTaskId[] }>>
}

const ids = new Set<string>([...planetRoutine, ...planetOutings].map(task => task.id))
export const isPlanetTask = (value: unknown): value is PlanetTaskId => typeof value === 'string' && ids.has(value)
export const isPlanetServer = (value: unknown): value is PlanetServer => typeof value === 'string' && Object.hasOwn(planetServers, value)
export const defaultPlanetDaily: PlanetDaily = { server: 'asia', entries: {} }
const HOUR = 3_600_000
const resetHour = 6

export const planetDay = (server: PlanetServer, now: number) =>
  new Date(now + (planetServers[server].utcOffset - resetHour) * HOUR).toISOString().slice(0, 10)

export function planetResetLabel(server: PlanetServer, now: number) {
  const next = Date.parse(`${planetDay(server, now)}T00:00:00Z`) + DAY + (resetHour - planetServers[server].utcOffset) * HOUR
  return `${hhmm(next)} · ${shortDate(localDate(next))}`
}

export function planetDone(state: PlanetDaily, now: number) {
  const entry = state.entries[state.server]
  return entry?.day === planetDay(state.server, now) ? entry.done : []
}

export function setPlanetTask(state: PlanetDaily, task: PlanetTaskId, checked: boolean, now: number): PlanetDaily {
  const done = new Set(planetDone(state, now))
  if (checked) done.add(task)
  else done.delete(task)
  return { ...state, entries: { ...state.entries, [state.server]: { day: planetDay(state.server, now), done: [...done] } } }
}

import { days, seed, seedById, subjects, type Edit, type Mark, type Task, type UserState } from './schedule.ts'
import { validTime } from './time.ts'
import { isPlanetServer, isPlanetTask, type PlanetDaily } from './petit-planet.ts'

export const storageKey = 'study-command-center:v1'
export const blankState = (): UserState => ({
  schemaVersion: 1, marks: {}, edits: {}, notes: {}, customTasks: [], theme: 'light', selectedDate: null,
})
const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
const dateOk = (value: unknown): value is string => typeof value === 'string' && days.includes(value)
const titleOk = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= 180
const invalid = (reason: string): never => { throw new Error(reason) }

function validatePlanetDaily(value: unknown): PlanetDaily {
  if (!isObject(value) || !isPlanetServer(value.server) || !isObject(value.entries)) {
    return invalid('Dữ liệu máy chủ Petit Planet không hợp lệ.')
  }
  const entries: PlanetDaily['entries'] = {}
  for (const [server, entry] of Object.entries(value.entries)) {
    if (!isPlanetServer(server) || !isObject(entry) || typeof entry.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.day)
      || !Array.isArray(entry.done) || !entry.done.every(isPlanetTask) || new Set(entry.done).size !== entry.done.length) {
      return invalid('Tệp chứa tiến độ Petit Planet không hợp lệ.')
    }
    const timestamp = new Date(`${entry.day}T00:00:00Z`)
    if (!Number.isFinite(timestamp.getTime()) || timestamp.toISOString().slice(0, 10) !== entry.day) {
      return invalid('Ngày của checklist Petit Planet không hợp lệ.')
    }
    entries[server] = { day: entry.day, done: entry.done }
  }
  return { server: value.server, entries }
}

export function validateState(data: unknown): UserState {
  if (!isObject(data) || data.schemaVersion !== 1) return invalid('Tệp cần có phiên bản dữ liệu 1.')
  const { customTasks, marks, edits, notes, theme, selectedDate } = data
  if (!Array.isArray(customTasks) || !isObject(marks) || !isObject(edits) || !isObject(notes)) {
    return invalid('Tệp thiếu danh sách công việc, trạng thái, chỉnh sửa hoặc ghi chú.')
  }
  if ((theme !== 'light' && theme !== 'dark') || (selectedDate !== null && !dateOk(selectedDate))) {
    return invalid('Giao diện hoặc ngày đã chọn trong tệp không hợp lệ.')
  }
  const customIds = new Set<string>()
  const checkedTasks: Task[] = customTasks.map(task => {
    if (!isObject(task) || typeof task.id !== 'string' || !/^custom-[a-z0-9-]{1,80}$/.test(task.id)
        || customIds.has(task.id) || !dateOk(task.date) || !titleOk(task.title)
        || typeof task.subject !== 'string' || (task.subject && !subjects.includes(task.subject))) {
      return invalid('Một công việc cá nhân thiếu thông tin, sai ngày hoặc trùng mã.')
    }
    customIds.add(task.id)
    return { id: task.id, date: task.date, title: task.title, subject: task.subject }
  })
  const known = (id: string) => seedById.has(id) || customIds.has(id) || bhaStepIds.has(id)
  const checkedMarks: [string, Mark][] = Object.entries(marks).map(([id, value]) => {
    if (!known(id) || (value !== 'completed' && value !== 'skipped')) return invalid('Tệp chứa trạng thái công việc không hợp lệ.')
    return [id, value]
  })
  const checkedNotes: [string, string][] = Object.entries(notes).map(([id, value]) => {
    if (!known(id) || typeof value !== 'string' || value.length > 3000) return invalid('Tệp chứa ghi chú không hợp lệ.')
    return [id, value]
  })
  const checkedEdits: [string, Edit][] = Object.entries(edits).map(([id, value]) => {
    const item = seedById.get(id)
    if (!item || item.locked || !isObject(value) || !titleOk(value.title)) return invalid('Tệp chứa chỉnh sửa lịch không hợp lệ.')
    if (!item.start) {
      if (value.start !== undefined || value.end !== undefined) return invalid('Mốc không có giờ trong lịch gốc không thể kèm khung giờ.')
      return [id, { title: value.title }]
    }
    const { start, end } = value
    if (!validTime(start) || !validTime(end) || (item.crossesMidnight ? end >= start : end <= start)) {
      return invalid('Giờ bắt đầu và kết thúc trong tệp không hợp lệ.')
    }
    return [id, { title: value.title, start, end }]
  })
  return {
    schemaVersion: 1, theme, selectedDate, customTasks: checkedTasks,
    ...(data.planetDaily === undefined ? {} : { planetDaily: validatePlanetDaily(data.planetDaily) }),
    marks: Object.fromEntries(checkedMarks), edits: Object.fromEntries(checkedEdits), notes: Object.fromEntries(checkedNotes),
  }
}

export const bhaStepId = (date: string, index: number) => `bha:${date}:${index}`
const bhaStepIds = new Set(seed.bha.dates.flatMap(date => seed.bha.steps.map((_, index) => bhaStepId(date, index))))

export function parseBackup(text: string) {
  let parsed: unknown
  try { parsed = JSON.parse(text) } catch { return invalid('Tệp không phải JSON hợp lệ.') }
  return validateState(parsed)
}

export function loadState(storage: Pick<Storage, 'getItem'>) {
  const saved = storage.getItem(storageKey)
  return saved === null ? blankState() : parseBackup(saved)
}

export function saveState(storage: Pick<Storage, 'setItem'>, state: UserState) {
  storage.setItem(storageKey, JSON.stringify(state))
}

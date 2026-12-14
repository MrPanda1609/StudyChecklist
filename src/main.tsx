import { useEffect, useMemo, useRef, useState } from 'react'
import { Activity, CalendarDays, Database, GraduationCap, LayoutGrid, ListChecks, Orbit, Settings2, X } from 'lucide-react'
import { createRoot } from 'react-dom/client'
import { Dashboard, DateControls, LiveClock, Timeline } from './dashboard'
import { useToday } from './live'
import { applyUserState, clampDate, days, eventsFor, seed, type Mark, type UserState } from './schedule'
import { backupName, ChecklistScreen, ExamsScreen, HabitsScreen, ItemDialog, SettingsScreen, type DetailValues } from './screens'
import { blankState, loadState, parseBackup, saveState, storageKey } from './storage'
import { localDate, longDate, offsetDay } from './time'
import { PlanetChecklist } from './planet-checklist'
import { defaultPlanetDaily, setPlanetTask } from './petit-planet'
import '@fontsource-variable/nunito'
import './style.css'

const navigation = [
  { id: 'tong-quan', title: 'Tổng quan', short: 'Tổng quan', icon: LayoutGrid },
  { id: 'lich-trinh', title: 'Lịch trình', short: 'Lịch trình', icon: CalendarDays },
  { id: 'checklist', title: 'Checklist', short: 'Checklist', icon: ListChecks },
  { id: 'ky-thi', title: 'Kỳ thi', short: 'Kỳ thi', icon: GraduationCap },
  { id: 'thoi-quen', title: 'Thói quen', short: 'Thói quen', icon: Activity },
  { id: 'petit-planet', title: 'Petit Planet', short: 'Petit Planet', icon: Orbit },
  { id: 'cai-dat', title: 'Cài đặt & dữ liệu', short: 'Cài đặt', icon: Settings2 },
] as const
type Page = typeof navigation[number]['id']
type Update = (state: UserState) => UserState
type Toast = { text: string; undo?: () => void; error?: boolean }

const route = () => navigation.find(item => `#${item.id}` === location.hash)?.id ?? 'tong-quan'

function initialState() {
  try {
    return { state: loadState(localStorage), storageProblem: false }
  } catch {
    return { state: blankState(), storageProblem: true }
  }
}

function changeMark(state: UserState, id: string, value?: Mark): UserState {
  const marks = { ...state.marks }
  if (value) marks[id] = value
  else delete marks[id]
  return { ...state, marks }
}

function App() {
  const [initial] = useState(initialState)
  const [state, setState] = useState(initial.state)
  const latest = useRef(state)
  const [storageProblem, setStorageProblem] = useState(initial.storageProblem)
  const [page, setPage] = useState<Page>(route)
  const [dialog, setDialog] = useState<{ id?: string } | null>(null)
  const [toast, setToast] = useState<Toast | null>(null)
  const today = useToday()
  const date = state.selectedDate ?? clampDate(today)
  const items = useMemo(() => applyUserState(state), [state])
  const events = useMemo(() => eventsFor(items), [items])
  const tasks = items.filter(item => item.date === date && item.checklist)
    .sort((a, b) => Number(a.period === 'milestone') - Number(b.period === 'milestone'))
  const detail = dialog?.id ? items.find(item => item.id === dialog.id) : undefined

  useEffect(() => {
    function handleRoute() { setPage(route()); setDialog(null); window.scrollTo(0, 0) }
    function handleStorage(event: StorageEvent) {
      if (event.key !== storageKey && event.key !== null) return
      try {
        const next = event.newValue === null ? blankState() : parseBackup(event.newValue)
        latest.current = next
        setState(next)
        setStorageProblem(false)
        setDialog(null)
        setToast(null)
      } catch { setStorageProblem(true) }
    }
    window.addEventListener('hashchange', handleRoute)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener('hashchange', handleRoute)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  useEffect(() => { document.documentElement.dataset.theme = state.theme }, [state.theme])

  useEffect(() => {
    if (!toast || toast.error) return
    const timer = window.setTimeout(() => setToast(null), 7000)
    return () => window.clearTimeout(timer)
  }, [toast])

  function commit(update: Update, replace = false) {
    if (storageProblem && !replace) {
      setToast({ text: 'Cần nhập bản sao lưu hoặc xác nhận khôi phục lịch gốc trước khi lưu thay đổi.', error: true })
      return false
    }
    const next = update(latest.current)
    try { saveState(localStorage, next) } catch {
      setToast({ text: 'Không lưu được. Kiểm tra quyền lưu trữ hoặc dung lượng của trình duyệt.', error: true })
      return false
    }
    latest.current = next
    setState(next)
    setStorageProblem(false)
    return true
  }

  function selectDate(value: string | null) { commit(current => ({ ...current, selectedDate: value })) }
  function go(target: Page) { if (route() !== target) location.hash = target }
  function open(id: string) { setDialog({ id }) }

  function mark(id: string, next?: Mark) {
    const previous = latest.current.marks[id]
    if (previous === next || !commit(current => changeMark(current, id, next))) return
    setToast({
      text: next === 'completed' ? 'Đã đánh dấu hoàn thành.' : next === 'skipped' ? 'Đã bỏ qua.' : 'Đã bỏ đánh dấu.',
      undo: () => {
        if (commit(current => current.marks[id] === next ? changeMark(current, id, previous) : current)) {
          setToast({ text: 'Đã hoàn tác.' })
        }
      },
    })
  }

  function toggle(id: string) { mark(id, latest.current.marks[id] === 'completed' ? undefined : 'completed') }

  function move(id: string, direction: number) {
    commit(current => {
      const index = current.customTasks.findIndex(task => task.id === id)
      if (index === -1) return current
      const sameDay = current.customTasks.map((task, i) => task.date === date ? i : -1).filter(i => i >= 0)
      const position = sameDay[sameDay.indexOf(index) + direction]
      if (position === undefined) return current
      const customTasks = [...current.customTasks]
      const task = customTasks[index]
      customTasks[index] = customTasks[position]
      customTasks[position] = task
      return { ...current, customTasks }
    })
  }

  function saveDetail({ edit, task, note }: DetailValues) {
    const id = detail?.id ?? `custom-${crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16)).join('-')}`
    const saved = commit(current => {
      const notes = { ...current.notes }
      if (note) notes[id] = note
      else delete notes[id]
      const customTasks = task ? (detail
        ? current.customTasks.map(item => item.id === id ? { ...task, id } : item)
        : [...current.customTasks, { ...task, id }]) : current.customTasks
      return {
        ...current, notes, customTasks,
        selectedDate: task && task.date !== date ? task.date : current.selectedDate,
        edits: edit ? { ...current.edits, [id]: edit } : current.edits,
      }
    })
    if (saved) {
      setDialog(null)
      setToast({ text: detail ? 'Đã lưu thay đổi.' : 'Đã thêm việc vào checklist.' })
    }
  }

  function deleteTask() {
    if (!detail?.custom) return
    const id = detail.id
    if (commit(current => {
      const next = changeMark(current, id)
      const notes = { ...next.notes }
      delete notes[id]
      return { ...next, notes, customTasks: next.customTasks.filter(task => task.id !== id) }
    })) {
      setDialog(null)
      setToast({ text: 'Đã xóa việc cá nhân.' })
    }
  }

  function exportBackup() {
    const now = Date.now()
    const url = URL.createObjectURL(new Blob([JSON.stringify(latest.current, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = backupName(now, localDate(now))
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }

  const heading = navigation.find(item => item.id === page)?.title
  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={event => {
      event.preventDefault()
      document.getElementById('main-content')?.focus()
    }}>Đến nội dung chính</a>
    <aside className="sidebar">
      <a className="brand" href="#tong-quan" aria-label={seed.meta.title}>
        <span className="brand-mark"><GraduationCap size={23} aria-hidden="true" /></span><span>Study Command<br />Center</span>
      </a>
      <nav aria-label="Điều hướng chính">{navigation.map(({ id, title, short, icon: Icon }) =>
        <a key={id} href={`#${id}`} className={id === 'petit-planet' ? 'nav-planet' : undefined} aria-current={page === id ? 'page' : undefined} aria-label={title}>
          <Icon size={19} aria-hidden="true" /><span className="nav-full">{title}</span><span className="nav-short">{short}</span>
        </a>)}</nav>
      <div className="local-caption"><Database size={17} aria-hidden="true" /><span>Dữ liệu trên thiết bị này</span></div>
    </aside>
    <main id="main-content" className="main" tabIndex={-1}>
      {page !== 'petit-planet' && <header className="page-header">
        <div className="page-ident"><div className="mobile-brand"><GraduationCap size={17} aria-hidden="true" /> {seed.meta.title}</div><h1>{heading}</h1><p>{longDate(date)}</p></div>
        <div className="header-end"><LiveClock /><a className="icon-button settings-button" href="#cai-dat" aria-label="Mở cài đặt và dữ liệu"><Settings2 size={20} /></a></div>
      </header>}
      {storageProblem && <p className="notice error" role="alert">Không đọc được dữ liệu đã lưu. Mở Cài đặt &amp; dữ liệu để nhập bản sao lưu hoặc khôi phục lịch gốc.</p>}
      {page !== 'ky-thi' && page !== 'cai-dat' && page !== 'petit-planet' && <div className="date-bar">
        <DateControls date={date} today={today} prev={() => selectDate(offsetDay(date, -1))} next={() => selectDate(offsetDay(date, 1))}
          onToday={() => selectDate(null)} onDate={selectDate} dates={days} />
        {date !== today && page === 'tong-quan' && <p>Đang xem lịch ngày đã chọn. Mục Bây giờ theo giờ thực.</p>}
      </div>}
      {page === 'tong-quan' && <Dashboard date={date} events={events} state={state} tasks={tasks} onOpen={open} onToggle={toggle} openChecklist={() => go('checklist')} openExams={() => go('ky-thi')} />}
      {page === 'petit-planet' && <PlanetChecklist state={state.planetDaily ?? defaultPlanetDaily}
        onServer={server => commit(current => ({ ...current, planetDaily: { ...(current.planetDaily ?? defaultPlanetDaily), server } }))}
        onCheck={(task, checked) => commit(current => ({ ...current, planetDaily: setPlanetTask(current.planetDaily ?? defaultPlanetDaily, task, checked, Date.now()) }))} />}
      {page === 'lich-trinh' && <Timeline date={date} events={events} state={state} onOpen={open} />}
      {page === 'checklist' && <ChecklistScreen items={tasks} state={state} onOpen={open} onToggle={toggle} onAdd={() => setDialog({})} onMove={move} />}
      {page === 'ky-thi' && <ExamsScreen onOpen={open} onDate={value => { selectDate(value); go('lich-trinh') }} />}
      {page === 'thoi-quen' && <HabitsScreen date={date} marks={state.marks} onDate={selectDate} onToggle={toggle} />}
      {page === 'cai-dat' && <SettingsScreen state={state} onTheme={theme => commit(current => ({ ...current, theme }))}
        onExport={exportBackup} onImport={backup => {
          if (!commit(() => backup, true)) return false
          setToast({ text: 'Đã nhập bản sao lưu.' })
          return true
        }} onRestore={() => {
          if (commit(current => ({ ...blankState(), theme: current.theme, selectedDate: current.selectedDate, planetDaily: current.planetDaily }), true)) setToast({ text: 'Đã khôi phục lịch gốc.' })
        }} />}
    </main>
    {dialog && (!dialog.id || detail) && <ItemDialog key={dialog.id ?? 'new'} item={detail} date={date} state={state} onClose={() => setDialog(null)}
      onMark={value => { if (detail) mark(detail.id, value) }} onSave={saveDetail} onDelete={deleteTask} />}
    {toast && <div className={`toast ${toast.error ? 'toast-error' : ''}`}>
      <span role={toast.error ? 'alert' : 'status'}>{toast.text}</span>
      {toast.undo && <button className="text-action" onClick={toast.undo}>Hoàn tác</button>}
      <button className="icon-button" onClick={() => setToast(null)} aria-label="Đóng thông báo"><X size={17} /></button>
    </div>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)

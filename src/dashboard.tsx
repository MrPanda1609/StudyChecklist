import { Fragment, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, CalendarDays, Check, ChevronDown, ChevronRight, Clock3, LocateFixed, TriangleAlert } from 'lucide-react'
import { completion, dayEvents, deadlines, exams, liveEvents, overlaps, statusFor, statusLabels, type Event, type ScheduleItem, type UserState } from './schedule'
import { useMinute, useNow, useToday } from './live'
import { at, clock, duration, hhmm, localDate, shortDate } from './time'
import { CategoryText, CheckRow, ChecklistProgress, Progress, timeRange } from './ui'

export function LiveClock() {
  const now = useNow()
  return <div className="clock-display" aria-label="Giờ Việt Nam">
    <Clock3 size={18} aria-hidden="true" />
    <div><time className="numeric" dateTime={new Date(now).toISOString()}>{clock(now)}</time><span>Giờ Việt Nam · UTC+7</span></div>
  </div>
}

function ActiveTimer({ event }: { event: Event }) {
  const now = useNow()
  const elapsed = Math.max(0, Math.min(now - event.from, event.to - event.from))
  const percent = elapsed / (event.to - event.from) * 100
  return <div className="active-timer">
    <div className="timer-labels numeric">
      <span>Đã qua <b>{duration(elapsed, true)}</b></span>
      <span>Còn lại{event.estimate ? ' dự kiến' : ''} <b>{duration(event.to - now, true)}</b></span>
    </div>
    <Progress percent={percent} label="Tiến độ khung giờ" />
  </div>
}

function TickDown({ target }: { target: number }) {
  const now = useNow()
  return <span className="numeric">{duration(target - now, true)}</span>
}

export function EventCountdown({ date, time }: { date: string; time: string }) {
  const now = useMinute()
  const target = at(date, time)
  if (now === target) return 'Đến giờ'
  return now > target ? 'Đã qua mốc giờ' : duration(target - now)
}

function LiveActivities({ events, state, onOpen, onToggle }: {
  events: Event[]; state: UserState; onOpen: (id: string) => void; onToggle: (id: string) => void
}) {
  const now = useMinute()
  const { active, next } = liveEvents(events, now, state.marks)
  const current = active[0]
  return <div className="agenda-focus">
    <section className="agenda-current" aria-labelledby="now-title">
      <h2 id="now-title" className="agenda-label"><span className={current ? 'current-dot' : undefined} />Bây giờ</h2>
      {current ? <>
        <button className="text-action active-title" onClick={() => onOpen(current.id)}>{current.title}<ChevronRight size={19} aria-hidden="true" /></button>
        <div className="active-meta"><CategoryText category={current.category} /><span className="numeric">{timeRange(current)}</span>
          {current.estimate && <span>Kết thúc dự kiến</span>}
          {state.marks[current.id] === 'completed' && <span>Đã đánh dấu xong</span>}
        </div>
        <ActiveTimer event={current} />
        {active.length > 1 && <div className="active-overlaps">
          <strong><TriangleAlert size={15} aria-hidden="true" /> Trùng giờ</strong>
          <div>{active.slice(1).map(event => <button className="text-action" key={event.id} onClick={() => onOpen(event.id)}>{event.title} <span className="numeric">{timeRange(event)}</span></button>)}</div>
        </div>}
      </> : <p className="idle-title">Không có lịch đang diễn ra</p>}
    </section>
    <section className="agenda-next" aria-labelledby="next-title">
      <h2 id="next-title" className="agenda-label">Tiếp theo</h2>
      {next ? <>
        <button className="text-action next-title" onClick={() => onOpen(next.id)}>
          <strong>{next.title}</strong>
          <span className="numeric">{next.start}{next.date !== localDate(now) ? ` · ${shortDate(next.date)}` : ''}<span className="next-count"> · Còn <TickDown target={next.from} /></span></span>
        </button>
        <button className="icon-button" aria-pressed={state.marks[next.id] === 'completed'} onClick={() => onToggle(next.id)}
          title={state.marks[next.id] === 'completed' ? 'Bỏ đánh dấu' : 'Đánh dấu xong'}
          aria-label={state.marks[next.id] === 'completed' ? 'Bỏ đánh dấu việc tiếp theo' : 'Đánh dấu xong việc tiếp theo'}><Check size={18} /></button>
      </> : <p className="muted">Không còn hoạt động sắp tới trong lịch.</p>}
    </section>
  </div>
}

function AgendaMilestones({ openExams }: { openExams: () => void }) {
  const now = useMinute()
  const exam = exams.find(item => at(item.date, item.start) >= now)
  const deadline = deadlines.find(item => at(item.date, item.time) >= now) ?? deadlines.at(-1)
  return <section className="agenda-milestones" aria-label="Đếm ngược đến kỳ thi và hạn nộp">
    <button className="text-action agenda-milestone" onClick={openExams}>
      <span><strong>{exam?.shortName ?? 'Kỳ thi'}</strong><small>{exam?.name ?? 'Đã qua các mốc thi'}</small></span>
      {exam && <span className="milestone-date numeric"><strong>{shortDate(exam.date)} · {exam.start}</strong><small><EventCountdown date={exam.date} time={exam.start} /></small></span>}
      <ChevronRight size={15} aria-hidden="true" />
    </button>
    {deadline && <button className="text-action agenda-milestone deadline-milestone" onClick={openExams}>
      <span><strong>Hạn nộp QTSX</strong><small>{deadline.submissionMode}</small></span>
      <span className="milestone-date numeric"><strong>{shortDate(deadline.date)} · {deadline.time}</strong><small><EventCountdown date={deadline.date} time={deadline.time} /></small></span>
      <ChevronRight size={15} aria-hidden="true" />
    </button>}
  </section>
}

export function Timeline({ date, events, state, onOpen, overview = false }: {
  date: string; events: Event[]; state: UserState; onOpen: (id: string) => void; overview?: boolean
}) {
  const now = useMinute()
  const start = at(date)
  const visible = dayEvents(events, date)
  const clashes = overlaps(visible)
  const isToday = localDate(now) === date
  const [showEarlier, setShowEarlier] = useState(false)
  const earlierCount = overview && isToday ? visible.filter(event => event.to <= now).length : 0
  const rows = earlierCount > 0 && !showEarlier ? visible.filter(event => event.to > now) : visible
  const upcomingIndex = rows.findIndex(event => event.from > now)
  const markerIndex = upcomingIndex === -1 ? rows.length : upcomingIndex
  const markerRef = useRef<HTMLLIElement>(null)
  const marker = <li ref={markerRef} tabIndex={-1} className="timeline-marker"><time className="numeric" dateTime={new Date(now).toISOString()}>{hhmm(now)}</time><span><b />Bây giờ</span></li>
  return <section className={overview ? 'timeline-panel agenda-timeline' : 'timeline-panel'} aria-label="Dòng thời gian">
    <div className="timeline-head"><h2>{overview ? 'Lịch trong ngày' : 'Dòng thời gian'}</h2>
      <div className="timeline-head-end">{!overview && <span>{visible.length} hoạt động</span>}
        {isToday && <button className="icon-button jump-now" aria-label="Đến vạch giờ hiện tại" title="Đến vạch giờ hiện tại" onClick={() => {
          markerRef.current?.focus({ preventScroll: true })
          markerRef.current?.scrollIntoView({ block: 'center' })
        }}><LocateFixed size={17} /></button>}
      </div>
    </div>
    {visible.length === 0 && <p className="empty">Ngày này chưa có hoạt động theo giờ.</p>}
    {earlierCount > 0 && <button className="text-action earlier-toggle" aria-expanded={showEarlier} aria-controls="agenda-timeline-list"
      onClick={() => setShowEarlier(value => !value)}><ChevronDown size={16} aria-hidden="true" />
      {showEarlier ? 'Thu gọn các mục đã qua' : `Xem lịch từ đầu ngày (${earlierCount})`}
    </button>}
    <ol className="timeline-list" id={overview ? 'agenda-timeline-list' : undefined}>
      {rows.map((event, index) => {
        const status = statusFor(event, now, state.marks)
        const active = event.from <= now && now < event.to && state.marks[event.id] !== 'skipped'
        const earlier = event.from < start
        return <Fragment key={event.id}>
          {isToday && markerIndex === index && marker}
          <li className={`timeline-row ${event.to <= now ? 'past-row' : ''} ${active ? 'active-row' : ''}`}>
            <span className="timeline-time numeric"><strong>{earlier ? '00:00' : event.start}</strong><small>{event.crossesMidnight && !earlier ? 'Hôm sau' : event.end}</small></span>
            <button className="timeline-entry" onClick={() => onOpen(event.id)}>
              <span className="timeline-copy"><strong>{event.title}</strong>
                <span className="timeline-meta"><CategoryText category={event.category} />{status !== 'upcoming' && <span>{statusLabels[status]}</span>}
                  {earlier && <span>Từ tối hôm trước</span>}
                  {event.estimate && <span>Kết thúc dự kiến {event.end}</span>}
                  {clashes.has(event.id) && <span className="clash"><TriangleAlert size={12} aria-hidden="true" /> Trùng giờ</span>}
                </span>
              </span>
              <ChevronRight size={17} className="row-arrow" aria-hidden="true" />
            </button>
          </li>
        </Fragment>
      })}
      {isToday && markerIndex === rows.length && marker}
    </ol>
  </section>
}

export function Dashboard({ date, events, state, tasks, onOpen, onToggle, openChecklist, openExams, planetChecklist }: {
  date: string; events: Event[]; state: UserState; tasks: ScheduleItem[];
  onOpen: (id: string) => void; onToggle: (id: string) => void; openChecklist: () => void; openExams: () => void; planetChecklist: ReactNode
}) {
  const today = useToday()
  const { done, total } = completion(tasks, state.marks)
  return <div className="agenda-layout">
    <LiveActivities events={events} state={state} onOpen={onOpen} onToggle={onToggle} />
    <div className="agenda-side">
      <AgendaMilestones openExams={openExams} />
      <section className="agenda-checklist">
        <button className="text-action checklist-shortcut" onClick={openChecklist}>
          <strong>{date === today ? 'Checklist hôm nay' : 'Checklist'} · {done}/{total}</strong><ChevronRight size={16} aria-hidden="true" />
        </button>
        <div className="agenda-checklist-full">
          <h2>Checklist</h2>
          <ChecklistProgress items={tasks} marks={state.marks} />
          {tasks.length ? tasks.slice(0, 4).map(item => <CheckRow key={item.id} item={item} state={state} onOpen={onOpen} onToggle={onToggle} />)
            : <p className="muted">Ngày này chưa có việc trong checklist.</p>}
          <button className="text-action all-checklist" onClick={openChecklist}>Mở checklist <ArrowRight size={16} aria-hidden="true" /></button>
        </div>
      </section>
      {planetChecklist}
    </div>
    <Timeline key={date} date={date} events={events} state={state} onOpen={onOpen} overview />
  </div>
}

export function DateControls({ date, today, prev, next, onToday, onDate, dates }: {
  date: string; today: string; prev: () => void; next: () => void; onToday: () => void; onDate: (date: string) => void; dates: string[]
}) {
  return <div className="date-controls">
    <button className="icon-button date-prev" aria-label="Ngày trước" onClick={prev} disabled={date === dates[0]}><ChevronRight size={19} /></button>
    <label className="date-select"><span className="sr-only">Chọn ngày xem lịch</span><CalendarDays size={16} aria-hidden="true" />
      <select value={date} onChange={event => onDate(event.target.value)}>{dates.map(day => <option key={day} value={day}>{shortDate(day)}{day === today && day !== date ? ' · Hôm nay' : ''}</option>)}</select><ChevronDown className="date-select-arrow" size={15} aria-hidden="true" />
    </label>
    <button className="icon-button" aria-label="Ngày sau" onClick={next} disabled={date === dates.at(-1)}><ChevronRight size={19} /></button>
    <button className="button today-button" onClick={onToday} disabled={!dates.includes(today)}>Hôm nay</button>
  </div>
}

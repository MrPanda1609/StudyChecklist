import { useRef, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Download, FolderOpen, Moon, Plus, Sun, Trash2 } from 'lucide-react'
import { categories, days, deadlines, examEnd, exams, periods, seed, statusFor, subjects, type Edit, type Mark, type ScheduleItem, type Task, type UserState } from './schedule'
import { bhaStepId, parseBackup } from './storage'
import { clock, longDate, shortDate } from './time'
import { EventCountdown } from './dashboard'
import { CheckRow, ChecklistEmpty, ChecklistProgress, Dialog, EventRange, ItemStatus } from './ui'
import { useMinute } from './live'

type TaskControl = { state: UserState; onOpen: (id: string) => void; onToggle: (id: string) => void }

export function ChecklistScreen({ items, onAdd, onMove, ...control }: TaskControl & {
  items: ScheduleItem[]; onAdd: () => void; onMove: (id: string, direction: number) => void
}) {
  const [subject, setSubject] = useState('')
  const [status, setStatus] = useState('')
  const now = useMinute()
  const custom = items.filter(item => item.custom)
  const filtered = items.filter(item => {
    const state = statusFor(item, now, control.state.marks)
    const matchesSubject = !subject || item.subject === subject || (!item.subject && item.title.includes(subject))
    return matchesSubject && (!status || (status === 'open' ? state !== 'completed_by_user' && state !== 'skipped' : state === status))
  })
  return <section className="checklist-page" aria-label="Việc cần làm">
    <div className="checklist-tools">
      <ChecklistProgress items={items} marks={control.state.marks} />
      <button className="button primary" onClick={onAdd}><Plus size={18} aria-hidden="true" /> Thêm việc</button>
    </div>
    <div className="filters">
      <label>Môn học<span className="select-field"><select value={subject} onChange={event => setSubject(event.target.value)}><option value="">Tất cả môn</option>{subjects.map(name => <option key={name}>{name}</option>)}</select><ChevronDown size={15} aria-hidden="true" /></span></label>
      <label>Trạng thái<span className="select-field"><select value={status} onChange={event => setStatus(event.target.value)}><option value="">Tất cả</option><option value="open">Chưa xong</option><option value="completed_by_user">Đã hoàn thành</option><option value="skipped">Đã bỏ qua</option></select><ChevronDown size={15} aria-hidden="true" /></span></label>
    </div>
    {filtered.length ? Object.entries(periods).map(([id, label]) => {
      const group = filtered.filter(item => item.period === id)
      return group.length > 0 && <section className="task-group" key={id}>
        <h3>{label}</h3>
        {group.map(item => {
          const index = custom.findIndex(task => task.id === item.id)
          return <div className="task-line" key={item.id}>
            <CheckRow item={item} {...control} />
            {item.custom && <div className="reorder">
              <button className="icon-button" disabled={index === 0} onClick={() => onMove(item.id, -1)} aria-label={`Đưa lên: ${item.title}`}><ArrowUp size={17} /></button>
              <button className="icon-button" disabled={index === custom.length - 1} onClick={() => onMove(item.id, 1)} aria-label={`Đưa xuống: ${item.title}`}><ArrowDown size={17} /></button>
            </div>}
          </div>
        })}
      </section>
    }) : <ChecklistEmpty />}
  </section>
}

export function ExamsScreen({ onOpen, onDate }: { onOpen: (id: string) => void; onDate: (date: string) => void }) {
  return <div className="reading-layout exams-layout">
    {deadlines.map(deadline => <section key={deadline.id} className="reading-section deadline-block">
      <h2>Hạn nộp {deadline.shortName}</h2>
      <div className="deadline-time numeric"><strong>{shortDate(deadline.date)} · {deadline.time}</strong><span><EventCountdown date={deadline.date} time={deadline.time} /></span></div>
      <button className="text-action exam-title" onClick={() => onOpen(deadline.id)}>{deadline.title}<ChevronRight size={16} aria-hidden="true" /></button>
      <p>{deadline.submissionMode}. {deadline.workMode}.</p>
      <p className="muted">Xuất phát <strong className="numeric">{deadline.leaveHome}</strong> · Dự trù {deadline.travelMinutes} phút.</p>
    </section>)}
    <section className="reading-section exam-list">
      <h2>Lịch thi</h2>
      {exams.map(exam => <article className="exam-row" key={exam.id}>
        <button className="text-action exam-date numeric" onClick={() => onDate(exam.date)} aria-label={`Xem lịch ngày ${shortDate(exam.date)}`}>
          <b>{shortDate(exam.date)}</b><span>{exam.start}</span>
        </button>
        <div className="exam-details">
          <button className="text-action exam-title" onClick={() => onOpen(exam.id)}>
            <span>{exam.name} <small>· {exam.shortName}</small></span><ChevronRight size={16} aria-hidden="true" />
          </button>
          <p className="numeric">{exam.durationConfirmed ? 'Kết thúc' : 'Kết thúc dự kiến'} {examEnd(exam)}</p>
          <dl><div><dt>Hình thức</dt><dd>{exam.formatConfirmed ? exam.format : 'Chưa cập nhật'}</dd></div><div><dt>Phòng thi</dt><dd>{exam.room ?? 'Chưa cập nhật'}</dd></div></dl>
        </div>
        <span className="exam-count numeric"><EventCountdown date={exam.date} time={exam.start} /></span>
      </article>)}
    </section>
    <section className="reading-section exam-travel">
      <h2>Đi đến trường</h2>
      <p className="muted">Khoảng {seed.travel.distanceKm.min}–{seed.travel.distanceKm.max} km.</p>
      <ul className="travel-list">{seed.travel.departures.map(item => <li key={item.date}><strong className="numeric">{shortDate(item.date)} · {item.time}</strong><span>{item.purpose}</span></li>)}</ul>
    </section>
  </div>
}

const weekdays: Record<string, string> = { Monday: 'Thứ Hai', Tuesday: 'Thứ Ba', Wednesday: 'Thứ Tư', Thursday: 'Thứ Năm', Friday: 'Thứ Sáu', Saturday: 'Thứ Bảy', Sunday: 'Chủ nhật' }

export function HabitsScreen({ date, marks, onDate, onToggle }: {
  date: string; marks: UserState['marks']; onDate: (date: string) => void; onToggle: (id: string) => void
}) {
  const hasBha = seed.bha.dates.includes(date)
  const resting = seed.exercise.skipDates.includes(date)
  return <div className="reading-layout habits-layout">
    <div className="reading-side">
      <section className="reading-section">
        <h2>BHA và dưỡng ẩm</h2>
        <p className="muted">Thứ Hai và thứ Năm · <span className="numeric">{seed.bha.time.start} – {seed.bha.time.end}</span></p>
        <div className="bha-dates" role="group" aria-label="Ngày dùng BHA">{seed.bha.dates.map(day => <button className="button numeric" key={day} aria-pressed={day === date} onClick={() => onDate(day)}>{shortDate(day)}</button>)}</div>
        {hasBha ? <div className="bha-steps">{seed.bha.steps.map((step, index) => {
          const id = bhaStepId(date, index)
          return <label key={id}><input type="checkbox" checked={marks[id] === 'completed'} onChange={() => onToggle(id)} />{step}</label>
        })}</div> : <><p className="muted">Chọn một ngày BHA để đánh dấu các bước.</p><ol className="bha-instructions">{seed.bha.steps.map(step => <li key={step}>{step}</li>)}</ol></>}
        <p className="muted">Bỏ qua nếu da đang kích ứng. Dùng kem chống nắng vào buổi sáng.</p>
      </section>
      <section className="reading-section">
        <h2>Vận động tại nhà</h2>
        <p>Dành cho người mới, không cần dụng cụ.</p>
        <p className="muted numeric">Tập {seed.exercise.mainWorkout} · Giãn cơ {seed.exercise.stretch}</p>
        {resting && <p className="notice">Nghỉ tập ngày {shortDate(date)} vì có lịch thi.</p>}
        <ul className="weekly-list">{seed.exercise.weeklyPlan.map(item => <li key={item.weekday}><strong>{weekdays[item.weekday]}</strong><span>{item.activity}</span></li>)}</ul>
        <p className="muted">Ngày nghỉ tập {seed.exercise.skipDates.map(shortDate).join(', ')}.</p>
      </section>
    </div>
    <section className="reading-section routine-section">
      <h2>Khung sinh hoạt thường ngày</h2>
      <ul className="routine-list">{seed.dailyRoutine.map(routine => <li key={routine.id}>
        <span className="numeric">{routine.start} – {routine.end}</span>
        <span>{routine.title}{'crossesMidnight' in routine && routine.crossesMidnight && <small>Kết thúc sáng hôm sau</small>}</span>
      </li>)}</ul>
    </section>
  </div>
}

export function SettingsScreen({ state, onTheme, onRestore, onImport, onExport }: {
  state: UserState; onTheme: (theme: UserState['theme']) => void; onRestore: () => void;
  onImport: (state: UserState) => boolean; onExport: () => void
}) {
  const [preview, setPreview] = useState<{ name: string; data: UserState } | null>(null)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const generation = useRef(0)
  async function read(file: File) {
    const current = ++generation.current
    setError('')
    setPreview(null)
    try {
      const data = parseBackup(await file.text())
      if (current === generation.current) setPreview({ name: file.name, data })
    } catch (error) {
      if (current === generation.current) setError(error instanceof Error ? error.message : 'Không đọc được tệp.')
    }
  }
  return <div className="settings-layout">
    <section className="settings-row">
      <h2>Giao diện</h2>
      <div className="theme-switch" role="group" aria-label="Chế độ giao diện">
        <button className="button" aria-pressed={state.theme === 'light'} onClick={() => onTheme('light')}><Sun size={18} aria-hidden="true" /> Sáng</button>
        <button className="button" aria-pressed={state.theme === 'dark'} onClick={() => onTheme('dark')}><Moon size={18} aria-hidden="true" /> Tối</button>
      </div>
    </section>
    <section className="settings-row">
      <h2>Sao lưu dữ liệu</h2>
      <div className="settings-content">
        <p>Dữ liệu được lưu trong trình duyệt. Để chuyển sang thiết bị khác, xuất bản sao lưu rồi nhập tệp trên thiết bị đó.</p>
        <div className="actions">
          <button className="button primary" onClick={onExport}><Download size={17} aria-hidden="true" /> Xuất bản sao lưu</button>
          <label className="button upload"><FolderOpen size={17} aria-hidden="true" /> Nhập bản sao lưu
            <input type="file" accept=".json,application/json" onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void read(file)
            }} />
          </label>
        </div>
        {error && <p className="notice error" role="alert">{error}</p>}
      </div>
    </section>
    <section className="settings-row">
      <h2>Lịch gốc</h2>
      <div className="settings-content">
        <p>Khôi phục sẽ xóa checklist đã đánh dấu, việc cá nhân, ghi chú và chỉnh sửa.</p>
        <button className="button danger" onClick={() => setConfirm(true)}>Khôi phục lịch gốc</button>
      </div>
    </section>
    {preview && <Dialog title="Xem trước bản sao lưu" onClose={() => setPreview(null)}>
      <p className="backup-name">{preview.name}</p>
      <ul className="backup-summary">
        <li>{Object.values(preview.data.marks).filter(mark => mark === 'completed').length} mục đã hoàn thành</li>
        <li>{Object.values(preview.data.marks).filter(mark => mark === 'skipped').length} mục đã bỏ qua</li>
        <li>{preview.data.customTasks.length} việc cá nhân · {Object.keys(preview.data.notes).length} ghi chú</li>
        {preview.data.planetDaily && <li>Có tiến độ checklist Petit Planet</li>}
        <li>{Object.keys(preview.data.edits).length} chỉnh sửa lịch · Giao diện {preview.data.theme === 'light' ? 'sáng' : 'tối'}</li>
      </ul>
      <p>Bản sao lưu sẽ thay thế dữ liệu hiện có trên trình duyệt này.</p>
      <div className="actions dialog-actions"><button className="button" onClick={() => setPreview(null)}>Hủy</button>
        <button className="button primary" onClick={() => { if (onImport(preview.data)) setPreview(null) }}>Xác nhận nhập</button></div>
    </Dialog>}
    {confirm && <Dialog title="Khôi phục lịch gốc?" onClose={() => setConfirm(false)}>
      <p>Checklist đã đánh dấu, việc cá nhân, ghi chú và chỉnh sửa sẽ bị xóa khỏi trình duyệt này.</p>
      <div className="actions dialog-actions"><button className="button" onClick={() => setConfirm(false)}>Hủy</button>
        <button className="button danger-solid" onClick={() => { onRestore(); setConfirm(false) }}>Xác nhận khôi phục</button></div>
    </Dialog>}
  </div>
}

export type DetailValues = { edit?: Edit; task?: Omit<Task, 'id'>; note: string }

export function ItemDialog({ item, date, state, onSave, onMark, onDelete, onClose }: {
  item?: ScheduleItem; date: string; state: UserState;
  onSave: (value: DetailValues) => void; onMark: (value?: Mark) => void; onDelete: () => void; onClose: () => void
}) {
  const custom = !item || item.custom
  const [title, setTitle] = useState(item?.title ?? '')
  const [start, setStart] = useState(item?.start ?? '')
  const [end, setEnd] = useState(item?.end ?? '')
  const [taskDate, setTaskDate] = useState(item?.date ?? date)
  const [subject, setSubject] = useState(item?.subject ?? '')
  const [note, setNote] = useState(item ? state.notes[item.id] ?? '' : '')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(!!custom)
  const [deleting, setDeleting] = useState(false)
  const mark = item ? state.marks[item.id] : undefined

  function save(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return setError('Nhập tên công việc.')
    if (editing && item?.start && (item.crossesMidnight ? end >= start : end <= start)) {
      return setError(item.crossesMidnight ? 'Giờ kết thúc sáng hôm sau cần nhỏ hơn giờ bắt đầu.' : 'Giờ kết thúc cần sau giờ bắt đầu.')
    }
    onSave({
      note: note.trim(),
      task: custom ? { title: title.trim(), date: taskDate, subject } : undefined,
      edit: editing && !custom && item && !item.locked
        ? { title: title.trim(), ...(item.start ? { start, end } : {}) } : undefined,
    })
  }

  return <Dialog title={item ? (editing ? 'Chỉnh sửa công việc' : item.title) : 'Thêm việc cá nhân'} onClose={onClose}>
    {deleting ? <>
      <p>Xóa “{item?.title}” cùng ghi chú và trạng thái của việc này?</p>
      <div className="actions dialog-actions"><button className="button" onClick={() => setDeleting(false)}>Hủy</button><button className="button danger-solid" onClick={onDelete}>Xác nhận xóa</button></div>
    </> : <>
      {item && <div className="detail-meta"><span>{longDate(item.date)}</span>
        {item.start && <span><EventRange item={item} /></span>}
        {item.estimate && <span>Kết thúc dự kiến</span>}
        <span>{categories[item.category]} · <ItemStatus item={item} marks={state.marks} /></span>
      </div>}
      {item?.description && <p>{item.description}</p>}
      {item && <div className="actions detail-actions">
        <button className="button" aria-pressed={mark === 'completed'} onClick={() => onMark(mark === 'completed' ? undefined : 'completed')}>{mark === 'completed' ? 'Bỏ đánh dấu' : 'Đánh dấu xong'}</button>
        <button className="button" aria-pressed={mark === 'skipped'} onClick={() => onMark(mark === 'skipped' ? undefined : 'skipped')}>{mark === 'skipped' ? 'Bỏ trạng thái đã bỏ qua' : 'Bỏ qua'}</button>
        {!editing && !item.locked && <button className="button" onClick={() => setEditing(true)}>Chỉnh sửa lịch</button>}
      </div>}
      <form className="detail-form" onSubmit={save}>
        {editing && <label>Tên công việc<input required maxLength={180} value={title} onChange={event => setTitle(event.target.value)} /></label>}
        {editing && !!item?.start && <div className="form-pair">
          <label>Bắt đầu<input type="time" required value={start} onChange={event => setStart(event.target.value)} /></label>
          <label>{item.crossesMidnight ? 'Kết thúc hôm sau' : 'Kết thúc'}<input type="time" required value={end} onChange={event => setEnd(event.target.value)} /></label>
        </div>}
        {custom && <div className="form-pair"><label>Ngày<span className="select-field"><select value={taskDate} onChange={event => setTaskDate(event.target.value)}>{days.map(day => <option key={day} value={day}>{shortDate(day)}</option>)}</select><ChevronDown size={15} aria-hidden="true" /></span></label>
          <label>Môn học<span className="select-field"><select value={subject} onChange={event => setSubject(event.target.value)}><option value="">Không gắn môn</option>{subjects.map(name => <option key={name}>{name}</option>)}</select><ChevronDown size={15} aria-hidden="true" /></span></label></div>}
        <label>Ghi chú<textarea value={note} onChange={event => setNote(event.target.value)} maxLength={3000} rows={3} placeholder="Thêm ghi chú cho công việc này" /></label>
        {error && <p className="notice error" role="alert">{error}</p>}
        <div className="actions dialog-actions">
          {item?.custom && <button className="button danger delete-button" type="button" onClick={() => setDeleting(true)}><Trash2 size={16} aria-hidden="true" /> Xóa việc</button>}
          <button className="button primary" type="submit">{item ? (editing ? 'Lưu thay đổi' : 'Lưu ghi chú') : 'Thêm vào checklist'}</button>
        </div>
      </form>
    </>}
  </Dialog>
}

export function backupName(now: number, date: string) {
  return `study-command-center-${date}-${clock(now).replaceAll(':', '')}.json`
}

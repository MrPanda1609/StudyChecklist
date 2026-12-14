import { useEffect, useRef, type ReactNode } from 'react'
import { ListChecks, X } from 'lucide-react'
import { categories, completion, statusFor, statusLabels, type Category, type ScheduleItem, type UserState } from './schedule'
import { useMinute } from './live'
import { offsetDay, shortDate } from './time'

export function CategoryText({ category }: { category: Category }) {
  return <span className={`category-text category-${category}`}>{categories[category]}</span>
}

export function timeRange(item: ScheduleItem) {
  if (!item.start || !item.end) return ''
  return item.crossesMidnight ? `${item.start} – ${item.end} hôm sau` : `${item.start} – ${item.end}`
}

export function ItemStatus({ item, marks }: { item: ScheduleItem; marks: UserState['marks'] }) {
  const status = statusFor(item, useMinute(), marks)
  return <span className={`item-status ${status}`}>{statusLabels[status]}</span>
}

export function Progress({ percent, label }: { percent: number; label: string }) {
  return <div className="progress" role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
    <span style={{ transform: `scaleX(${percent / 100})` }} />
  </div>
}

export function ChecklistProgress({ items, marks }: { items: ScheduleItem[]; marks: UserState['marks'] }) {
  const { done, total, percent } = completion(items, marks)
  return <div className="check-progress">
    <div><strong className="numeric">{percent}%</strong><span>{done}/{total} việc hoàn thành</span></div>
    <Progress percent={percent} label="Tỷ lệ hoàn thành checklist" />
  </div>
}

export function CheckRow({ item, state, onToggle, onOpen }: {
  item: ScheduleItem; state: UserState; onToggle: (id: string) => void; onOpen: (id: string) => void
}) {
  const done = state.marks[item.id] === 'completed'
  const title = item.checklistTitle ?? item.title
  return <div className={`check-row ${done ? 'checked-row' : ''}`}>
    <label className="check-target" title={done ? 'Bỏ đánh dấu' : 'Đánh dấu hoàn thành'}>
      <input type="checkbox" aria-label={title} checked={done} onChange={() => onToggle(item.id)} />
    </label>
    <button className="text-action check-title" onClick={() => onOpen(item.id)}>
      <strong>{title}</strong>
      {(item.start || state.marks[item.id] === 'skipped') && <span className="check-meta">
        {item.start && <span className="numeric">{timeRange(item)}</span>}
        <ItemStatus item={item} marks={state.marks} />
      </span>}
      {state.notes[item.id] && <span className="note-preview">{state.notes[item.id]}</span>}
    </button>
  </div>
}

export function ChecklistEmpty() {
  return <div className="empty"><ListChecks size={24} aria-hidden="true" /><p>Không có công việc phù hợp.</p></div>
}

export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    const previousFocus = document.activeElement
    if (dialog && !dialog.open) dialog.showModal()
    return () => {
      if (dialog?.open) dialog.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true })
    }
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="dialog-head"><h2 id="dialog-title">{title}</h2><button className="icon-button" onClick={onClose} aria-label="Đóng"><X size={20} /></button></div>
    {children}
  </dialog>
}

export function EventRange({ item }: { item: ScheduleItem }) {
  return <span className="numeric">
    {timeRange(item)}{item.crossesMidnight ? ` (${shortDate(offsetDay(item.date, 1))})` : ''}
  </span>
}

import seed from '../data/exam_schedule.json' with { type: 'json' }
import { at, DAY, hhmm, localDate, offsetDay } from './time.ts'
import type { PlanetDaily } from './petit-planet.ts'

export { seed }
export const { start: firstDay, end: lastDay } = seed.meta.dateRange
export const clampDate = (date: string) => date < firstDay ? firstDay : date > lastDay ? lastDay : date
export const days = Array.from({ length: Math.round((at(lastDay) - at(firstDay)) / DAY) + 1 }, (_, i) => offsetDay(firstDay, i))

export const categories = {
  study: 'Ôn tập', exam: 'Kỳ thi', deadline: 'Hạn nộp', travel: 'Di chuyển', meal: 'Bữa ăn',
  rest: 'Nghỉ ngơi', break: 'Giải lao', exercise: 'Thể dục', skincare: 'Chăm sóc da',
  routine: 'Sinh hoạt', leisure: 'Giải trí', sleep: 'Giấc ngủ', buffer: 'Chuẩn bị',
}
export type Category = keyof typeof categories
export const periods = { morning: 'Buổi sáng', midday: 'Buổi trưa', afternoon: 'Buổi chiều', evening: 'Buổi tối', milestone: 'Mốc QTSX', custom: 'Việc cá nhân' }
export type Period = keyof typeof periods
export const subjects = [...seed.exams.map(exam => exam.shortName), ...seed.deadlines.map(deadline => deadline.shortName)]

type Slot = { id: string; start: string; end: string; title: string; category: string; isEstimate?: boolean; crossesMidnight?: boolean; clarification?: string }
export type Task = { id: string; date: string; title: string; subject: string }
export type Edit = { title: string; start?: string; end?: string }
export type ScheduleItem = {
  id: string; date: string; title: string; category: Category; start?: string; end?: string;
  crossesMidnight?: boolean; estimate?: boolean; description?: string; locked?: boolean;
  period?: Period; subject?: string; custom?: boolean; checklist?: boolean; checklistTitle?: string;
}
export type Event = ScheduleItem & { start: string; end: string; from: number; to: number }
export type Mark = 'completed' | 'skipped'
export type Status = 'upcoming' | 'in_progress' | 'completed_by_user' | 'past_unchecked' | 'skipped'
export const statusLabels: Record<Status, string> = {
  upcoming: 'Sắp tới', in_progress: 'Đang diễn ra', completed_by_user: 'Đã hoàn thành',
  past_unchecked: 'Đã qua · chưa đánh dấu', skipped: 'Đã bỏ qua',
}
export type UserState = {
  schemaVersion: 1; marks: Record<string, Mark>; edits: Record<string, Edit>;
  notes: Record<string, string>; customTasks: Task[]; theme: 'light' | 'dark'; selectedDate: string | null;
  planetDaily?: PlanetDaily;
}

export const exams = [...seed.exams].sort((a, b) => at(a.date, a.start) - at(b.date, b.start))
export const deadlines = [...seed.deadlines].sort((a, b) => at(a.date, a.time) - at(b.date, b.time))
const specialDays: Partial<Record<string, Slot[]>> = seed.specialDays

export function makeSeedItems(date: string): ScheduleItem[] {
  const study = seed.studyPlan.find(plan => plan.date === date)?.items ?? []
  const tasks: ScheduleItem[] = study.map(item => ({
    ...item, date, category: 'study', period: item.period as Period, checklist: true,
    subject: subjects.find(subject => item.title.startsWith(`${subject}:`)),
  }))
  const specials = specialDays[date]
  const slots: Slot[] = specials ?? seed.dailyRoutine
  const dated = slots.filter(slot => slot.category !== 'exercise' || !seed.exercise.skipDates.includes(date)).flatMap<ScheduleItem>(slot => {
    // On special days a study slot can represent the same task already listed in studyPlan.
    if (slot.category === 'study' && tasks.some(task => task.start === slot.start && task.end === slot.end)) return []
    const exam = exams.find(item => slot.category === 'exam' && item.date === date && item.start === slot.start)
    const deadline = deadlines.find(item => slot.category === 'deadline' && item.date === date && item.time === slot.start)
    const departure = seed.travel.departures.find(item => slot.category === 'travel' && item.date === date && item.time === slot.start)
    const isBha = slot.category === 'skincare' && seed.bha.dates.includes(date) && slot.start === seed.bha.time.start
    return [{
      id: exam?.id ?? deadline?.id ?? (specials ? slot.id : `${date}:${slot.id}`),
      date, start: slot.start, end: slot.end, title: isBha ? 'BHA + dưỡng ẩm' : slot.title,
      category: slot.category as Category,
      crossesMidnight: slot.crossesMidnight, estimate: slot.isEstimate,
      description: exam ? `${exam.name} (${exam.shortName}) · ${exam.format ?? 'Hình thức chưa cập nhật'} · Phòng thi: ${exam.room ?? 'Chưa cập nhật'}`
        : deadline ? `${deadline.submissionMode}. ${deadline.workMode}.`
        : departure?.purpose ?? slot.clarification ?? (isBha ? seed.bha.steps.join(' · ') : undefined),
      locked: !!(exam || deadline || departure),
      subject: exam?.shortName ?? deadline?.shortName, checklist: !!deadline,
    }]
  })
  const milestones: ScheduleItem[] = seed.qtsxMilestones.filter(item => item.date === date && !deadlines.some(deadline => deadline.date === item.date)).map(item => ({
    ...item, category: 'study', checklist: true, period: 'milestone', subject: 'QTSX',
  }))
  const submission = dated.find(item => item.category === 'deadline')
  if (submission) {
    submission.period = 'milestone'
    submission.checklistTitle = seed.qtsxMilestones.find(item => item.date === date)?.title
  }
  return [...dated, ...tasks, ...milestones]
}

export const seedItems = days.flatMap(makeSeedItems)
export const seedById = new Map(seedItems.map(item => [item.id, item]))

export function applyUserState(state: UserState): ScheduleItem[] {
  return [...seedItems.map(item => ({ ...item, ...state.edits[item.id] })),
    ...state.customTasks.map((task): ScheduleItem => ({
      ...task, category: 'study', period: 'custom', checklist: true, custom: true,
    }))]
}

export function eventsFor(items: ScheduleItem[]): Event[] {
  return items.flatMap(item => {
    const { start, end } = item
    if (!start || !end) return []
    const from = at(item.date, start)
    const to = at(item.crossesMidnight ? offsetDay(item.date, 1) : item.date, end)
    return [{ ...item, start, end, from, to }]
  }).sort((a, b) => a.from - b.from)
}

export function dayEvents(events: Event[], date: string) {
  const start = at(date)
  return events.filter(event => event.from < start + DAY && event.to > start)
}

export function statusFor(item: ScheduleItem, now: number, marks: UserState['marks']): Status {
  if (marks[item.id] === 'completed') return 'completed_by_user'
  if (marks[item.id] === 'skipped') return 'skipped'
  if (!item.start || !item.end) return item.date < localDate(now) ? 'past_unchecked' : 'upcoming'
  if (now < at(item.date, item.start)) return 'upcoming'
  return now < at(item.crossesMidnight ? offsetDay(item.date, 1) : item.date, item.end) ? 'in_progress' : 'past_unchecked'
}

const priority: Partial<Record<Category, number>> = { exam: 0, deadline: 1, travel: 2, break: 3, study: 5, sleep: 6 }

export function liveEvents(events: Event[], now: number, marks: UserState['marks']) {
  const active = events.filter(event => event.from <= now && now < event.to && marks[event.id] !== 'skipped')
    .sort((a, b) => (priority[a.category] ?? 4) - (priority[b.category] ?? 4) || b.from - a.from)
  return { active, next: events.find(event => event.from > now && marks[event.id] !== 'skipped') }
}

export function overlaps(events: Event[]) {
  const ids = new Set<string>()
  events.forEach((event, index) => {
    for (let next = index + 1; next < events.length && events[next].from < event.to; next++) {
      ids.add(event.id)
      ids.add(events[next].id)
    }
  })
  return ids
}

export function completion(items: ScheduleItem[], marks: UserState['marks']) {
  const total = items.length
  const done = items.filter(item => marks[item.id] === 'completed').length
  return { done, total, percent: total ? Math.round(done / total * 100) : 0 }
}

export function examEnd(exam: typeof exams[number]) {
  return hhmm(at(exam.date, exam.start) + exam.estimatedDurationMinutes * 60_000)
}

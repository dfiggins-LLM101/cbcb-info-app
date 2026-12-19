import { useCallback, useEffect, useMemo, useState } from 'react'
import Papa from 'papaparse'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowRight, Bell, CalendarDays, Check, ChevronDown, Clock3, GraduationCap,
  Info, RefreshCw, Settings2, Share2, Users, X,
} from 'lucide-react'
import {
  BELL_SCHEDULE_FALLBACK, BULLETINS_FALLBACK, CLASSES_LIST, DATA_SOURCES,
  DAYS_LIST, ENGLISH_GROUPS_FALLBACK, EVENTS_FALLBACK, TIMETABLES_FALLBACK,
} from './config/dataSources.js'

const STORAGE_KEY = 'school-day-preferences'
const TIME_ZONE = 'America/Costa_Rica'
const INITIAL_DATA = {
  bellSchedule: BELL_SCHEDULE_FALLBACK,
  timetables: TIMETABLES_FALLBACK,
  englishGroups: ENGLISH_GROUPS_FALLBACK,
  events: EVENTS_FALLBACK,
  bulletins: BULLETINS_FALLBACK,
}
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_CODES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function canonicalTeacher(name) {
  const cleaned = String(name || '').trim()
  return /^english teachers?$/i.test(cleaned) ? 'English Teacher' : cleaned
}

function classGrade(classId) {
  return String(classId || '').match(/^\d+/)?.[0] || ''
}

function normalizedGrade(value) {
  return String(value || '').trim().toUpperCase().replace(/^G/, '').match(/^\d+/)?.[0] || ''
}

function isEnglish(subject) {
  return String(subject || '').trim().toLowerCase() === 'english'
}

function buildTeacherSchedule(timetable, englishGroups, teacher) {
  const regularLessons = timetable.filter((item) => canonicalTeacher(item.teacher) === teacher && !isEnglish(item.subject))
  const groups = englishGroups.filter((group) => canonicalTeacher(group.teacher) === teacher)
  const englishLessons = []

  for (const group of groups) {
    const grade = normalizedGrade(group.grade)
    const gradeLessons = new Map()
    for (const lesson of timetable) {
      if (!isEnglish(lesson.subject) || normalizedGrade(lesson.grade || classGrade(lesson.class_id)) !== grade) continue
      const key = `${lesson.day}|${lesson.lesson_num}`
      if (!gradeLessons.has(key)) gradeLessons.set(key, lesson)
    }
    for (const lesson of gradeLessons.values()) {
      englishLessons.push({
        ...lesson,
        class_id: group.group_code,
        subject: 'English',
        teacher: group.teacher,
        room: group.room,
      })
    }
  }

  return [...regularLessons, ...englishLessons]
}

function csvConfigured(url) {
  return !url.includes('PASTE_')
}

async function loadSheet(source) {
  const cachedText = localStorage.getItem(`school-day-csv:${source.key}`)
  if (!navigator.onLine && cachedText) {
    return Papa.parse(cachedText, { header: true, skipEmptyLines: true, transformHeader: (header) => header.trim() }).data
  }
  if (!csvConfigured(source.url)) return source.fallback

  try {
    const response = await fetch(source.url, { cache: 'no-cache' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const text = await response.text()
    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true, transformHeader: (header) => header.trim() })
    if (parsed.errors.length) {
      console.warn(`Could not cleanly parse ${source.key} CSV:`, parsed.errors)
    }
    if (!parsed.data.length) throw new Error('CSV contained no data rows')
    localStorage.setItem(`school-day-csv:${source.key}`, text)
    return parsed.data
  } catch (error) {
    console.warn(`Unable to load ${source.key} CSV; using ${cachedText ? 'the saved copy' : 'built-in sample data'}.`, error)
    if (cachedText) {
      const parsed = Papa.parse(cachedText, { header: true, skipEmptyLines: true, transformHeader: (header) => header.trim() })
      if (parsed.data.length) return parsed.data
    }
    return source.fallback
  }
}

async function loadAllData() {
  const results = await Promise.all(DATA_SOURCES.map(async (source) => [source.key, await loadSheet(source)]))
  return Object.fromEntries(results)
}

function readPreferences() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return { type: value.type === 'teacher' ? 'teacher' : 'class', value: value.value || '' }
  } catch (error) {
    console.warn('Saved preferences could not be read.', error)
    return { type: 'class', value: '' }
  }
}

function getInitialView() {
  const params = new URLSearchParams(window.location.search)
  const classParam = params.get('class')
  const teacherParam = params.get('teacher')
  if (classParam) return { type: 'class', value: classParam }
  if (teacherParam) return { type: 'teacher', value: canonicalTeacher(teacherParam) }
  return readPreferences()
}

function costaRicaDateParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map(({ type, value }) => [type, value]))
}

function formatTime(date) {
  return date.toLocaleTimeString([], { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' })
}

function dayCode(date) {
  return costaRicaDateParts(date).weekday
}

function localDateKey(date) {
  const { year, month, day } = costaRicaDateParts(date)
  return `${year}-${month}-${day}`
}

function timeToMinutes(time) {
  const match = String(time || '').trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!match) return Number.NaN
  return Number(match[1]) * 60 + Number(match[2])
}

function getSubjectStyle(subject) {
  const normalized = String(subject || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
  const colors = {
    english: '#38BDF8',
    enrichment: '#38BDF8',
    history: '#1B2A80',
    science: '#15803D',
    biology: '#15803D',
    biologia: '#15803D',
    chemistry: '#EA580C',
    quimica: '#EA580C',
    physics: '#EA580C',
    fisica: '#EA580C',
    'physical education': '#6A326E',
    'educacion fisica': '#6A326E',
    musica: '#6A326E',
    valores: '#6A326E',
    orientacion: '#6A326E',
    computo: '#6A326E',
    mathematics: '#7CB342',
    matematicas: '#7CB342',
    civica: '#DB2777',
    sociales: '#DB2777',
    espanol: '#C83E4D',
  }
  const accent = colors[normalized] || '#2E89B5'
  return { accent, tint: `${accent}14` }
}

function canMergeLessons(previous, current, viewType) {
  if (previous.slot.type !== 'lesson' || current.slot.type !== 'lesson') return false
  if (viewType === 'class' && isEnglish(previous.lesson?.subject) && isEnglish(current.lesson?.subject)) return true
  const fields = viewType === 'teacher'
    ? ['class_id', 'subject', 'room']
    : ['subject', 'teacher', 'room']
  return fields.every((field) => {
    const previousValue = String(previous.lesson?.[field] || '').trim()
    const currentValue = String(current.lesson?.[field] || '').trim()
    return previousValue !== '' && currentValue !== '' && previousValue === currentValue
  })
}

function formatScheduleTime(time) {
  const minutes = timeToMinutes(time)
  if (!Number.isFinite(minutes)) return String(time || '')
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return `${String(hours).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

function costaRicaDateTimeInput(date) {
  const { year, month, day, hour, minute } = costaRicaDateParts(date)
  return `${year}-${month}-${day}T${hour}:${minute}`
}

function dateFromCostaRicaInput(value) {
  return new Date(`${value}:00-06:00`)
}

function getScheduleStatus(now, slots) {
  const weekday = dayCode(now)
  const nowParts = costaRicaDateParts(now)
  const nowMinutes = Number(nowParts.hour) * 60 + Number(nowParts.minute)
  const nowSeconds = Number(nowParts.second)
  const isSchoolDay = DAYS_LIST.includes(weekday)
  if (isSchoolDay) {
    const timedSlots = slots.map((slot) => ({
      ...slot,
      startMinutes: timeToMinutes(slot.start_time),
      endMinutes: timeToMinutes(slot.end_time),
    })).filter((slot) => Number.isFinite(slot.startMinutes) && Number.isFinite(slot.endMinutes))
    const active = timedSlots.find((slot) => nowMinutes >= slot.startMinutes && nowMinutes < slot.endMinutes)
    if (active) {
      return {
        state: 'active',
        active,
        next: timedSlots.find((slot) => slot.startMinutes >= active.endMinutes),
        minutes: Math.max(1, Math.ceil(active.endMinutes - nowMinutes - nowSeconds / 60)),
      }
    }
    const next = timedSlots.find((slot) => slot.startMinutes > nowMinutes)
    if (next) return { state: 'between', next }
    if (timedSlots.length && nowMinutes >= timedSlots[timedSlots.length - 1].endMinutes) {
      return { state: 'closed', nextDay: weekday === 'Fri' ? 3 : 1 }
    }
    return { state: 'before', next: timedSlots[0] }
  }
  const daysUntilMonday = weekday === 'Sat' ? 2 : 1
  return { state: 'closed', nextDay: daysUntilMonday }
}

function audienceMatches(audience, view) {
  const target = String(audience || '').trim().toUpperCase()
  if (target === 'ALL') return true
  if (view.type === 'class') return target === view.value.toUpperCase() || target === `G${classGrade(view.value)}`
  return false
}

function shortDate(date) {
  if (!date) return ''
  const parsed = new Date(`${date}T18:00:00Z`)
  return parsed.toLocaleDateString([], { timeZone: TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric' })
}

function eventDatePart(date, part) {
  const parsed = new Date(`${date}T18:00:00Z`)
  return parsed.toLocaleDateString([], { timeZone: TIME_ZONE, [part]: part === 'month' ? 'short' : 'numeric' })
}

function PageHeader({ view, updatedAt, onChoose, onRefresh, refreshing }) {
  return (
    <header className="topbar">
      <a className="brand" href="/" aria-label="CBCB Info App home">
        <img className="brand-logo" src="/logo.png" alt="" />
        <span className="brand-name">CBCB Info</span>
      </a>
      <div className="header-actions">
        <button className={`view-switch ${view.type === 'teacher' ? 'teacher-view' : 'class-view'}`} onClick={onChoose} aria-label="Change class or teacher">
          <span>{view.value ? (view.type === 'class' ? `Class ${view.value}` : view.value) : 'Choose a view'}</span>
          <ChevronDown size={15} />
        </button>
        <div className="updated-wrap">
          <span className="updated-text">{updatedAt ? `Updated ${formatTime(updatedAt)}` : 'Sample data'}</span>
          <button className={`icon-button refresh-button ${refreshing ? 'spinning' : ''}`} onClick={onRefresh} aria-label="Refresh data">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>
    </header>
  )
}

function ViewPicker({ open, onClose, onSelect, teachers }) {
  const [mode, setMode] = useState('class')
  useEffect(() => {
    if (open) setMode('class')
  }, [open])
  if (!open) return null

  const grades = [...new Set(CLASSES_LIST.map((item) => item.grade))]
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="picker-modal" role="dialog" aria-modal="true" aria-labelledby="picker-title">
        <div className="modal-heading">
          <div>
            <p className="eyebrow">PERSONALIZE YOUR VIEW</p>
            <h2 id="picker-title">Who are you here for?</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="mode-toggle" role="tablist" aria-label="View type">
          <button role="tab" aria-selected={mode === 'class'} className={mode === 'class' ? 'selected' : ''} onClick={() => setMode('class')}>
            <GraduationCap size={17} /> Student / Class
          </button>
          <button role="tab" aria-selected={mode === 'teacher'} className={mode === 'teacher' ? 'selected' : ''} onClick={() => setMode('teacher')}>
            <Users size={17} /> <span className="teacher-tab-label">Profe/Teacher</span>
          </button>
        </div>
        {mode === 'class' ? (
          <div className="grade-list">
            {grades.map((grade) => (
              <div className={`grade-group grade-${normalizedGrade(grade)}`} key={grade}>
                <h3>Grade {grade}</h3>
                <div className="cohort-grid">
                  {CLASSES_LIST.filter((item) => item.grade === grade).map(({ class_id }) => (
                    <button className="cohort-option" key={class_id} onClick={() => onSelect({ type: 'class', value: class_id })}>
                      {class_id}<ArrowRight size={15} />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="teacher-options">
            {teachers.length ? teachers.map((teacher) => (
              <button className="teacher-option" key={teacher} onClick={() => onSelect({ type: 'teacher', value: teacher })}>
                <span className="avatar">{teacher.split(/\s+/).slice(-1)[0].slice(0, 1)}</span>
                <span>{teacher}</span><ArrowRight size={15} />
              </button>
            )) : <p className="empty-note">No teacher names are in the timetable yet.</p>}
          </div>
        )}
        <p className="privacy-note"><Info size={15} /> No accounts or student names. Your selection stays on this device.</p>
      </section>
    </div>
  )
}

function NowCard({ view, slots, timetable, now }) {
  const gradeClass = view.type === 'class' ? `grade-${classGrade(view.value)}` : ''
  const status = getScheduleStatus(now, slots)
  const currentDayCode = dayCode(now)
  const currentDay = DAYS_LIST.includes(currentDayCode) ? currentDayCode : 'Mon'
  const getLesson = (slot, date = now) => {
    if (slot?.type !== 'lesson') return null
    const lessonNum = String(slot.slot_id).match(/\d+/)?.[0]
    return timetable.find((item) => item.day === dayCode(date)
      && String(item.lesson_num) === lessonNum
      && (view.type === 'class' ? item.class_id === view.value : canonicalTeacher(item.teacher) === view.value))
  }
  const nextDayIndex = status.state === 'closed'
    ? (DAY_CODES.indexOf(currentDayCode) + status.nextDay) % DAY_CODES.length
    : DAY_CODES.indexOf(currentDayCode)
  const nextDayCode = DAY_CODES[nextDayIndex]
  const firstSlot = slots.find((slot) => slot.type === 'lesson')
  const nextLesson = status.state === 'closed'
    ? timetable.find((item) => item.day === nextDayCode && String(item.lesson_num) === '1'
      && (view.type === 'class' ? item.class_id === view.value : canonicalTeacher(item.teacher) === view.value))
    : getLesson(status.next || status.active)

  if (status.state === 'closed') {
    return (
      <section className={`now-card closed-card ${gradeClass}`}>
        <div className="now-card-top"><span className="live-dot muted" /> <span>UP NEXT · {DAY_NAMES[nextDayIndex]}</span></div>
        <div className="now-main">
          <div><h2>School is not in session</h2><p>Have a restful break. Your next school day starts with {firstSlot?.label || 'Lesson 1'}.</p></div>
          <div className="now-clock"><Clock3 size={18} /><span>{formatScheduleTime(firstSlot?.start_time || '08:00')}</span></div>
        </div>
        {nextLesson && <div className="now-next"><span>FIRST LESSON</span><strong>{view.type === 'teacher' ? `${nextLesson.class_id} – ${nextLesson.subject}` : nextLesson.subject}</strong><span>{nextLesson.room} · {nextLesson.teacher}</span></div>}
      </section>
    )
  }

  if (status.state === 'before' || status.state === 'between') {
    const slot = status.next
    return (
      <section className={`now-card ${gradeClass}`}>
        <div className="now-card-top"><span className="live-dot muted" /> <span>{status.state === 'before' ? 'GOOD MORNING' : 'PASSING TIME'}</span><span className="now-day">{DAY_NAMES[DAY_CODES.indexOf(currentDayCode)]}</span></div>
        <div className="now-main">
          <div><h2>{status.state === 'before' ? 'School starts soon' : 'A moment between lessons'}</h2><p>Up next at {formatScheduleTime(slot?.start_time)}: {slot?.label}</p></div>
          <div className="now-clock"><Clock3 size={18} /><span>{formatScheduleTime(slot?.start_time)}</span></div>
        </div>
        {nextLesson && <div className="now-next"><span>UP NEXT</span><strong>{view.type === 'teacher' ? `${nextLesson.class_id} – ${nextLesson.subject}` : nextLesson.subject}</strong><span>{nextLesson.room} · {nextLesson.teacher}</span></div>}
      </section>
    )
  }

  const lesson = getLesson(status.active)
  const next = status.next
  const nextSubject = getLesson(next)
  const classForTeacher = view.type === 'teacher' && lesson
    ? `${lesson.class_id} · ${lesson.room}`
    : lesson?.room
  return (
    <section className={`now-card ${gradeClass}`}>
      <div className="now-card-top"><span className="live-dot" /> <span>HAPPENING NOW</span><span className="now-day">{DAY_NAMES[DAY_CODES.indexOf(currentDayCode)]}</span></div>
      <div className="now-main">
        <div>
          <div className="active-label">{status.active.label}</div>
          <h2>{lesson ? (view.type === 'teacher' ? `${lesson.class_id} – ${lesson.subject}` : lesson.subject) : status.active.type === 'lesson' && view.type === 'teacher' ? 'Free period' : status.active.label}</h2>
          <p>{lesson ? `${classForTeacher} · ${lesson.teacher}` : status.active.type === 'lesson' && view.type === 'class' ? 'No class details for this period' : 'Take a breather before the next lesson'}</p>
        </div>
        <div className="countdown"><strong>{status.minutes}</strong><span>MIN<br />LEFT</span></div>
      </div>
      <div className="now-next">
        <span>UP NEXT · {next?.label || 'End of day'}</span>
        <strong>{nextSubject?.subject || next?.label || 'School day complete'}</strong>
        <span>{nextSubject ? `${view.type === 'teacher' ? `${nextSubject.class_id} · ` : ''}${nextSubject.room} · ${nextSubject.teacher}` : next?.start_time ? `Starts ${formatScheduleTime(next.start_time)}` : 'See you tomorrow'}</span>
      </div>
    </section>
  )
}

function ScheduleTab({ view, slots, timetable, englishGroups, now }) {
  const currentDay = dayCode(now)
  const todayCode = DAYS_LIST.includes(currentDay) ? currentDay : 'Mon'
  const [selectedDay, setSelectedDay] = useState(todayCode)
  useEffect(() => {
    setSelectedDay(todayCode)
  }, [todayCode])
  const activeSlot = dayCode(now) === selectedDay ? getScheduleStatus(now, slots).active : null
  const nowParts = costaRicaDateParts(now)
  const currentMinutes = Number(nowParts.hour) * 60 + Number(nowParts.minute) + Number(nowParts.second) / 60
  const timelineBlocks = []
  for (const slot of slots) {
    const lessonNumber = String(slot.slot_id).match(/\d+/)?.[0] || ''
    const lesson = slot.type === 'lesson' ? timetable.find((item) => item.day === selectedDay
      && String(item.lesson_num) === lessonNumber
      && (view.type === 'class' ? item.class_id === view.value : canonicalTeacher(item.teacher) === view.value)) : null
    const current = { slot, lesson }
    const previousBlock = timelineBlocks[timelineBlocks.length - 1]
    if (previousBlock && canMergeLessons(previousBlock.last, current, view.type)) {
      previousBlock.last = current
      previousBlock.lessonNumbers.push(lessonNumber)
    } else {
      timelineBlocks.push({
        first: current,
        last: current,
        lessonNumbers: slot.type === 'lesson' && lessonNumber ? [lessonNumber] : [],
      })
    }
  }
  return (
    <div className="tab-content">
      <div className="section-title-row">
        <div><p className="eyebrow">YOUR SCHOOL DAY</p><h2>Schedule</h2></div>
        <span className="time-zone-note">Costa Rica time</span>
      </div>
      <div className="day-pills" role="tablist" aria-label="Choose a day">
        {DAYS_LIST.map((day) => <button key={day} role="tab" aria-selected={selectedDay === day} className={selectedDay === day ? 'active' : ''} onClick={() => setSelectedDay(day)}>{day}</button>)}
      </div>
      <div className="timeline">
        {timelineBlocks.map((block) => {
          const { first, last, lessonNumbers } = block
          const { slot, lesson } = first
          const isLesson = slot.type === 'lesson'
          const startTime = first.slot.start_time
          const endTime = last.slot.end_time
          const duration = timeToMinutes(endTime) - timeToMinutes(startTime)
          const rangeLabel = lessonNumbers.length === 1
            ? `(Lesson ${lessonNumbers[0]})`
            : `(Lessons ${lessonNumbers[0]}–${lessonNumbers[lessonNumbers.length - 1]})`
          const isActive = isLesson
            ? currentMinutes >= timeToMinutes(startTime) && currentMinutes < timeToMinutes(endTime)
            : activeSlot?.slot_id === slot.slot_id
          const isUnassigned = view.type === 'teacher' && isLesson && !lesson
          const subjectStyle = lesson ? getSubjectStyle(lesson.subject) : null
          const englishGroupList = view.type === 'class' && isEnglish(lesson?.subject)
            ? englishGroups
              .filter((group) => normalizedGrade(group.grade) === normalizedGrade(lesson.grade || classGrade(view.value)))
              .sort((a, b) => a.group_code.localeCompare(b.group_code, undefined, { numeric: true }))
            : []
          return (
            <article key={slot.slot_id} className={`timeline-row ${isActive ? 'is-active' : ''} ${isLesson ? '' : 'is-break'}`}>
              <div className="time-column"><strong>{formatScheduleTime(startTime)}</strong><span>{formatScheduleTime(endTime)}</span></div>
              <div className={`timeline-marker ${isLesson ? '' : 'marker-break'}`}>{isActive && <span />}</div>
              <div
                className={`period-card ${isLesson ? 'lesson-card' : ''} ${isActive ? 'period-active' : ''}`}
                style={subjectStyle ? { '--subject-accent': subjectStyle.accent, '--subject-tint': subjectStyle.tint } : undefined}
              >
                {isLesson && lesson ? (
                  <>
                    <div className="lesson-title-row">
                      <span className="subject-accent-badge" aria-hidden="true" />
                      <h3 className="lesson-title">
                        {view.type === 'teacher' ? `${lesson.class_id} – ${lesson.subject}` : lesson.subject}
                      </h3>
                      <span className="lesson-range">{rangeLabel}</span>
                      {isActive && <span className="current-tag">NOW</span>}
                    </div>
                    <div className="lesson-meta">
                      <span className="lesson-time-range">{formatScheduleTime(startTime)} – {formatScheduleTime(endTime)}</span>
                      {englishGroupList.length ? (
                        <div className="english-groups">
                          {englishGroupList.map((group) => (
                            <span key={group.group_code}>{group.group_code} {group.teacher} [{group.room}]</span>
                          ))}
                        </div>
                      ) : (
                        <>
                          {view.type === 'class' && <span>{lesson.teacher || 'Teacher TBA'}</span>}
                          <span>{lesson.room || 'Room TBA'}</span>
                        </>
                      )}
                    </div>
                  </>
                ) : isLesson ? (
                  <>
                    <div className="lesson-title-row">
                      <h3 className="lesson-title">{isUnassigned ? 'Free period' : 'Lesson'}</h3>
                      <span className="lesson-range">{rangeLabel}</span>
                      {isActive && <span className="current-tag">NOW</span>}
                    </div>
                    <div className="lesson-meta">
                      <span className="lesson-time-range">{formatScheduleTime(startTime)} – {formatScheduleTime(endTime)}</span>
                      {!isUnassigned && <span>No class scheduled</span>}
                    </div>
                  </>
                ) : (
                  <div className="period-heading">
                    <h3>{slot.label}</h3>
                    {isActive && <span className="current-tag">NOW</span>}
                  </div>
                )}
              </div>
            </article>
          )
        })}
      </div>
      <p className="schedule-footnote"><Info size={15} /> All times are shown in Costa Rica time.</p>
    </div>
  )
}

function NoticesTab({ view, bulletins }) {
  const [showAll, setShowAll] = useState(false)
  const activeBulletins = useMemo(() => bulletins.filter((item) => String(item.active).trim().toLowerCase() === 'true'
    && (showAll || audienceMatches(item.audience, view)))
    .sort((a, b) => String(a.date).localeCompare(String(b.date))), [bulletins, showAll, view])
  return (
    <div className="tab-content">
      <div className="section-title-row">
        <div><p className="eyebrow">STAY IN THE LOOP</p><h2>Exams & notices</h2></div>
        <span className="count-badge">{activeBulletins.length} active</span>
      </div>
      <label className="filter-toggle">
        <span><span className="toggle-title">Show all school notices</span><small>Include messages for other grades</small></span>
        <input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />
        <span className="toggle-track" aria-hidden="true" />
      </label>
      {activeBulletins.length ? (
        <div className="notice-list">
          {activeBulletins.map((item, index) => {
            const isExam = String(item.category).toLowerCase() === 'exam'
            return (
              <article key={`${item.title}-${item.date}-${index}`} className={`notice-card ${isExam ? 'exam-card' : ''}`}>
                <div className="notice-topline"><span className={`category-badge ${isExam ? 'exam-badge' : ''}`}>{isExam && <span className="badge-dot" />}{item.category || 'Notice'}</span><time>{shortDate(item.date)}</time></div>
                <h3>{item.title}</h3>
                <div className="notice-meta"><span><GraduationCap size={15} /> {item.room || 'School-wide'}</span><span>{item.audience === 'ALL' ? 'All school' : item.audience}</span></div>
                {item.notes && <p>{item.notes}</p>}
              </article>
            )
          })}
        </div>
      ) : <EmptyState icon={<Bell size={22} />} title="All caught up" detail="There are no active notices for this view." />}
    </div>
  )
}

function CalendarTab({ view, events }) {
  const [showPast, setShowPast] = useState(false)
  const [filter, setFilter] = useState('mine')
  const today = localDateKey(new Date())
  const visibleEvents = useMemo(() => events.filter((event) => {
    const isPast = String(event.date) < today
    const appliesToView = audienceMatches(event.audience, view)
    return (showPast || !isPast) && (filter === 'all' || appliesToView)
  }).sort((a, b) => `${a.date}${a.start_time}`.localeCompare(`${b.date}${b.start_time}`)), [events, filter, showPast, today, view])
  return (
    <div className="tab-content">
      <div className="section-title-row">
        <div><p className="eyebrow">WHAT’S HAPPENING</p><h2>School calendar</h2></div>
        <div className="calendar-timezone"><span className="time-zone-note">Costa Rica time</span><CalendarDays className="section-icon" size={21} /></div>
      </div>
      <div className="calendar-filters">
        <div className="segmented-control" role="tablist" aria-label="Filter events">
          <button className={filter === 'mine' ? 'selected' : ''} onClick={() => setFilter('mine')}>My class / grade</button>
          <button className={filter === 'all' ? 'selected' : ''} onClick={() => setFilter('all')}>All school</button>
        </div>
        <label className="past-toggle"><input type="checkbox" checked={showPast} onChange={(event) => setShowPast(event.target.checked)} /> Show past</label>
      </div>
      {visibleEvents.length ? (
        <div className="event-list">
          {visibleEvents.map((event, index) => (
            <article className="event-card" key={`${event.title}-${event.date}-${index}`}>
              <div className="event-date"><strong>{eventDatePart(event.date, 'day')}</strong><span>{eventDatePart(event.date, 'month').toUpperCase()}</span></div>
              <div className="event-info"><div className="event-heading"><h3>{event.title}</h3><span>{event.audience === 'ALL' ? 'ALL SCHOOL' : event.audience}</span></div>
                <p><Clock3 size={14} /> {formatScheduleTime(event.start_time)}{event.end_time ? ` – ${formatScheduleTime(event.end_time)}` : ''} <i /> {event.location || 'Location TBA'}</p>
                {event.details && <small>{event.details}</small>}
              </div>
            </article>
          ))}
        </div>
      ) : <EmptyState icon={<CalendarDays size={22} />} title="No events to show" detail="Try changing the audience filter or include past events." />}
    </div>
  )
}

function EmptyState({ icon, title, detail }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><h3>{title}</h3><p>{detail}</p></div>
}

function SettingsDrawer({ open, onClose, simulation, setSimulation, simulationValue, setSimulationValue }) {
  if (!open) return null
  return (
    <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="settings-drawer" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="modal-heading"><div><p className="eyebrow">PREFERENCES</p><h2 id="settings-title">Settings</h2></div><button className="icon-button" onClick={onClose} aria-label="Close settings"><X size={20} /></button></div>
        <div className="setting-item">
          <div className="setting-title"><span className="setting-icon"><Settings2 size={18} /></span><span><strong>Simulate day & time</strong><small>Preview the live bell status</small></span></div>
          <label className="switch"><input type="checkbox" aria-label="Simulate day & time" checked={simulation} onChange={(event) => setSimulation(event.target.checked)} /><span /></label>
        </div>
        {simulation && <label className="datetime-field">Choose a Costa Rica date and time<input type="datetime-local" value={simulationValue} onChange={(event) => setSimulationValue(event.target.value)} /></label>}
        <div className="settings-note"><Info size={16} /><p>Simulation only changes what you see on this device. Turn it off to return to the live clock.</p></div>
      </aside>
    </div>
  )
}

function QrModal({ open, onClose }) {
  if (!open) return null
  const shareUrl = (classId) => {
    const url = new URL(window.location.href)
    url.search = ''
    url.searchParams.set('class', classId)
    return url.toString()
  }
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-title">
        <div className="modal-heading"><div><p className="eyebrow">SHARE THE RIGHT SCHEDULE</p><h2 id="qr-title">Class QR codes</h2></div><button className="icon-button" onClick={onClose} aria-label="Close QR codes"><X size={20} /></button></div>
        <p className="modal-description">Scan a code to open the app directly in that class view. Print or share a class link.</p>
        <div className="qr-grid">
          {CLASSES_LIST.map(({ class_id }) => (
            <a className="qr-item" key={class_id} href={shareUrl(class_id)} target="_blank" rel="noreferrer">
              <QRCodeSVG value={shareUrl(class_id)} size={84} level="M" />
              <strong>{class_id}</strong><span>Open class view <ArrowUp size={12} /></span>
            </a>
          ))}
        </div>
      </section>
    </div>
  )
}

function ArrowUp({ size = 14 }) {
  return <ArrowRight size={size} className="arrow-up-right" />
}

export default function App() {
  const [view, setView] = useState(getInitialView)
  const [data, setData] = useState(INITIAL_DATA)
  const [updatedAt, setUpdatedAt] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('schedule')
  const [simulation, setSimulation] = useState(false)
  const [simulationValue, setSimulationValue] = useState(() => costaRicaDateTimeInput(new Date()))
  const [clock, setClock] = useState(() => new Date())

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      const result = await loadAllData()
      setData(result)
      setUpdatedAt(new Date())
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    if (!view.value) setPickerOpen(true)
  }, [])
  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    const interval = window.setInterval(() => setClock(new Date()), 30000)
    return () => window.clearInterval(interval)
  }, [])
  useEffect(() => {
    if (!view.value) return
    localStorage.setItem(STORAGE_KEY, JSON.stringify(view))
    const url = new URL(window.location.href)
    url.searchParams.delete('class')
    url.searchParams.delete('teacher')
    url.searchParams.set(view.type, view.value)
    window.history.replaceState({}, '', url)
  }, [view])

  const slots = [...data.bellSchedule].sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time))
  const timetable = data.timetables
  const englishGroups = data.englishGroups
  const bulletins = data.bulletins.length ? data.bulletins : BULLETINS_FALLBACK
  const teachers = useMemo(() => [...new Set([
    ...timetable.map((item) => canonicalTeacher(item.teacher)),
    ...englishGroups.map((item) => canonicalTeacher(item.teacher)),
  ].filter((teacher) => teacher && !/^english teachers?$/i.test(teacher)))].sort((a, b) => a.localeCompare(b)), [timetable, englishGroups])
  const viewSchedule = useMemo(() => view.type === 'teacher'
    ? buildTeacherSchedule(timetable, englishGroups, view.value)
    : timetable, [view, timetable, englishGroups])
  const now = simulation ? dateFromCostaRicaInput(simulationValue) : clock
  const selectedTab = activeTab
  const navItems = [
    { id: 'schedule', label: 'Schedule', icon: Clock3 },
    { id: 'notices', label: 'Exams & notices', icon: Bell },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  ]

  const chooseView = (nextView) => {
    setView(nextView)
    setPickerOpen(false)
    setActiveTab('schedule')
  }

  return (
    <div className="app-shell">
      <PageHeader view={view} updatedAt={updatedAt} onChoose={() => setPickerOpen(true)} onRefresh={refresh} refreshing={refreshing} />
      <main className="main-content">
        {!view.value ? (
          <section className="welcome-panel">
            <div className="welcome-copy">
              <img className="welcome-logo" src="/logo.png" alt="Colegio Bilingüe Ciudad Blanca logo" />
              <h1>CBCB Info App</h1>
              <p className="school-name">Colegio Bilingüe Ciudad Blanca</p>
              <p className="welcome-description">Choose your class or teacher view to see today’s schedule, important notices, and what’s coming up.</p>
              <button className="primary-button" onClick={() => setPickerOpen(true)}>Choose your view <ArrowRight size={17} /></button>
              <div className="welcome-foot"><Check size={15} /> No login · No personal information</div>
            </div>
          </section>
        ) : (
          <>
            <NowCard view={view} slots={slots} timetable={viewSchedule} now={now} />
            {selectedTab === 'schedule' && <ScheduleTab view={view} slots={slots} timetable={viewSchedule} englishGroups={englishGroups} now={now} />}
            {selectedTab === 'notices' && <NoticesTab view={view} bulletins={bulletins} />}
            {selectedTab === 'calendar' && <CalendarTab view={view} events={data.events} />}
          </>
        )}
        <footer className="app-footer">
          <button onClick={() => setQrOpen(true)}><Share2 size={15} /> Share / QR codes</button>
          <span>CBCB Info · Colegio Bilingüe Ciudad Blanca</span>
          <button onClick={() => setSettingsOpen(true)}><Settings2 size={15} /> Settings</button>
        </footer>
      </main>
      {view.value && <nav className="bottom-nav" aria-label="Main navigation">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button key={id} className={activeTab === id ? 'selected' : ''} onClick={() => setActiveTab(id)} aria-current={activeTab === id ? 'page' : undefined}>
            <span className="nav-icon"><Icon size={20} strokeWidth={activeTab === id ? 2.4 : 1.8} /></span><span>{label}</span>
          </button>
        ))}
      </nav>}
      <ViewPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onSelect={chooseView} teachers={teachers} />
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} simulation={simulation} setSimulation={setSimulation} simulationValue={simulationValue} setSimulationValue={setSimulationValue} />
      <QrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  )
}

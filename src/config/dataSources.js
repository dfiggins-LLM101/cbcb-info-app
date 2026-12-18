const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const CLASSES = [
  { class_id: '7A', grade: '7' }, { class_id: '7B', grade: '7' },
  { class_id: '8A', grade: '8' }, { class_id: '8B', grade: '8' }, { class_id: '8C', grade: '8' },
  { class_id: '9A', grade: '9' }, { class_id: '9B', grade: '9' },
  { class_id: '10A', grade: '10' }, { class_id: '10B', grade: '10' },
  { class_id: '11A', grade: '11' }, { class_id: '11B', grade: '11' },
]

const SUBJECTS = [
  ['Mathematics', 'Mr. Morgan', '204'],
  ['English', 'Ms. Chen', '108'],
  ['Biology', 'Dr. Patel', 'Lab 2'],
  ['History', 'Mr. Morgan', '204'],
  ['Art', 'Ms. Chen', 'Art Studio'],
  ['Physical Education', 'Coach Rivera', 'Gym'],
  ['Geography', 'Dr. Patel', '312'],
  ['English', 'Ms. Chen', '108'],
]

const costaRicaDateOffset = (offset) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Costa_Rica',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map(({ type, value }) => [type, value]))
  const date = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day) + offset))
  return date.toISOString().slice(0, 10)
}

export const CLASSES_LIST = CLASSES
export const DAYS_LIST = DAYS

export const BELL_SCHEDULE_FALLBACK = [
  { slot_id: 'L1', label: 'Lesson 1', type: 'lesson', start_time: '08:00', end_time: '08:40' },
  { slot_id: 'L2', label: 'Lesson 2', type: 'lesson', start_time: '08:40', end_time: '09:30' },
  { slot_id: 'B1', label: 'Breakfast', type: 'break', start_time: '09:30', end_time: '09:55' },
  { slot_id: 'L3', label: 'Lesson 3', type: 'lesson', start_time: '09:55', end_time: '10:35' },
  { slot_id: 'L4', label: 'Lesson 4', type: 'lesson', start_time: '10:35', end_time: '11:15' },
  { slot_id: 'L5', label: 'Lesson 5', type: 'lesson', start_time: '11:15', end_time: '11:55' },
  { slot_id: 'L6', label: 'Lesson 6', type: 'lesson', start_time: '11:55', end_time: '12:35' },
  { slot_id: 'LU', label: 'Lunch', type: 'lunch', start_time: '12:35', end_time: '13:30' },
  { slot_id: 'L7', label: 'Lesson 7', type: 'lesson', start_time: '13:30', end_time: '14:10' },
  { slot_id: 'B2', label: 'Break', type: 'break', start_time: '14:10', end_time: '14:20' },
  { slot_id: 'L8', label: 'Lesson 8', type: 'lesson', start_time: '14:20', end_time: '15:00' },
]

export const TIMETABLES_FALLBACK = CLASSES.flatMap(({ class_id, grade }, classIndex) =>
  DAYS.flatMap((day, dayIndex) =>
    SUBJECTS.map(([subject, teacher, room], lessonIndex) => {
      const subjectIndex = (lessonIndex + dayIndex + classIndex) % SUBJECTS.length
      const [lessonSubject, lessonTeacher, lessonRoom] = SUBJECTS[subjectIndex]
      return {
        class_id,
        grade,
        day,
        lesson_num: String(lessonIndex + 1),
        subject: lessonSubject || subject,
        teacher: lessonTeacher || teacher,
        room: lessonRoom || room,
      }
    }),
  ),
)

export const ENGLISH_GROUPS_FALLBACK = [
  { grade: 'G7', group_code: '7.1', teacher: 'Profe. Daniel', room: 'Aula 21' },
  { grade: 'G7', group_code: '7.2', teacher: 'Profe. Nela', room: 'Aula 22' },
  { grade: 'G7', group_code: '7.3', teacher: 'Profe. Ari', room: 'Aula 23' },
  { grade: 'G8', group_code: '8.1', teacher: 'Profe. Nela', room: 'Aula 22' },
  { grade: 'G8', group_code: '8.2', teacher: 'Profe. Ari', room: 'Aula 23' },
  { grade: 'G8', group_code: '8.3', teacher: 'Profe. Daniel', room: 'Aula 21' },
  { grade: 'G9', group_code: '9.1', teacher: 'Profe. Ari', room: 'Aula 23' },
  { grade: 'G9', group_code: '9.2', teacher: 'Profe. Daniel', room: 'Aula 21' },
  { grade: 'G9', group_code: '9.3', teacher: 'Profe. Nela', room: 'Aula 22' },
  { grade: 'G10', group_code: '10.1', teacher: 'Profe. Ari', room: 'Aula 23' },
  { grade: 'G10', group_code: '10.2', teacher: 'Profe. Daniel', room: 'Aula 21' },
  { grade: 'G10', group_code: '10.3', teacher: 'Profe. Nela', room: 'Aula 22' },
  { grade: 'G11', group_code: '11.1', teacher: 'Profe. Daniel', room: 'Aula 21' },
  { grade: 'G11', group_code: '11.2', teacher: 'Profe. Nela', room: 'Aula 22' },
  { grade: 'G11', group_code: '11.3', teacher: 'Profe. Ari', room: 'Aula 23' },
]

export const EVENTS_FALLBACK = [
  {
    date: costaRicaDateOffset(1), start_time: '09:00', end_time: '10:30',
    title: 'Grade 8 science fair', audience: 'G8', location: 'Learning Commons',
    details: 'Student projects and demonstrations. Families are welcome.',
  },
  {
    date: costaRicaDateOffset(3), start_time: '15:30', end_time: '16:30',
    title: 'School music evening', audience: 'ALL', location: 'Auditorium',
    details: 'Performances from the school music groups.',
  },
  {
    date: costaRicaDateOffset(5), start_time: '10:00', end_time: '11:00',
    title: 'Grade 10 careers workshop', audience: 'G10', location: 'Room 120',
    details: 'Bring your questions for our visiting speakers.',
  },
  {
    date: costaRicaDateOffset(-3), start_time: '13:00', end_time: '14:00',
    title: 'Grade 7 orientation', audience: 'G7', location: 'Gym',
    details: 'Welcome activities for new students.',
  },
]

export const BULLETINS_FALLBACK = [
  {
    active: 'TRUE', category: 'Exam', audience: 'G9', date: costaRicaDateOffset(2),
    title: 'Mathematics unit assessment', room: 'Room 204',
    notes: 'Bring a calculator and arrive five minutes early.',
  },
  {
    active: 'TRUE', category: 'Notice', audience: 'ALL', date: costaRicaDateOffset(1),
    title: 'Library hours this week', room: 'Learning Commons',
    notes: 'The library closes at 3:30 pm on Thursday.',
  },
  {
    active: 'TRUE', category: 'Exam', audience: '11A', date: costaRicaDateOffset(4),
    title: 'Biology practical', room: 'Science Lab 2',
    notes: 'Lab coats are required.',
  },
  {
    active: 'FALSE', category: 'Notice', audience: 'ALL', date: costaRicaDateOffset(5),
    title: 'Archived notice', room: '', notes: 'This inactive item should not appear.',
  },
]

export const BELL_SCHEDULE_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ31G5slftIEovjKNqIqRD3I-xhNzcjAKY49Wt9SZx0eZ19RAA77liAyDFt9Vdm10Ea6hxBrt_NNln9/pub?gid=947703214&single=true&output=csv'
export const TIMETABLES_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ31G5slftIEovjKNqIqRD3I-xhNzcjAKY49Wt9SZx0eZ19RAA77liAyDFt9Vdm10Ea6hxBrt_NNln9/pub?gid=1332483967&single=true&output=csv'
export const EVENTS_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ31G5slftIEovjKNqIqRD3I-xhNzcjAKY49Wt9SZx0eZ19RAA77liAyDFt9Vdm10Ea6hxBrt_NNln9/pub?gid=1181117369&single=true&output=csv'
export const BULLETINS_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ31G5slftIEovjKNqIqRD3I-xhNzcjAKY49Wt9SZx0eZ19RAA77liAyDFt9Vdm10Ea6hxBrt_NNln9/pub?gid=1919259801&single=true&output=csv'
export const ENGLISH_GROUPS_CSV = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ31G5slftIEovjKNqIqRD3I-xhNzcjAKY49Wt9SZx0eZ19RAA77liAyDFt9Vdm10Ea6hxBrt_NNln9/pub?gid=912646843&single=true&output=csv'

export const DATA_SOURCES = [
  { key: 'bellSchedule', url: BELL_SCHEDULE_CSV, fallback: BELL_SCHEDULE_FALLBACK },
  { key: 'timetables', url: TIMETABLES_CSV, fallback: TIMETABLES_FALLBACK },
  { key: 'events', url: EVENTS_CSV, fallback: EVENTS_FALLBACK },
  { key: 'bulletins', url: BULLETINS_CSV, fallback: BULLETINS_FALLBACK },
  { key: 'englishGroups', url: ENGLISH_GROUPS_CSV, fallback: ENGLISH_GROUPS_FALLBACK },
]

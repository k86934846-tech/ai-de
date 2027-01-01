import { z } from 'zod'
import {
  activities,
  byId,
  courses,
  goals,
  goalsFor,
  isClosed,
  jobs,
  levels,
  type Goal,
  type Activity,
} from './catalog'

const goal = z.custom<Goal>((x) => typeof x === 'string' && Object.hasOwn(goals, x))
const id = z.string().refine((x) => Object.hasOwn(byId, x))
const small = z.number().int().min(0)
const unique = (v: string[]) => new Set(v).size === v.length
export const courseList = z.array(z.string().trim().min(1).max(40)).max(30).refine(unique)
export const profileSchema = z
  .object({
    grade: small.min(1).max(3),
    term: small.min(1).max(2),
    year: small.min(2020).max(2100),
    job: z.union([z.literal(0), z.literal(1)]),
    level: small.max(3),
    dream: z.string().trim().max(140),
    goals: z.array(goal).min(1).max(5).refine(unique),
    courses: courseList,
  })
  .refine((p) => p.goals.every((g) => goalsFor(p.job).includes(g)))
export type Profile = z.infer<typeof profileSchema>
export const blankProfile = (): Profile => ({
  grade: 2,
  term: 1,
  year: new Date().getFullYear(),
  job: 1,
  level: 1,
  dream: '',
  goals: [],
  courses: [],
})
export function slots(p: Profile) {
  const i = (p.grade - 1) * 4 + 2 * (p.term - 1)
  return Array.from({ length: Math.min(12 - i, 4) }, (_, j) => i + j)
}
export function slotTitle(n: number) {
  return Math.floor(n / 4) + 1 + '학년 ' + ['1학기', '여름방학', '2학기', '겨울방학'][n % 4]
}
export function slotDate(p: Profile, n: number) {
  return new Date(p.year + Math.floor(n / 4) - p.grade + 1, [2, 6, 8, 11][n % 4], 1)
}
export const iso = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
export function dateFits(p: Profile, n: number, date: string) {
  return !date || (date >= iso(slotDate(p, n)) && date < iso(slotDate(p, n + 1)))
}
export const placement = z.object({ id, slot: small.max(11) })
export const requestSchema = z.object({
  profile: profileSchema,
  kept: z.array(placement).max(24),
  basic: z.boolean().default(false),
})
const entry = placement.extend({
  reason: z.string().max(600),
  confirmed: z.boolean(),
  done: z.boolean(),
  note: z.string().max(3000),
  date: z.union([z.literal(''), z.iso.date()]),
  scores: z.record(z.string().max(30), small.max(5)).optional(),
})
export type Entry = z.infer<typeof entry>
export type Place = z.infer<typeof placement>
export const stateSchema = z.object({
  profile: profileSchema.nullable(),
  method: z.enum(['basic', 'ai']),
  items: z
    .array(entry)
    .max(24)
    .refine(
      (xs) => unique(xs.map((x) => x.id)) && xs.every((a) => xs.filter((b) => b.slot === a.slot).length <= 2),
    ),
  saved: z.array(id).max(100).refine(unique),
  achieved: z.array(goal).max(10).refine(unique),
})
export type RecordData = z.infer<typeof stateSchema>
export const empty = (): RecordData => ({
  profile: null,
  method: 'basic',
  items: [],
  saved: [],
  achieved: [],
})
export function newItem(id: string, slot: number, reason: string): Entry {
  return { id, slot, reason, confirmed: false, done: false, note: '', date: byId[id].event?.date || '' }
}
export function retained(state: RecordData) {
  return state.items.filter((x) => x.confirmed || x.done)
}
export const related = (a: Activity, p: Profile) => p.goals.filter((g) => a.goals.includes(g))
export function matches(a: Activity, p: Profile) {
  const patterns = [
    /기초|파이썬|python|c언어|컴퓨터프로그래밍/i,
    /객체|java|자바|c\+\+/i,
    /자료구조/,
    /알고리즘/,
    /데이터베이스|sql|db|database/i,
    /네트워크|통신/,
    /운영체제|시스템프로그래밍/,
    /웹|프론트|html|web/i,
    /소프트웨어공학|설계|캡스톤/,
    /컴퓨터구조/,
    /인공지능|기계학습|딥러닝|머신러닝|AI/i,
    /모바일|앱개발/,
  ]
  return p.courses.filter((c) =>
    a.courses.some((i) => courses[i] === c || patterns[i].test(c.replaceAll(' ', ''))),
  )
}
export function dreamWord(a: Activity, p: Profile) {
  const t = p.dream.toLowerCase().replaceAll(' ', '')
  return [...a.match.split(' '), ...a.tags].find((w) => t.includes(w.toLowerCase().replaceAll(' ', '')))
}
export function rank(a: Activity, p: Profile) {
  return (
    related(a, p).length * 4 +
    Math.min(matches(a, p).length, 2) * 2 +
    (dreamWord(a, p) ? 10 : 0) -
    Math.abs(a.level - p.level) * 4 +
    (a.role !== 2 ? 1 : 0)
  )
}
export function candidates(p: Profile, kept: Place[]) {
  return activities.filter(
    (a) =>
      !kept.some((k) => k.id === a.id) &&
      !isClosed(a) &&
      (a.role === p.job || a.role === 2) &&
      related(a, p).length &&
      a.level <= p.level + 1,
  )
}
export const why = (a: Activity, p: Profile, n: number) => {
  const course = matches(a, p)[0],
    interest = dreamWord(a, p)
  const how = course
    ? course + ' 수업 내용을 활용해 '
    : interest
      ? '관심 분야인 ‘' + interest + '’와 연결해 '
      : jobs[p.job] + ' 준비를 위해 '
  const target = a.goals.find((g) => p.goals.includes(g))
  const timing = n % 2 ? '방학에 집중해서' : '학기 중에 매주 조금씩'
  return (
    how +
    (target ? '‘' + goals[target] + '’ 목표에 도전해요. ' : '선택한 직무의 실무를 연습해요. ') +
    timing +
    ' ' +
    a.weeks +
    '주 동안 진행해 보세요. ' +
    a.first
  )
}
export function basicPlan(p: Profile, kept: Place[]) {
  const out: Entry[] = [],
    pool = candidates(p, kept)
  const periods = slots(p)
  // Select a project first, then prefer complementary practice and uncovered goals.
  const projectSlot = periods.find((n) => n % 2 && kept.filter((k) => k.slot === n).length < 2)
  const schedule = [...(projectSlot !== undefined ? [projectSlot] : []), ...periods, ...periods]
  for (const [idx, n] of schedule.entries()) {
    const used = [...kept, ...out],
      same = used.filter((x) => x.slot === n)
    if (same.length >= 2) continue
    const wantProject = idx === 0 && projectSlot !== undefined
    const projectTaken = used.some(
      (u) => Math.floor(u.slot / 2) === Math.floor(n / 2) && byId[u.id].type === '프로젝트',
    )
    const options = pool
      .filter((a) => a.type !== '프로젝트' || (!projectTaken && n % 2 === 1))
      .filter(
        (a) =>
          !used.some((k) => k.id === a.id) &&
          dateFits(p, n, a.event?.date || '') &&
          (!wantProject || a.type === '프로젝트'),
      )
    const score = (a: Activity) =>
      rank(a, p) +
      (n % 2 ? (a.type === '프로젝트' ? 7 : 0) : a.type === '공부' ? 8 : 0) +
      related(a, p).filter((g) => !used.some((u) => byId[u.id].goals.includes(g))).length * 5 -
      (same.some((x) => byId[x.id].type === a.type) ? 6 : 0)
    const a = options.sort((x, y) => score(y) - score(x))[0]
    if (a) out.push(newItem(a.id, n, why(a, p, n)))
  }
  return out.sort((a, b) => a.slot - b.slot)
}
export const aiItems = z.array(placement.extend({ reason: z.string().trim().min(8).max(400) })).max(8)
export function verifyPlan(p: Profile, kept: Place[], raw: unknown) {
  const results = aiItems.parse(raw),
    options = candidates(p, kept),
    used = [...kept]
  const list = results.map((x) => {
    const a = options.find((a) => a.id === x.id)
    if (
      !a ||
      (a.type === '프로젝트' && used.some((u) => u.slot === x.slot && byId[u.id].type === '프로젝트')) ||
      used.some((u) => u.id === x.id) ||
      !slots(p).includes(x.slot) ||
      used.filter((u) => u.slot === x.slot).length >= 2 ||
      !dateFits(p, x.slot, a.event?.date || '')
    )
      throw Error('Invalid selection')
    used.push(x)
    return newItem(x.id, x.slot, x.reason)
  })
  if (
    slots(p).some(
      (n) =>
        kept.filter((u) => u.slot === n).length < 2 &&
        !kept.some((u) => u.slot === n && byId[u.id].type === '프로젝트'),
    ) &&
    options.some((a) => a.type === '프로젝트') &&
    !list.some((x) => byId[x.id].type === '프로젝트')
  )
    throw Error('Missing project')
  if (!list.length && options.length && slots(p).some((n) => kept.filter((u) => u.slot === n).length < 2))
    throw Error('Empty selection')
  return list
}
export function applyPlan(
  old: RecordData,
  p: Profile,
  items: Entry[],
  method: RecordData['method'],
): RecordData {
  return {
    ...old,
    profile: p,
    items: [...retained(old), ...items].sort((x, y) => x.slot - y.slot),
    achieved: old.achieved.filter((g) => p.goals.includes(g)),
    method,
  }
}
export function cumulative(items: Entry[], periods: number[], skill: string) {
  let total = 0
  return periods.map((n) => {
    for (const x of items)
      if (x.slot === n && x.done && byId[x.id].type === '프로젝트') total += x.scores?.[skill] || 0
    return total
  })
}
export const levelHints = [
  '예제를 따라 코드를 작성해요',
  '작은 기능을 혼자 구현해요',
  '여러 기능을 연결해 서비스를 만들어요',
  '배포하고 성능을 개선한 경험이 있어요',
]
export function stretch(a: Activity, p: Profile) {
  const extra =
    p.level === 0
      ? '먼저 예제를 실행하고 입력값 하나만 바꿔 보세요.'
      : p.level === 1
        ? '핵심 기능 한 가지를 완성한 뒤 예외 상황을 추가하세요.'
        : p.level === 2
          ? '실패 상황에 대한 테스트와 사용 설명서를 더하세요.'
          : '개선 전후를 측정하고 설계 선택의 근거를 기록하세요.'
  return levels[p.level] + ' 단계 · ' + extra
}

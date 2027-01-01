import test from 'node:test'
import assert from 'node:assert/strict'
import { byId, activities, isClosed, goalsFor } from '../lib/catalog'
import {
  applyPlan,
  basicPlan,
  blankProfile,
  cumulative,
  empty,
  newItem,
  profileSchema,
  retained,
  slots,
  verifyPlan,
  type Profile,
} from '../lib/model'
import { generate } from '../lib/gemini'
const p: Profile = {
  ...blankProfile(),
  goals: ['db', 'api', 'server'],
  courses: ['데이터베이스', '객체지향 프로그래밍'],
  dream: '스터디룸 예약 서비스를 만들고 싶어요',
}
test('terms stop at third winter', () => {
  assert.deepEqual(slots(p), [4, 5, 6, 7])
  assert.deepEqual(slots({ ...p, grade: 3, term: 2 }), [10, 11])
  assert.deepEqual(slots({ ...p, term: 2 }), [6, 7, 8, 9])
})
test('validate targets, duplicates and incompatible roles', () => {
  for (const goals of [[], ['api', 'api'], ['deploy', 'team', 'logic', 'api', 'db', 'folio'], ['ui']])
    assert.equal(profileSchema.safeParse({ ...p, goals }).success, false)
  assert.equal(profileSchema.safeParse(p).success, true)
})
test('course and dream lead to concrete, distinct projects', () => {
  const booking = basicPlan(p, []).find((x) => x.id === 'booking')!
  assert.equal(booking.slot, 5)
  assert.match(booking.reason, /데이터베이스/)
  assert.equal(
    basicPlan({ ...p, dream: '핀테크 금융 거래 결제' }, []).find((a) => a.slot === 5)?.id,
    'finance',
  )
  const common: Profile = { ...p, level: 1, dream: '', goals: ['folio'], courses: ['데이터베이스'] }
  assert.notEqual(
    basicPlan(common, []).find((x) => x.slot === 5)?.id,
    basicPlan({ ...common, courses: ['소프트웨어공학'] }, []).find((x) => x.slot === 5)?.id,
  )
})
test('bound and diversify every single-goal plan', () => {
  for (const job of [0, 1] as const)
    for (const level of [0, 1, 2, 3])
      for (const goal of goalsFor(job)) {
        const items = basicPlan({ ...p, goals: [goal], level, job }, [])
        assert(
          items.some((x) => byId[x.id].type === '프로젝트'),
          [job, level, goal].join('/'),
        )
        assert(items.every((x) => !x.confirmed && !x.done && slots(p).includes(x.slot) && x.reason))
        assert.equal(items.length, new Set(items.map((x) => x.id)).size)
        for (const n of slots(p)) assert(items.filter((x) => x.slot === n).length <= 2)
      }
})
test('preserve done and confirmed across job changes', () => {
  const s = empty()
  const keep1 = { ...newItem('chat', 5, 'old'), done: true, note: '내 메모', scores: { 협업: 3 } },
    keep2 = { ...newItem('sql', 4, 'old'), confirmed: true }
  s.items = [keep1, keep2, newItem('booking', 5, 'remove')]
  const front: Profile = { ...p, job: 0, goals: ['ui', 'state'] }
  const result = applyPlan(s, front, basicPlan(front, retained(s)), 'basic')
  assert.deepEqual(retained(result), [keep2, keep1])
  assert(!result.items.some((x) => x.id === 'booking'))
  assert.equal(new Set(result.items.map((x) => x.id)).size, result.items.length)
})
test('scores are replaceable and uncapped', () => {
  const items = [
    { ...newItem('chat', 5, ''), done: true, scores: { 프로그래밍: 4 } },
    { ...newItem('pair', 7, ''), done: true, scores: { 프로그래밍: 3 } },
  ]
  assert.deepEqual(cumulative(items, slots(p), '프로그래밍'), [0, 4, 4, 7])
  items[0].scores.프로그래밍 = 2
  assert.deepEqual(cumulative(items, slots(p), '프로그래밍'), [0, 2, 2, 5])
})
test('exclude closed announcements while keeping existing confirmations', () => {
  const old = byId.sql.event
  try {
    byId.sql.event = {
      deadline: '2020-01-01',
      date: '2020-02-01',
      checked: '2019-12-31',
      organizer: '테스트',
    }
    assert(isClosed(byId.sql))
    assert(!basicPlan(p, []).some((x) => x.id === 'sql'))
    const keep = { ...newItem('sql', 4, ''), confirmed: true }
    assert.deepEqual(retained({ ...empty(), items: [keep] }), [keep])
  } finally {
    byId.sql.event = old
  }
})
test('reject invented IDs, duplicates, wrong roles and wrong slots', () => {
  const valid = { id: 'booking', slot: 5, reason: '방학에 데이터베이스 수업을 적용해요.' }
  for (const raw of [
    [{ ...valid, id: 'unknown' }],
    [valid, valid],
    [{ ...valid, id: 'shop' }],
    [{ ...valid, slot: 10 }],
  ])
    assert.throws(() => verifyPlan(p, [], raw))
  assert.throws(() => verifyPlan(p, [valid], [valid]))
  assert.equal(verifyPlan(p, [], [valid])[0].id, valid.id)
})
test('mock provider receives only profile and eligible options', async (t) => {
  const old = process.env.GEMINI_API_KEY
  process.env.GEMINI_API_KEY = 'test-only'
  t.after(() => {
    if (old) process.env.GEMINI_API_KEY = old
    else delete process.env.GEMINI_API_KEY
  })
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.match(url, /generativelanguage.googleapis.com/)
    assert(!url.includes('test-only'))
    const body = String(init.body)
    assert.match(body, /예약/)
    assert.match(body, /데이터베이스/)
    assert.doesNotMatch(body, /secret-private-note/)
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify([
                  { id: 'booking', slot: 5, reason: '방학에 데이터베이스 수업을 적용해요.' },
                ]),
              },
            ],
          },
        },
      ],
    })
  })
  const withSecret = { ...p, note: 'secret-private-note' }
  const result = await generate(withSecret, [])
  assert.equal(result.length, 1)
  assert.equal(result[0].confirmed, false)
})

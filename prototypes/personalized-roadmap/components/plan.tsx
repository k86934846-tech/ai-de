import { useState } from 'react'
import {
  Bookmark,
  Check,
  ChevronRight,
  ChevronLeft,
  CalendarDays,
  PencilLine,
  ExternalLink,
  Trash2,
  Plus,
  ArrowRight,
  CheckCircle2,
  Target,
  BookOpen,
  Star,
} from 'lucide-react'
import { byId, goals, jobs, kinds, skills, type Activity, levels, isClosed } from '@/lib/catalog'
import {
  slots,
  slotTitle,
  slotDate,
  cumulative,
  iso,
  newItem,
  stretch,
  rank,
  matches,
  dreamWord,
  type Entry,
  type RecordData,
} from '@/lib/model'
import { Badges, Art, Empty } from './common'

type Tools = {
  data: RecordData
  edit: () => void
  save: (patch: Partial<RecordData>, message?: string) => void
  open: (id: string) => void
}
function StateButtons({ x, patch }: { x: Entry; patch: (a: Partial<Entry>) => void }) {
  return (
    <div className="states flex flex-wrap gap-2">
      <button aria-pressed={x.confirmed} onClick={() => patch({ confirmed: !x.confirmed })}>
        <CalendarDays size={15} />
        {x.confirmed ? '확정' : '미확정'}
      </button>
      <button aria-pressed={x.done} onClick={() => patch({ done: !x.done })}>
        <CheckCircle2 size={15} />
        {x.done ? '완료' : '미완료'}
      </button>
    </div>
  )
}
export function Roadmap({ data, edit, save, open }: Tools) {
  const { profile: p, items, achieved } = data
  if (!p)
    return (
      <Empty
        title="나만의 로드맵을 만들어 보세요"
        desc="희망 직무와 목표를 고르면 학기와 방학에 맞춰 활동을 추천해요."
        run={edit}
        action="로드맵 만들기"
      />
    )
  const best = items
    .filter((x) => !x.done && byId[x.id].type === '프로젝트')
    .sort((x, y) => rank(byId[y.id], p) - rank(byId[x.id], p))[0]
  const feature = best && byId[best.id]
  return (
    <>
      <div className="page-head">
        <div>
          <h1>내 로드맵</h1>
          <p>
            {jobs[p.job]} · {p.grade}학년 {p.term}학기부터 · {levels[p.level]}
          </p>
        </div>
        <button className="secondary" onClick={edit}>
          <PencilLine size={17} />
          정보·목표 수정
        </button>
      </div>
      <section className="panel profile-summary">
        <div className="between">
          <h3>
            <Target size={21} color="var(--blue)" /> 나의 목표
          </h3>
          <b>
            {achieved.length} / {p.goals.length} 달성
          </b>
        </div>
        {p.dream && <p className="mt-3">{p.dream}</p>}
        {p.courses.length > 0 && <p className="mt-2 text-sm">수강 과목 · {p.courses.join(', ')}</p>}
        <div className="choices mt-4">
          {p.goals.map((g) => (
            <button
              key={g}
              aria-pressed={achieved.includes(g)}
              onClick={() =>
                save({ achieved: achieved.includes(g) ? achieved.filter((k) => k !== g) : [...achieved, g] })
              }
            >
              <CheckCircle2 size={16} />
              {goals[g]}
            </button>
          ))}
        </div>
      </section>
      <div className="method">
        <span>{data.method === 'ai' ? 'Gemini AI 추천' : '기본 추천'}</span>
        {data.method === 'ai'
          ? 'Gemini가 목록에서 선택한 활동이에요.'
          : 'AI를 사용하지 않고 과목·수준·목표에 따라 구성했어요.'}
      </div>
      {feature && (
        <section className="focus-project panel">
          <Art art={feature.art} />
          <div className="flex-1">
            <b className="blue text-sm">추천 프로젝트 · {slotTitle(best.slot)}</b>
            <h3>{feature.title}</h3>
            <p>
              {data.method === 'ai' ? (
                best.reason
              ) : (
                <>
                  {matches(feature, p).length > 0
                    ? matches(feature, p).slice(0, 2).join('·') + '에서 배운 개념을 적용해요. '
                    : ''}
                  {dreamWord(feature, p)
                    ? '꿈과 연결되는 ‘' + dreamWord(feature, p) + '’ 주제로 시작해 보세요. '
                    : ''}
                  {feature.description}
                </>
              )}
            </p>
            <p className="mt-2">
              <strong>첫 단계</strong>　{feature.first}
            </p>
            <button onClick={() => open(feature.id)} className="text-btn mt-3">
              완료 기준과 추천 이유 보기
              <ChevronRight size={16} />
            </button>
          </div>
        </section>
      )}
      {slots(p).map((n) => (
        <section className="period" key={n}>
          <h3>
            {slotTitle(n)}
            <small>{items.filter((x) => x.slot === n).length} / 2</small>
          </h3>
          <div className="plan-grid">
            {items
              .filter((x) => x.slot === n)
              .map((x) => {
                const a = byId[x.id]
                return (
                  <article className="panel plan-card" key={x.id}>
                    <button onClick={() => open(x.id)} className="flex gap-4 items-center w-full text-left">
                      <Art art={a.art} />
                      <div className="flex-1">
                        <Badges a={a} />
                        <h3>{a.title}</h3>
                      </div>
                      <ChevronRight size={20} />
                    </button>
                    <p>{x.reason}</p>
                    <div className="between flex-wrap gap-3">
                      <StateButtons
                        x={x}
                        patch={(patch) =>
                          save({ items: items.map((y) => (y.id === x.id ? { ...y, ...patch } : y)) })
                        }
                      />
                      <button className="text-btn" onClick={() => open(x.id)}>
                        {x.done && a.type === '프로젝트' && !x.scores
                          ? '자기평가 하기'
                          : x.date || '상세 보기'}
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </article>
                )
              })}
            {!items.some((x) => x.slot === n) && (
              <div className="panel tip">
                이 구간에 배치된 활동이 없어요. 전체 활동에서 직접 선택할 수 있어요.
              </div>
            )}
          </div>
        </section>
      ))}
    </>
  )
}
export function Details({
  id,
  data,
  edit,
  save,
  close,
  favorite,
}: { id: string; close: () => void; favorite: (id: string) => void } & Omit<Tools, 'open'>) {
  const a = byId[id],
    p = data.profile,
    x = data.items.find((x) => x.id === id)
  const [note, setNote] = useState(x?.note || ''),
    [confirm, setConfirm] = useState(false)
  const [scores, setScores] = useState<Record<string, number>>(x?.scores || {})
  const free = p ? slots(p).filter((n) => data.items.filter((x) => x.slot === n).length < 2) : []
  const [slot, choose] = useState(free[0])
  const saved = data.saved.includes(id)
  function patch(changes: Partial<Entry>, message?: string) {
    save({ items: data.items.map((y) => (y.id === id ? { ...y, ...changes } : y)) }, message)
  }
  const source = new URL(a.url)
  return (
    <div className="detail">
      <Art art={a.art} />
      <div className="detail-inner">
        <Badges a={a} />
        <div className="between mt-3 gap-2">
          <h2>{a.title}</h2>
          <button
            className={'circle ' + (saved ? 'marked' : '')}
            aria-label={saved ? '저장 해제' : '활동 저장'}
            aria-pressed={saved}
            onClick={() => favorite(id)}
          >
            <Bookmark size={20} fill={saved ? 'currentColor' : 'none'} />
          </button>
        </div>
        <p>{a.description}</p>
        {x && (
          <div className="mt-4">
            <StateButtons x={x} patch={patch} />
          </div>
        )}
        {x && (
          <div className="why">
            <b>
              {slotTitle(x.slot)} · {x.reason.startsWith('직접') ? '선택한 활동' : '추천 이유'}
            </b>
            <p>{x.reason}</p>
          </div>
        )}
        <h4>첫 단계</h4>
        <p>{a.first}</p>
        {p && <p className="tip mt-1">{stretch(a, p)}</p>}
        <h4>{a.type === '프로젝트' ? '프로젝트 완료 기준' : '활동 결과물'}</h4>
        <p>{a.output}</p>
        <dl>
          <dt>관련 목표</dt>
          <dd>{a.goals.map((g) => goals[g]).join(' · ')}</dd>
          <dt>역량</dt>
          <dd>{a.skills.join(' · ')}</dd>
          <dt>권장 시기</dt>
          <dd>
            {x ? slotTitle(x.slot) : a.type === '프로젝트' ? '방학 중' : '학기 중'} · {a.weeks}주
          </dd>
          <dt>참고 자료</dt>
          <dd>
            <a href={a.url} target="_blank" rel="noreferrer">
              {source.hostname}
              <ExternalLink size={14} />
            </a>
          </dd>
          {a.event && (
            <>
              <dt>공고</dt>
              <dd>
                {a.event.organizer} · {a.event.date} ·{' '}
                {isClosed(a) ? '마감' : a.event.deadline + ' 마감 예정'} ({a.event.checked} 확인)
              </dd>
            </>
          )}
        </dl>
        {x ? (
          <>
            <h4>
              <label htmlFor="eventDate">활동 날짜</label>
            </h4>
            <input
              id="eventDate"
              type="date"
              min="2020-01-01"
              max="2101-12-31"
              value={x.date}
              disabled={!!a.event}
              onChange={(e) => {
                if (e.target.validity.valid) patch({ date: e.target.value })
              }}
            />
            <p className="tip mt-2">날짜를 정하고 활동을 확정하면 캘린더에 표시돼요.</p>
            <h4>
              <label htmlFor="memo">활동 메모</label>
            </h4>
            <textarea
              id="memo"
              maxLength={3000}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="배운 점과 다음에 할 일을 적어 보세요."
            />
            <div className="flex justify-end mt-2">
              <button
                className="secondary"
                disabled={x.note === note}
                onClick={() => patch({ note }, '메모를 저장했어요.')}
              >
                메모 저장
              </button>
            </div>
            {a.type === '프로젝트' && (
              <div className="assessment">
                <h4>프로젝트 자기평가</h4>
                <p className="tip">
                  {x.done
                    ? '이번 프로젝트에서 각 역량을 얼마나 활용했나요?'
                    : '완료를 체크하면 역량별 0~5점을 기록할 수 있어요.'}
                </p>
                {x.done && (
                  <>
                    {a.skills.map((s) => (
                      <div className="between score" key={s}>
                        <strong>{s}</strong>
                        <div className="flex gap-1">
                          {[0, 1, 2, 3, 4, 5].map((v) => (
                            <button
                              key={v}
                              aria-label={s + ' ' + v + '점'}
                              aria-pressed={scores[s] === v}
                              onClick={() => setScores({ ...scores, [s]: v })}
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <button
                      className="primary w-full mt-4"
                      disabled={!a.skills.every((s) => scores[s] !== undefined)}
                      onClick={() => patch({ scores }, '평가를 성장 기록에 반영했어요.')}
                    >
                      {x.scores ? '평가 수정' : '평가 저장'}
                    </button>
                  </>
                )}
              </div>
            )}
            {confirm ? (
              <div className="mt-6">
                <p>로드맵과 캘린더에서 이 활동을 삭제할까요? 메모와 평가도 함께 삭제돼요.</p>
                <div className="actions">
                  <button className="secondary" onClick={() => setConfirm(false)}>
                    취소
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      save({ items: data.items.filter((y) => y.id !== id) }, '활동을 삭제했어요.')
                      close()
                    }}
                  >
                    삭제하기
                  </button>
                </div>
              </div>
            ) : (
              <button className="delete" onClick={() => setConfirm(true)}>
                <Trash2 size={16} />
                로드맵에서 삭제
              </button>
            )}
          </>
        ) : !p ? (
          <button className="primary w-full" onClick={edit}>
            로드맵 만들기
            <ArrowRight size={17} />
          </button>
        ) : free.length && !isClosed(a) ? (
          <div className="flex items-center gap-2">
            <select aria-label="추가할 구간" value={slot} onChange={(e) => choose(Number(e.target.value))}>
              {free.map((n) => (
                <option key={n} value={n}>
                  {slotTitle(n)}
                </option>
              ))}
            </select>
            <button
              className="primary shrink-0"
              onClick={() => {
                save(
                  { items: [...data.items, newItem(id, slot, '직접 선택한 활동이에요. ' + a.first)] },
                  '로드맵에 추가했어요.',
                )
                close()
              }}
            >
              <Plus size={17} />
              로드맵에 추가
            </button>
          </div>
        ) : (
          <p className="tip">
            {isClosed(a)
              ? '마감된 활동이에요.'
              : '모든 구간에 활동이 2개씩 있어요. 기존 활동을 삭제한 후 추가할 수 있어요.'}
          </p>
        )}
      </div>
    </div>
  )
}
export function Calendar({ data, open }: Pick<Tools, 'data' | 'open'>) {
  const events = data.items.filter((x) => x.confirmed && x.date).sort((a, b) => a.date.localeCompare(b.date))
  const [month, setMonth] = useState(() =>
    events.length ? new Date(events[0].date + 'T12:00:00') : new Date(),
  )
  const year = month.getFullYear(),
    m = month.getMonth(),
    first = new Date(year, m, 1),
    num = new Date(year, m + 1, 0).getDate(),
    pad = first.getDay()
  const rows = Math.ceil((num + pad) / 7)
  const jump = (n: number) => setMonth(new Date(year, m + n, 1))
  return (
    <>
      <div className="page-head">
        <div>
          <h1>캘린더</h1>
          <p>날짜가 정해진 확정 활동을 볼 수 있어요.</p>
        </div>
        <button className="secondary" onClick={() => setMonth(new Date())}>
          오늘
        </button>
      </div>
      <div className="panel calendar">
        <div className="flex justify-center items-center gap-4 mb-6">
          <button aria-label="이전 달" onClick={() => jump(-1)}>
            <ChevronLeft />
          </button>
          <h3>
            {year}년 {m + 1}월
          </h3>
          <button aria-label="다음 달" onClick={() => jump(1)}>
            <ChevronRight />
          </button>
        </div>
        <div className="cal-grid">
          {Array.from('일월화수목금토').map((d) => (
            <div key={d} className="day">
              {d}
            </div>
          ))}
          {Array.from({ length: rows * 7 }, (_, i) => {
            const d = i - pad + 1,
              date = iso(new Date(year, m, d))
            return (
              <div className="cell" key={i}>
                {d >= 1 && d <= num && (
                  <>
                    <span className={date === iso(new Date()) ? 'today' : ''}>{d}</span>
                    {events
                      .filter((x) => x.date === date)
                      .map((x) => (
                        <button key={x.id} title={byId[x.id].title} onClick={() => open(x.id)}>
                          {byId[x.id].title}
                        </button>
                      ))}
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <h3 className="mt-7 mb-4">확정 일정</h3>
      {events.length ? (
        events.map((x) => (
          <button className="panel event-line" onClick={() => open(x.id)} key={x.id}>
            <time>{x.date}</time>
            {byId[x.id].title}
            <ChevronRight className="ml-auto" size={16} />
          </button>
        ))
      ) : (
        <p className="tip">아직 일정이 없어요. 내 로드맵에서 활동을 확정하고 날짜를 입력하세요.</p>
      )}
    </>
  )
}
const colors = ['#2866fa', '#8251ec', '#029d84', '#e08619', '#dc4778', '#3895d8']
export function Growth({ data, open }: Pick<Tools, 'data' | 'open'>) {
  const p = data.profile
  const [hidden, toggle] = useState<string[]>([])
  const projects = data.items
    .filter((x) => x.done && byId[x.id].type === '프로젝트')
    .sort((a, b) => a.slot - b.slot)
  const periods = p ? slots(p) : []
  const series = skills
    .map((s, i) => ({ s, color: colors[i], values: cumulative(projects, periods, s) }))
    .filter((line) => projects.some((x) => x.scores?.[line.s] !== undefined))
  const top = Math.max(5, Math.ceil(Math.max(0, ...series.flatMap((x) => x.values)) / 5) * 5)
  const px = (i: number) => 55 + (i / (periods.length - 1)) * 540,
    py = (v: number) => 265 - (235 * v) / top
  return (
    <>
      <div className="page-head">
        <div>
          <h1>성장 기록</h1>
          <p>프로젝트별 자기평가를 학기와 방학 순서로 누적해요. 실제 숙련도를 뜻하지 않아요.</p>
        </div>
      </div>
      {series.length ? (
        <div className="panel growth">
          <h3>역량별 누적 점수</h3>
          <div className="choices my-5">
            {series.map((l) => (
              <button
                key={l.s}
                onClick={() =>
                  toggle(hidden.includes(l.s) ? hidden.filter((s) => s !== l.s) : [...hidden, l.s])
                }
                style={{ opacity: hidden.includes(l.s) ? 0.45 : 1 }}
              >
                <i style={{ background: l.color }} />
                {l.s} {l.values.at(-1)}점
              </button>
            ))}
          </div>
          <svg viewBox="0 0 655 315" role="img" aria-label="학기별 누적 점수">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <g key={i}>
                <path d={'M 44 ' + py((top * i) / 5) + ' h568'} stroke="#e4e8f0" />
                <text x="22" y={py((top * i) / 5) + 5} textAnchor="middle">
                  {(top * i) / 5}
                </text>
              </g>
            ))}
            {periods.map((n, i) => (
              <text key={n} x={px(i)} y={299} textAnchor="middle">
                {slotTitle(n)}
              </text>
            ))}
            {series
              .filter((l) => !hidden.includes(l.s))
              .map((l) => (
                <g key={l.s}>
                  <polyline
                    fill="none"
                    stroke={l.color}
                    strokeWidth="3"
                    points={l.values.map((v, i) => px(i) + ',' + py(v)).join(' ')}
                  />
                  {l.values.map((v, i) => (
                    <circle key={i} cx={px(i)} cy={py(v)} r={5} fill="white" strokeWidth="3" stroke={l.color}>
                      <title>
                        {l.s} {v}점
                      </title>
                    </circle>
                  ))}
                </g>
              ))}
          </svg>
        </div>
      ) : (
        <Empty
          title="첫 프로젝트 평가를 남겨 보세요"
          desc="로드맵에서 프로젝트 완료를 체크하고 상세 화면에서 역량별 점수를 입력하세요."
        />
      )}
      {projects.length > 0 && (
        <>
          <h3 className="mt-7 mb-4">완료한 프로젝트</h3>
          {projects.map((x) => (
            <button key={x.id} className="panel event-line" onClick={() => open(x.id)}>
              <div>
                <strong>{byId[x.id].title}</strong>
                <p className="tip mt-1">
                  {slotTitle(x.slot)} ·{' '}
                  {x.scores
                    ? Object.entries(x.scores)
                        .map(([s, v]) => s + ' ' + v + '점')
                        .join(' · ')
                    : '평가하기'}
                </p>
              </div>
              <ChevronRight className="ml-auto" size={18} />
            </button>
          ))}
        </>
      )}
    </>
  )
}

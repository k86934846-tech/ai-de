import { useEffect, useRef, type ReactNode } from 'react'
import {
  X,
  Bookmark,
  Search,
  ChevronDown,
  SlidersHorizontal,
  Clock3,
  ChartNoAxesColumn,
  ArrowRight,
  Sparkles,
  ChevronRight,
  RotateCcw,
  Check,
  GraduationCap,
} from 'lucide-react'
import { activities, byId, kinds, levels, type Activity, isClosed, jobs } from '@/lib/catalog'
import { rank, type Profile } from '@/lib/model'
import { useState } from 'react'

export function Dialog({
  children,
  close,
  label,
  wide = false,
}: {
  children: ReactNode
  close: () => void
  label: string
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = before
    }
  }, [])
  return (
    <dialog
      aria-label={label}
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        <button aria-label="닫기" className="circle close" onClick={close}>
          <X size={21} />
        </button>
        {children}
      </div>
    </dialog>
  )
}
export function Logo() {
  return (
    <span className="logo">
      <img src="/icon.svg" width="36" height="36" alt="" />
      Ai<span>:</span>de
    </span>
  )
}
export function Badges({ a }: { a: Activity }) {
  return (
    <div className="meta">
      <span className={'kind k' + kinds.indexOf(a.type)}>{a.type}</span>
      <span className="inline-flex items-center gap-1">
        <ChartNoAxesColumn size={15} strokeWidth={2.6} />
        {levels[a.level]}
      </span>
      <i />
      <span className="inline-flex items-center gap-1">
        <Clock3 size={14} />
        {a.weeks}주
      </span>
      {isClosed(a) && <span className="red">마감</span>}
    </div>
  )
}
export function Art({ art }: { art: string }) {
  return (
    <div className={'art ' + art}>
      <img alt="" src={'/art/' + art + '.webp'} />
    </div>
  )
}
export function Empty({
  title,
  desc,
  action,
  run,
}: {
  title: string
  desc: string
  action?: string
  run?: () => void
}) {
  return (
    <div className="panel empty">
      <GraduationCap size={42} color="var(--blue)" />
      <h3>{title}</h3>
      <p>{desc}</p>
      {action && (
        <button className="primary" onClick={run}>
          {action}
          <ArrowRight size={17} />
        </button>
      )}
    </div>
  )
}
export function Hero({ p, run, edit }: { p: Profile | null; run: () => void; edit: () => void }) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow">
          <Sparkles size={16} fill="currentColor" /> AI 맞춤 추천
        </span>
        <h1>
          {p ? (
            <>
              {p.grade}학년 {p.term}학기 <em>{jobs[p.job].split(' ')[0]} 로드맵</em>
            </>
          ) : (
            <>
              나만의 <em>개발자 로드맵</em>
            </>
          )}
        </h1>
        <p>
          {p ? (
            <>
              선택한 목표 {p.goals.length}개와 {levels[p.level]} 수준에 맞춘 활동을 확인해 보세요.
            </>
          ) : (
            <>수강한 전공과목과 목표를 바탕으로 딱 맞는 활동을 추천받아 보세요.</>
          )}
        </p>
        <div className="flex items-center gap-5">
          <button className="primary hero-btn" onClick={run}>
            {p ? '내 로드맵 보기' : '로드맵 만들기'}
            <ArrowRight size={19} />
          </button>
          {p && (
            <button className="text-btn" onClick={edit}>
              정보 수정
            </button>
          )}
        </div>
      </div>
      <div className="hero-art" aria-hidden>
        <svg viewBox="0 0 620 320" fill="none">
          <ellipse
            cx="306"
            cy="170"
            rx="293"
            ry="82"
            transform="rotate(-14 306 170)"
            stroke="white"
            strokeWidth="2"
            strokeDasharray="6 7"
          />
          <path
            d="M82 65 Q83 78 97 79 Q84 80 82 94 Q81 81 67 79 Q80 78 82 65 M519 223 Q520 236 534 237 Q520 238 519 251 Q518 238 504 237 Q518 236 519 223"
            fill="white"
          />
          <circle cx="154" cy="44" r="5" fill="white" />
          <circle cx="571" cy="138" r="5" fill="white" />
          <circle cx="56" cy="208" r="4" fill="#9CB9FF" />
        </svg>
        <img alt="" src="/art/hero.webp" fetchPriority="high" />
      </div>
    </section>
  )
}
type ListProps = {
  view: 'home' | 'all' | 'saved'
  p: Profile | null
  saved: string[]
  favorite: (id: string) => void
  open: (id: string) => void
  showAll: () => void
}
export function Gallery({ view, p, saved, favorite, open, showAll }: ListProps) {
  const [kind, setKind] = useState('전체'),
    [role, setRole] = useState('전체 직무'),
    [q, setQ] = useState('')
  const home = view === 'home',
    favorites = view === 'saved'
  const list = (favorites ? saved.map((id) => byId[id]) : activities.filter((a) => !isClosed(a))).filter(
    (a) =>
      (kind === '전체' || a.type === kind) &&
      (role === '전체 직무' || a.role === 2 || jobs[a.role] === role) &&
      [a.title, ...a.tags, a.description].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  if (p && !favorites)
    list.sort(
      (a, b) =>
        rank(b, p) +
        (b.role === p.job || b.role === 2 ? 15 : 0) -
        (rank(a, p) + (a.role === p.job || a.role === 2 ? 15 : 0)),
    )
  function reset() {
    setKind('전체')
    setRole('전체 직무')
    setQ('')
  }
  return (
    <section className={'gallery ' + (home ? '' : 'standalone')}>
      <div className="between title-row">
        {home ? (
          <>
            <h2>
              <Sparkles className="spark" size={26} color="var(--blue)" fill="var(--blue)" />
              {p ? '나를 위한 추천 활동' : '추천 활동'}
            </h2>
            <button className="linkmore" onClick={showAll}>
              전체 보기
              <ChevronRight size={18} />
            </button>
          </>
        ) : (
          <h1>{favorites ? '저장한 활동' : '전체 활동'}</h1>
        )}
        {!home && (
          <label className="search flex items-center gap-2">
            <Search size={18} />
            <input
              placeholder="활동명, 기술 스택 검색"
              aria-label="활동 검색"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
        )}
      </div>
      <div className="between filters">
        <div className="flex pills">
          {['전체', ...kinds].map((k) => (
            <button
              key={k}
              className={k === kind ? 'selected' : ''}
              aria-pressed={k === kind}
              onClick={() => setKind(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <label className="select-filter">
          <SlidersHorizontal size={16} />
          {role}
          <ChevronDown size={16} />
          <select aria-label="직무 필터" value={role} onChange={(e) => setRole(e.target.value)}>
            {['전체 직무', ...jobs].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      {list.length ? (
        <div className="cards">
          {list.slice(0, home ? 6 : list.length).map((a) => (
            <article className="activity" key={a.id}>
              <button className="open-card" onClick={() => open(a.id)}>
                <Art art={a.art} />
                <div className="card-copy">
                  <Badges a={a} />
                  <h3>{a.title}</h3>
                  <div className="tags">
                    {a.tags.map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </div>
                </div>
              </button>
              <button
                className={'circle save ' + (saved.includes(a.id) ? 'marked' : '')}
                aria-label={a.title + (saved.includes(a.id) ? ' 저장 해제' : ' 저장')}
                aria-pressed={saved.includes(a.id)}
                onClick={() => favorite(a.id)}
              >
                <Bookmark size={19} fill={saved.includes(a.id) ? 'currentColor' : 'none'} />
              </button>
            </article>
          ))}
        </div>
      ) : favorites && !saved.length ? (
        <Empty
          title="저장한 활동이 없어요"
          desc="마음에 드는 활동의 북마크를 눌러 여기에 모아 보세요."
          action="활동 둘러보기"
          run={showAll}
        />
      ) : (
        <div className="panel empty">
          <p>조건에 맞는 활동이 없어요.</p>
          <button className="secondary" onClick={reset}>
            <RotateCcw size={16} />
            필터 초기화
          </button>
        </div>
      )}
    </section>
  )
}

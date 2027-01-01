import { useState, useEffect, useRef, type FormEvent } from 'react'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Plus,
  GraduationCap,
  PanelsTopLeft,
  Server,
  LoaderCircle,
  X,
  Sparkles,
  RotateCcw,
} from 'lucide-react'
import { courses, goals, goalsFor, jobs, levels, type Goal } from '@/lib/catalog'
import { blankProfile, levelHints, profileSchema, type Profile, type RecordData, retained } from '@/lib/model'
import { Logo } from './common'

export async function send(url: string, value: object, method = 'POST') {
  const res = await fetch('/api/' + url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  })
  if (!res.headers.get('content-type')?.includes('application/json')) throw Error('서버에 연결하지 못했어요.')
  const data = await res.json()
  if (!res.ok) throw Object.assign(Error(data.error), { status: res.status })
  return data
}
function useActive() {
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  return active
}
export function Auth({ success }: { success: (data: any) => void }) {
  const [join, setJoin] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const form = new FormData(e.currentTarget)
      const data = await send('account', {
        action: join ? 'register' : 'login',
        name: form.get('name'),
        password: form.get('password'),
      })
      success(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="auth" onSubmit={submit}>
      <Logo />
      <h2>{join ? '회원가입' : '로그인'}</h2>
      <p>수강한 전공과목을 기록하고 나에게 맞는 프로젝트를 추천받으세요.</p>
      <label>
        아이디
        <input
          name="name"
          required
          autoComplete="username"
          minLength={4}
          maxLength={24}
          placeholder="영문, 숫자, 밑줄 4~24자"
        />
      </label>
      <label>
        비밀번호
        <input
          name="password"
          required
          type="password"
          minLength={8}
          maxLength={128}
          autoComplete={join ? 'new-password' : 'current-password'}
          placeholder="8자 이상 입력해 주세요"
        />
      </label>
      {join && (
        <p className="tip">
          실명이나 학번 대신 별도 아이디를 사용해 주세요. 비회원 기록은 이 브라우저에 따로 보관돼요.
        </p>
      )}
      {error && (
        <p className="red" role="alert">
          {error}
        </p>
      )}
      <button disabled={busy} className="primary w-full">
        {busy ? '처리 중…' : join ? '회원가입' : '로그인'}
      </button>
      <div className="flex gap-2 items-center justify-center muted">
        {join ? '이미 계정이 있나요?' : '아직 계정이 없나요?'}
        <button
          type="button"
          className="text-btn"
          onClick={() => {
            setJoin(!join)
            setError('')
          }}
        >
          {join ? '로그인' : '회원가입'}
        </button>
      </div>
    </form>
  )
}
type SetupProps = {
  data: RecordData
  user: string | null
  ai: boolean
  login: () => void
  finish: (p: Profile, result: { items: RecordData['items']; method: RecordData['method'] }) => void
}
export function Setup({ data, user, ai, login, finish }: SetupProps) {
  const active = useActive()
  const [step, setStep] = useState(user ? 0 : 1)
  const [p, set] = useState<Profile>(data.profile || blankProfile())
  const [custom, write] = useState(''),
    [error, err] = useState(''),
    [busy, wait] = useState(false),
    [retry, again] = useState(false)
  const [allowAI, consent] = useState(ai)
  const kept = retained(data)
  function update(patch: Partial<Profile>) {
    set({ ...p, ...patch })
    err('')
    again(false)
  }
  function toggle(course: string) {
    if (p.courses.includes(course)) update({ courses: p.courses.filter((x) => x !== course) })
    else if (p.courses.length >= 30) err('전공과목은 최대 30개까지 입력할 수 있어요.')
    else update({ courses: [...p.courses, course] })
  }
  function add() {
    if (custom.trim() && !p.courses.includes(custom.trim())) toggle(custom.trim())
    write('')
  }
  function target(g: Goal) {
    if (p.goals.includes(g)) update({ goals: p.goals.filter((x) => x !== g) })
    else if (p.goals.length >= 5) err('목표는 최대 5개까지 선택할 수 있어요.')
    else update({ goals: [...p.goals, g] })
  }
  async function next() {
    if (step < 2) {
      if (step === 0 && custom.trim() && !p.courses.includes(custom.trim())) {
        if (p.courses.length === 30) return err('최대 30개까지 입력할 수 있어요.')
        add()
      }
      setStep(step + 1)
      err('')
      return
    }
    if (!profileSchema.safeParse(p).success) return err('목표를 1~5개 선택해 주세요.')
    wait(true)
    err('')
    const payload = { profile: p, kept: kept.map(({ id, slot }) => ({ id, slot })) }
    try {
      const result = await send('plan', { ...payload, basic: !allowAI })
      if (active.current) finish(p, result)
    } catch (e) {
      const failure = e as Error & { status?: number }
      if (allowAI && (!failure.status || [429, 503].includes(failure.status))) {
        if (retry && !data.profile) {
          try {
            const result = await send('plan', { ...payload, basic: true })
            if (active.current) finish(p, result)
            return
          } catch {
            err('기본 추천에 실패했어요. 인터넷 연결을 확인해 주세요.')
            return
          }
        }
        again(true)
        err(
          failure.message +
            (data.profile ? ' 기존 계획은 유지했어요.' : ' 재시도에도 실패하면 기본 추천으로 전환해요.'),
        )
      } else err(failure.message + (data.profile ? ' 기존 계획은 유지했어요.' : ''))
    } finally {
      wait(false)
    }
  }
  const locked = kept.length > 0
  return (
    <div className="setup">
      <div className="steps">
        {[...(user ? [0] : []), 1, 2].map((i) => (
          <span className={step >= i ? 'filled' : ''} key={i} />
        ))}
      </div>
      <div className="step-label">
        {step + (user ? 1 : 0)} / {user ? 3 : 2} 단계
      </div>
      <h2>
        {['어떤 전공과목을 들었나요?', '어떤 개발자가 되고 싶나요?', '어떤 목표를 이루고 싶나요?'][step]}
      </h2>
      <fieldset disabled={busy}>
        {step === 0 ? (
          <>
            <p>수강했던 과목을 선택해 주세요. 지금은 건너뛰어도 괜찮아요.</p>
            <h4>
              전공과목 <span className="blue">{p.courses.length}개 선택</span>
            </h4>
            <div className="choices">
              {[...courses, ...p.courses.filter((c) => !courses.includes(c))].map((c) => (
                <button key={c} aria-pressed={p.courses.includes(c)} onClick={() => toggle(c)}>
                  {p.courses.includes(c) && <Check size={15} />}
                  {c}
                </button>
              ))}
            </div>
            <div className="flex gap-2 mt-5">
              <input
                value={custom}
                onChange={(e) => write(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) add()
                }}
                maxLength={40}
                placeholder="목록에 없는 과목 직접 입력"
                aria-label="전공과목 직접 입력"
              />
              <button className="secondary shrink-0" onClick={add} disabled={!custom.trim()}>
                <Plus size={17} />
                추가
              </button>
            </div>
            <p className="tip mt-4">
              과목 이름만 입력해 주세요. 성적이나 학번은 필요 없어요. 로드맵을 만들면 선택한 과목이 계정에
              저장돼요.
            </p>
          </>
        ) : step === 1 ? (
          <>
            <p>계획을 시작할 학기와 지금까지의 개발 경험을 알려 주세요.</p>
            {!user && (
              <button className="login-nudge" onClick={login}>
                <GraduationCap size={21} />
                로그인하고 수강 과목 반영하기
                <ArrowRight size={17} />
              </button>
            )}
            <h4>시작 학기</h4>
            <div className="grid grid-cols-3 gap-2">
              {(['year', 'grade', 'term'] as const).map((k, i) => (
                <select
                  key={k}
                  aria-label={['연도', '학년', '학기'][i]}
                  value={p[k]}
                  disabled={locked}
                  onChange={(e) => update({ [k]: Number(e.target.value) })}
                >
                  {[
                    i === 0
                      ? [...new Set([p.year, new Date().getFullYear(), new Date().getFullYear() + 1])]
                      : i === 1
                        ? [1, 2, 3]
                        : [1, 2],
                  ]
                    .flat()
                    .map((n) => (
                      <option key={n} value={n}>
                        {n}
                        {['년', '학년', '학기'][i]}
                      </option>
                    ))}
                </select>
              ))}
            </div>
            {locked && (
              <p className="tip mt-2">확정·완료 활동의 일정을 보존하기 위해 시작 학기는 유지해요.</p>
            )}
            <h4>희망 직무</h4>
            <div className="grid grid-cols-2 gap-2 roles">
              {jobs.map((j, i) => (
                <button
                  key={j}
                  aria-pressed={p.job === i}
                  onClick={() => {
                    if (i !== p.job)
                      update({ job: i as 0 | 1, goals: p.goals.filter((g) => goalsFor(i).includes(g)) })
                  }}
                >
                  {i === 0 ? <PanelsTopLeft size={21} /> : <Server size={21} />} {j}
                </button>
              ))}
            </div>
            <h4>현재 개발 수준</h4>
            <div className="choices levels">
              {levels.map((l, i) => (
                <button key={l} aria-pressed={p.level === i} onClick={() => update({ level: i })}>
                  {l}
                </button>
              ))}
            </div>
            <p className="tip mt-2">{levelHints[p.level]}</p>
          </>
        ) : (
          <>
            <p>{jobs[p.job]}로 성장하기 위한 목표를 1~5개 선택해 주세요.</p>
            <h4>
              역량 목표 <span className="blue">{p.goals.length} / 5</span>
            </h4>
            <div className="choices">
              {goalsFor(p.job).map((g) => (
                <button key={g} aria-pressed={p.goals.includes(g)} onClick={() => target(g)}>
                  {p.goals.includes(g) && <Check size={15} />}
                  {goals[g]}
                </button>
              ))}
            </div>
            <h4>
              <label htmlFor="dream">
                나의 꿈이나 만들고 싶은 서비스 <small>선택</small>
              </label>
            </h4>
            <textarea
              id="dream"
              rows={2}
              value={p.dream}
              maxLength={140}
              onChange={(e) => update({ dream: e.target.value })}
              placeholder="예) 학교에서 쓸 수 있는 스터디룸 예약 서비스를 만들고 싶어요."
            />
            {ai ? (
              <>
                <label className="flex gap-2 items-center mt-4 font-semibold">
                  <input
                    type="checkbox"
                    checked={allowAI}
                    onChange={() => {
                      consent(!allowAI)
                      err('')
                      again(false)
                    }}
                  />
                  Gemini AI 추천 사용
                </label>
                <p className="tip mt-1">
                  학년·학기, 직무, 과목, 수준, 목표와 꿈을 Google에 보내요. 무료 등급에서는 제품 개선에 사용될
                  수 있어요. 개인정보는 적지 마세요.
                </p>
              </>
            ) : (
              <p className="tip mt-3">
                현재 기본 추천 모드예요. Gemini 연결 전에는 과목·수준·목표와 관심 키워드에 따라 목록에서
                활동을 골라요.
              </p>
            )}
            {data.profile && (
              <p className="tip mt-2">
                확정·완료 활동 {kept.length}개를 유지하고 나머지 활동과 메모는 새 추천으로 교체해요.
              </p>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="red mt-4">
            {error}
          </p>
        )}
        <div className="actions">
          {step > (user ? 0 : 1) && (
            <button
              className="secondary"
              onClick={() => {
                setStep(step - 1)
                err('')
                again(false)
              }}
            >
              <ArrowLeft size={16} />
              이전
            </button>
          )}
          <button className="primary flex-1" onClick={next}>
            {busy ? (
              <>
                <LoaderCircle className="animate-spin" size={18} />
                활동을 찾고 있어요
              </>
            ) : step < 2 ? (
              <>
                다음
                <ArrowRight size={17} />
              </>
            ) : retry ? (
              <>
                <RotateCcw size={17} />
                다시 시도
              </>
            ) : (
              <>
                <Sparkles size={17} />
                {data.profile ? '다시 추천받기' : '로드맵 만들기'}
              </>
            )}
          </button>
        </div>
      </fieldset>
    </div>
  )
}

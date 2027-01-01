'use client'
import { useEffect, useRef, useState } from 'react'
import {
  House,
  Map,
  CalendarDays,
  ChartNoAxesCombined,
  Bookmark,
  UserRound,
  ChevronDown,
  LogOut,
  GraduationCap,
  Trash2,
  ArrowLeft,
  Check,
} from 'lucide-react'
import { Auth, Setup, send } from '@/components/setup'
import { Dialog, Logo, Gallery, Hero } from '@/components/common'
import { Calendar, Details, Growth, Roadmap } from '@/components/plan'
import { applyPlan, empty, stateSchema, type RecordData } from '@/lib/model'
const nav = [
  ['home', '홈', House],
  ['plan', '내 로드맵', Map],
  ['calendar', '캘린더', CalendarDays],
  ['growth', '성장 기록', ChartNoAxesCombined],
] as const
type Page = (typeof nav)[number][0] | 'all' | 'saved'
const key = 'aide-guest-v1'
function guest() {
  const data = stateSchema.safeParse(JSON.parse(localStorage.getItem(key) || 'null'))
  return data.success ? data.data : empty()
}
export default function App() {
  const [view, show] = useState<Page>('home'),
    [modal, dialog] = useState(''),
    [user, setUser] = useState<string | null>(null)
  const [data, set] = useState<RecordData>(empty),
    [toast, notify] = useState(''),
    [ready, start] = useState(false),
    [ai, enable] = useState(false),
    [error, issue] = useState('')
  const version = useRef(0),
    queue = useRef(Promise.resolve()),
    blocked = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  function flash(text: string) {
    clearTimeout(timer.current)
    notify(text)
    timer.current = setTimeout(() => notify(''), 2400)
  }
  function load(account: { name: string | null; record?: RecordData; version?: number }) {
    version.current = account.version || 0
    setUser(account.name)
    set(account.record || guest())
    blocked.current = false
    issue('')
  }
  useEffect(() => {
    let active = true
    fetch('/api/account', { cache: 'no-store' })
      .then((r) => r.json())
      .then((r) => {
        if (active) {
          load(r)
          enable(r.ai)
          start(true)
        }
      })
      .catch(() => {
        if (active) issue('기록을 불러오지 못했어요. 브라우저 저장 권한과 연결을 확인하고 새로고침해 주세요.')
      })
    function route() {
      const v = location.hash.slice(1)
      show((['all', 'saved', ...nav.map(([x]) => x)].includes(v) ? v : 'home') as Page)
      dialog('')
      window.scrollTo({ top: 0 })
    }
    route()
    window.addEventListener('hashchange', route)
    return () => {
      active = false
      window.removeEventListener('hashchange', route)
    }
  }, [])
  function go(next: Page) {
    dialog('')
    show(next)
    window.scrollTo({ top: 0 })
    if (location.hash !== '#' + next) history.pushState(null, '', '#' + next)
  }
  function save(patch: Partial<RecordData>, message?: string) {
    if (!ready || blocked.current) return
    const record = { ...data, ...patch }
    if (!user) {
      try {
        localStorage.setItem(key, JSON.stringify(record))
      } catch {
        issue('기록을 저장할 수 없어요. 브라우저 저장 공간을 확인해 주세요.')
        return
      }
      if (message) flash(message)
    } else {
      queue.current = queue.current.then(async () => {
        if (blocked.current) return
        try {
          const r = await send('record', { name: user, version: version.current, record }, 'PUT')
          version.current = r.version
          if (message) flash(message)
        } catch (e) {
          blocked.current = true
          issue('저장 실패 · ' + (e as Error).message)
        }
      })
    }
    set(record)
  }
  async function leave(action: 'logout' | 'delete') {
    try {
      await queue.current
      const result = await send('account', { action })
      load(result)
      go('home')
      flash(action === 'logout' ? '로그아웃했어요.' : '계정을 삭제했어요.')
    } catch (e) {
      issue((e as Error).message)
    }
  }
  useEffect(() => {
    if (modal) notify('')
  }, [modal])
  const close = () => dialog(''),
    edit = () => dialog('setup'),
    login = () => dialog('auth'),
    open = (id: string) => dialog('item:' + id)
  function favorite(id: string) {
    const was = data.saved.includes(id)
    save(
      { saved: was ? data.saved.filter((v) => v !== id) : [id, ...data.saved] },
      was ? '저장한 활동에서 제외했어요.' : '활동을 저장했어요.',
    )
  }
  const tools = { data, edit, save, open }
  return (
    <>
      <header>
        <div className="wrap head">
          <button className="shrink-0" aria-label="Ai:de 홈" onClick={() => go('home')}>
            <Logo />
          </button>
          <nav>
            {nav.map(([v, name, Icon]) => (
              <button
                key={v}
                aria-current={view === v || (v === 'home' && view === 'all') ? 'page' : undefined}
                onClick={() => go(v)}
              >
                <Icon size={19} />
                {name}
              </button>
            ))}
          </nav>
          <div className="right-nav">
            <button
              className={'saved-nav ' + (view === 'saved' ? 'blue' : '')}
              title="저장한 활동"
              aria-label="저장한 활동"
              onClick={() => go('saved')}
            >
              <Bookmark size={21} fill={view === 'saved' ? 'currentColor' : 'none'} />
              <span>저장한 활동</span>
            </button>
            <i />
            <button
              className={user ? 'user' : 'login'}
              disabled={!ready}
              onClick={user ? () => dialog('account') : login}
            >
              <UserRound size={17} />
              <span>{user || '로그인'}</span>
              {user && <ChevronDown size={15} />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {error && (
          <div className="error" role="alert">
            {error}
            <button onClick={() => location.reload()}>새로고침</button>
          </div>
        )}
        {view === 'home' && (
          <Hero p={data.profile} run={() => (data.profile ? go('plan') : edit())} edit={edit} />
        )}
        {view === 'all' && (
          <button className="back" onClick={() => go('home')}>
            <ArrowLeft size={17} />
            홈으로
          </button>
        )}
        {(view === 'home' || view === 'saved' || view === 'all') && (
          <Gallery
            key={view}
            view={view}
            p={data.profile}
            saved={data.saved}
            favorite={favorite}
            open={open}
            showAll={() => go('all')}
          />
        )}
        {view === 'plan' && <Roadmap {...tools} />}
        {view === 'calendar' && <Calendar {...tools} />}
        {view === 'growth' && <Growth {...tools} />}
      </main>
      <footer className="wrap">
        Ai:de <span>경기대학교 컴퓨터공학부 진로 로드맵</span>
      </footer>
      {modal && (
        <Dialog
          key={modal}
          close={close}
          label={
            modal === 'auth'
              ? '로그인과 회원가입'
              : modal === 'setup'
                ? '로드맵 설정'
                : modal.startsWith('item:')
                  ? '활동 상세'
                  : '내 계정'
          }
          wide={modal === 'setup' || modal.startsWith('item:')}
        >
          {modal === 'auth' && (
            <Auth
              success={(r) => {
                load(r)
                go('home')
                if (!r.record.profile) edit()
                else flash('다시 만나 반가워요.')
              }}
            />
          )}
          {modal === 'account' && (
            <div className="account">
              <h2>{user} 님</h2>
              <p className="mb-5">로드맵과 학습 기록을 계정에 저장하고 있어요.</p>
              <button onClick={edit}>
                <GraduationCap size={20} />
                수강 과목·진로 정보 관리
              </button>
              <button onClick={() => leave('logout')}>
                <LogOut size={19} />
                로그아웃
              </button>
              <button className="red" onClick={() => dialog('remove')}>
                <Trash2 size={17} />
                계정 삭제
              </button>
            </div>
          )}
          {modal === 'remove' && (
            <div>
              <h2>계정을 삭제할까요?</h2>
              <p>계정에 저장한 수강 과목, 목표, 로드맵과 성장 기록이 모두 삭제돼요. 되돌릴 수 없어요.</p>
              <div className="actions">
                <button className="secondary" onClick={close}>
                  취소
                </button>
                <button className="danger" onClick={() => leave('delete')}>
                  계정 영구 삭제
                </button>
              </div>
            </div>
          )}
          {modal === 'setup' && (
            <Setup
              data={data}
              user={user}
              ai={ai}
              login={login}
              finish={(p, r) => {
                save(applyPlan(data, p, r.items, r.method))
                go('plan')
              }}
            />
          )}
          {modal.startsWith('item:') && (
            <Details {...tools} id={modal.slice(5)} favorite={favorite} close={close} />
          )}
          {(toast || error) && (
            <div className="dialog-toast" role="status">
              {error || toast}
            </div>
          )}
        </Dialog>
      )}
      {!modal && toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
    </>
  )
}

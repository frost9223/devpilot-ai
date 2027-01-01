import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  CircleDot,
  FolderGit2,
  GitPullRequest,
  GraduationCap,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  PanelLeft,
  Plus,
  ScanSearch,
  Search,
  Settings,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import {
  loadProgress,
  request,
  Dialog,
  empty,
  storageKey,
  type Progress,
  type Issue,
  type Report,
} from './core'
import { Challenges, Lesson, Banner, Guide, lessons } from './Learn'
import { History, Editor, Queue, SearchIssues, Detail } from './Issues'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import './styles.css'

const pages = {
  overview: { name: 'Overview', icon: LayoutDashboard },
  issues: { name: 'Issues', icon: CircleDot },
  investigations: { name: 'Investigations', icon: ScanSearch },
  drafts: { name: 'PR drafts', icon: GitPullRequest },
  challenges: { name: 'Copilot challenges', icon: GraduationCap },
  guide: { name: 'Workspace guide', icon: BookOpen },
}
type Page = keyof typeof pages
type Popup = 'search' | 'start' | 'settings' | 'erase' | null
function currentPath() {
  return window.location.hash.slice(2) || 'overview'
}
function App() {
  const [issues, setIssues] = useState<Issue[]>([])
  const [progress, setProgress] = useState(loadProgress)
  const [path, setPath] = useState(currentPath)
  const [popup, setPopup] = useState<Popup>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [menu, setMenu] = useState(false)
  const [error, setError] = useState('')
  const [temporary, setTemporary] = useState(false)
  const [busy, setBusy] = useState(false)
  // Any result begun before a workspace reset belongs to the erased session.
  const workspaceGeneration = useRef(0)
  const renderGeneration = workspaceGeneration.current
  const [slug, id] = path.split('/')
  const page: Page = Object.hasOwn(pages, slug) ? (slug as Page) : 'overview'
  const number = Number(id)
  const selected = issues.find((i) => i.number === number)
  const saved = progress.runs.find((r) => r.number === number)?.report
  const draft = progress.drafts[number]
  const close = () => setPopup(null)
  function go(url: string) {
    setMenu(false)
    close()
    location.hash = '/' + url
  }

  useEffect(() => {
    request<Issue[]>('issues', false)
      .then(setIssues)
      .catch(() =>
        setError(
          'Could not load the issue lab. Check that the local Python server is running, then refresh.',
        ),
      )
    function route() {
      setPath(currentPath())
      setMenu(false)
      close()
      window.scrollTo(0, 0)
    }
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setMenu(false)
        setPopup('search')
      }
      if (e.key === 'Escape') setMenu(false)
    }
    window.addEventListener('hashchange', route)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('hashchange', route)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(progress))
    } catch {
      setTemporary(true)
    }
  }, [progress])
  useEffect(() => {
    document.title = pages[page].name + ' · DevPilot AI'
  }, [page])

  function record(previous: Progress, n: number, report: Report) {
    return {
      ...previous,
      runs: [
        { number: n, date: Date.now(), report },
        ...previous.runs.filter((r) => r.number !== n),
      ],
    }
  }
  async function run(i: Issue) {
    const generation = workspaceGeneration.current
    setBusy(true)
    setError('')
    close()
    try {
      const report = await request<Report>('investigate/' + i.number)
      if (generation !== workspaceGeneration.current) return
      setProgress((p) => record(p, i.number, report))
      go('investigations/' + i.number)
    } catch {
      if (generation === workspaceGeneration.current)
        setError('Investigation failed. Check the local Python server and try again.')
    } finally {
      if (generation === workspaceGeneration.current) setBusy(false)
    }
  }

  function nav(keys: Page[]) {
    return keys.map((key) => {
      const { name, icon: Icon } = pages[key]
      const count =
        key === 'issues'
          ? issues.length
          : key === 'drafts'
            ? Object.keys(progress.drafts).length
            : 0
      return (
        <a
          key={key}
          href={'#/' + key}
          className={'navlink row ' + (key === page ? 'active' : '')}
          onClick={() => setMenu(false)}
          aria-current={key === page ? 'page' : undefined}
        >
          <Icon />
          {name}
          {count > 0 && <span className="badge">{count}</span>}
        </a>
      )
    })
  }
  function content() {
    if (!issues.length)
      return (
        !error && (
          <div className="empty">
            <LoaderCircle className="spin" aria-label="Loading issues" />
          </div>
        )
      )
    const queue = (
      <Queue issues={issues} progress={progress} go={go} run={run} full={page === 'issues'} />
    )
    const start = (
      <button className="btn primary new" onClick={() => setPopup('start')}>
        <Plus />
        New investigation
      </button>
    )
    if (page === 'guide') return <Guide />
    if (page === 'challenges')
      return lessons[number - 1] ? (
        <Lesson
          key={number}
          number={number}
          progress={progress}
          editInstruction={(cartInstruction) => setProgress((p) => ({ ...p, cartInstruction }))}
          saveReport={(report) => {
            if (renderGeneration === workspaceGeneration.current)
              setProgress((p) => record(p, lessons[number - 1].issue, report))
          }}
          solve={() =>
            setProgress((p) => ({ ...p, solved: Array.from(new Set([...p.solved, number])) }))
          }
          checked={({ server, protocol, tools, report, issue }) => {
            if (renderGeneration === workspaceGeneration.current)
              setProgress((p) => ({
                ...record(p, issue.number, report),
                connection: { server, protocol, tools },
              }))
          }}
        />
      ) : (
        <Challenges progress={progress} />
      )
    if ((page === 'issues' || page === 'investigations') && selected)
      return (
        <Detail
          issue={selected}
          report={saved}
          draft={draft}
          go={go}
          run={run}
          createDraft={() => {
            if (!saved) return
            setProgress((p) => ({
              ...p,
              drafts: { ...p.drafts, [number]: { title: saved.prTitle, body: saved.prBody } },
            }))
            go('drafts/' + number)
          }}
        />
      )
    if (page === 'drafts' && draft)
      return (
        <Editor
          number={number}
          draft={draft}
          save={(d) => setProgress((p) => ({ ...p, drafts: { ...p.drafts, [number]: d } }))}
        />
      )
    if (page === 'investigations' || page === 'drafts')
      return (
        <History
          drafting={page === 'drafts'}
          issues={issues}
          go={go}
          drafts={progress.drafts}
          runs={progress.runs}
        />
      )
    return (
      <div className="stack">
        <div className="titleRow">
          <h1>{pages[page].name}</h1>
          {start}
        </div>
        {page === 'overview' && <Banner progress={progress} />}
        {queue}
      </div>
    )
  }
  return (
    <div className={'app ' + (collapsed ? 'collapsed ' : '') + (menu ? 'opened' : '')}>
      {menu && (
        <button className="backdrop" aria-label="Close navigation" onClick={() => setMenu(false)} />
      )}
      <aside>
        <a className="brand row" href="#/overview" onClick={() => setMenu(false)}>
          <img src="/mark.svg" alt="" />
          <span>
            DevPilot <b>AI</b>
          </span>
        </a>
        <nav aria-label="Main">
          <h3>Workspace</h3>
          {nav(['overview', 'issues', 'investigations', 'drafts'])}
          <h3>Learn</h3>
          {nav(['challenges', 'guide'])}
        </nav>
        <div className="sideFoot">
          <a className="progress" href="#/challenges" onClick={() => setMenu(false)}>
            <div className="row">
              <Trophy />
              Learning progress <ChevronRight />
            </div>
            <div className="track">
              {lessons.map((l, idx) => (
                <i key={l.issue} className={progress.solved.includes(idx + 1) ? 'done' : ''} />
              ))}
            </div>
            <small>{progress.solved.length} of 3 challenges complete</small>
          </a>
          <button
            className="navlink row"
            onClick={() => {
              setMenu(false)
              setPopup('settings')
            }}
          >
            <Settings />
            Settings
          </button>
        </div>
      </aside>
      <div className="shell">
        <header>
          <div className="row crumb">
            <button
              className="icon desktop"
              onClick={() => setCollapsed(!collapsed)}
              aria-label="Toggle sidebar"
            >
              <PanelLeft />
            </button>
            <button
              className="icon mobile"
              onClick={() => setMenu(true)}
              aria-label="Show navigation"
            >
              <Menu />
            </button>
            <span className="separator" />
            <a className="row" href="#/overview">
              <FolderGit2 />
              checkout-demo
            </a>
            <ChevronRight />
            <a href={'#/' + page}>{pages[page].name}</a>
            {id && (
              <>
                <ChevronRight />
                <span>
                  {page === 'challenges' ? 'Lesson ' : '#'}
                  {id}
                </span>
              </>
            )}
          </div>
          <div className="row helpers">
            <button
              className="searchTrigger row"
              aria-label="Search issues"
              onClick={() => setPopup('search')}
            >
              <Search />
              <span>Search issues…</span>
              <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
            </button>
            <div className="local row" title="Local practice data. No GitHub writes.">
              <i />
              Local mode
            </div>
          </div>
        </header>
        <main>
          {temporary && (
            <div className="error">
              Browser storage unavailable. Changes will be lost on refresh.
            </div>
          )}
          {error && (
            <div className="error row apart" role="alert">
              {error}
              {issues.length ? (
                <button className="icon" onClick={() => setError('')} aria-label="Dismiss">
                  <X />
                </button>
              ) : (
                <button className="btn sm" onClick={() => location.reload()}>
                  Retry
                </button>
              )}
            </div>
          )}
          {content()}
        </main>
      </div>
      {(popup === 'search' || popup === 'start') && (
        <Dialog title={popup === 'start' ? 'New investigation' : 'Search issues'} close={close}>
          <SearchIssues issues={issues} go={go} run={run} start={popup === 'start'} />
        </Dialog>
      )}
      {popup === 'settings' && (
        <Dialog title="Workspace settings" close={close}>
          <p>
            DevPilot stores reports, drafts, prompt edits and practice progress in this browser. It
            runs Python checks on the local checkout-demo examples.
          </p>
          <button className="choice row" onClick={() => go('guide')}>
            <BookOpen />
            Workspace guide
            <ArrowRight />
          </button>
          <hr />
          <h3>Local data</h3>
          <p>
            {progress.runs.length} investigations · {Object.keys(progress.drafts).length} drafts ·{' '}
            {progress.solved.length} lessons completed
          </p>
          <button className="btn red" onClick={() => setPopup('erase')}>
            <Trash2 />
            Reset workspace
          </button>
        </Dialog>
      )}
      {popup === 'erase' && (
        <Dialog title="Erase local progress?" close={close}>
          <p>
            This permanently removes saved drafts, reports, prompt edits and challenge progress from
            this browser. Source files stay unchanged.
          </p>
          <div className="row">
            <button
              className="btn red"
              onClick={() => {
                workspaceGeneration.current++
                setProgress(empty)
                setBusy(false)
                setError('')
                go('overview')
              }}
            >
              Erase local data
            </button>
            <button className="btn" onClick={close}>
              Cancel
            </button>
          </div>
        </Dialog>
      )}
      {busy && (
        <div className="busy row" role="status">
          <LoaderCircle className="spin" />
          Running local checks…
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

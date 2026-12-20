import { Experiment } from './Experiment'
import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  CircleX,
  CodeXml,
  Download,
  FileCode2,
  FlaskConical,
  GitPullRequest,
  ListFilter,
  Play,
  RotateCw,
  Search,
  Sparkles,
  SquareTerminal,
} from 'lucide-react'
import {
  type Issue,
  type Progress,
  type Report,
  type Draft,
  type Run,
  CopyButton,
  saveText,
  CopilotIcon,
} from './core'

export function Priority({ level }: { level: Issue['priority'] }) {
  return (
    <span className={'priority ' + level}>
      <i aria-hidden="true">
        <b />
        <b />
        <b />
      </i>
      {level}
    </span>
  )
}
export function SearchIssues({
  issues,
  go,
  run,
  start,
}: {
  issues: Issue[]
  go: (path: string) => void
  run: (issue: Issue) => void
  start: boolean
}) {
  const [q, setQ] = useState('')
  const match = issues.filter((i) =>
    ('#' + i.number + ' ' + i.title + ' ' + i.body + ' ' + i.path)
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  )
  function select(i: Issue) {
    if (start) run(i)
    else go('issues/' + i.number)
  }
  return (
    <>
      <p>
        {start
          ? 'Select a local issue to reproduce the bug and test the proposed fix.'
          : 'Search the local lab by title, description, issue number or file.'}
      </p>
      <label className="input row">
        <Search />
        <input
          autoFocus
          autoComplete="off"
          aria-label="Search lab"
          placeholder="Search issues…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && match.length) select(match[0])
          }}
        />
      </label>
      <div className="choices">
        {match.map((i) => (
          <button className="choice row" key={i.number} onClick={() => select(i)}>
            <CircleDot className="green" />
            <span className="mono muted">#{i.number}</span>
            {i.title}
            <ArrowRight />
          </button>
        ))}
        {!match.length && <p>No matching issues. Try another search.</p>}
      </div>
    </>
  )
}

export function Queue({
  issues,
  progress,
  go,
  run,
  full,
}: {
  issues: Issue[]
  progress: Progress
  go: (path: string) => void
  run: (i: Issue) => void
  full: boolean
}) {
  const [filter, setFilter] = useState('All priorities')
  const rows = issues.filter((i) => filter === 'All priorities' || i.priority === filter)
  return (
    <section className="panel queue">
      <div className="panelhead row apart">
        <h2 className="row">
          {full ? 'All issues' : 'Issue queue'}
          <span className="badge">{rows.length}</span>
        </h2>
        <label className="btn sm filter">
          <ListFilter />
          {filter}
          <ChevronDown />
          <select
            aria-label="Filter by priority"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {['All priorities', 'High', 'Medium', 'Low'].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="tr th">
        <span>Issue</span>
        <span>Priority</span>
        <span>Status</span>
        <span>Action</span>
      </div>
      {rows.map((i) => {
        const ready = progress.runs.some((r) => r.number === i.number)
        const draft = progress.drafts[i.number]
        return (
          <div key={i.number} className="tr">
            <a className="issueName row" href={'#/issues/' + i.number}>
              <CircleDot />
              <span>
                {i.title}
                <small>
                  #{i.number} <b>·</b> {i.path.split('/').at(-1)}
                </small>
              </span>
            </a>
            <Priority level={i.priority} />
            <span className={'pill ' + (draft ? 'blue' : ready ? 'purple' : 'green')}>
              <i />
              {draft ? 'PR drafted' : ready ? 'Analyzed' : 'Open'}
            </span>
            {ready ? (
              <button className="btn sm action" onClick={() => go('investigations/' + i.number)}>
                <ArrowUpRight />
                View report
              </button>
            ) : (
              <button className="btn sm action" onClick={() => run(i)}>
                <Sparkles />
                Investigate
              </button>
            )}
          </div>
        )
      })}
    </section>
  )
}

function TestResults({ report }: { report: Report }) {
  const before = report.tests.filter((t) => t.before).length,
    after = report.tests.filter((t) => t.after).length
  return (
    <section className="panel spaced">
      <div className="row apart wrap">
        <h2 className="row">
          <FlaskConical />
          Test results
        </h2>
        <span className="row results">
          <span>
            {before}/{report.tests.length} original
          </span>
          <ArrowRight />
          <strong className={after === report.tests.length ? 'green' : 'red'}>
            {after}/{report.tests.length} patched
          </strong>
        </span>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Test case</th>
              <th>Expected</th>
              <th>Original</th>
              <th>Patched</th>
            </tr>
          </thead>
          <tbody>
            {report.tests.map((t) => (
              <tr key={t.name}>
                <td>{t.name}</td>
                <td>{t.expected}</td>
                <td>
                  <span className={'row ' + (t.before ? 'green' : 'red')}>
                    {t.before ? (
                      <CheckCircle2 aria-label="Passed" />
                    ) : (
                      <CircleX aria-label="Failed" />
                    )}
                    {t.actualBefore}
                  </span>
                </td>
                <td>
                  <span className={'row ' + (t.after ? 'green' : 'red')}>
                    {t.after ? (
                      <CheckCircle2 aria-label="Passed" />
                    ) : (
                      <CircleX aria-label="Failed" />
                    )}
                    {t.actualAfter}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
function Patch({ report, number }: { report: Report; number: number }) {
  return (
    <section className="panel patch">
      <div className="panelhead row apart wrap">
        <h2 className="row">
          <CodeXml />
          Proposed patch
        </h2>
        <div className="row">
          <CopyButton value={report.diff} label="Copy patch" compact />
          <button
            className="btn sm"
            onClick={() => saveText('issue-' + number + '.patch', report.diff)}
          >
            <Download />
            Download patch
          </button>
        </div>
      </div>
      <pre>
        <code>
          {report.diff
            .trimEnd()
            .split('\n')
            .map((line, idx) => (
              <span
                key={idx}
                className={
                  idx <= 2 ? 'note' : line[0] === '+' ? 'add' : line[0] === '-' ? 'del' : ''
                }
              >
                {line + '\n'}
              </span>
            ))}
        </code>
      </pre>
    </section>
  )
}

export function Detail({
  issue,
  report,
  run,
  draft,
  go,
  createDraft,
}: {
  issue: Issue
  report?: Report
  run: (issue: Issue) => void
  draft?: Draft
  go: (page: string) => void
  createDraft: () => void
}) {
  return (
    <div className="stack">
      <div className="titleRow wrap">
        <h1>{issue.title}</h1>
        {report ? (
          <button className="btn" onClick={() => run(issue)}>
            <RotateCw />
            Run again
          </button>
        ) : (
          <button className="btn primary" onClick={() => run(issue)}>
            <Play />
            Run investigation
          </button>
        )}
      </div>
      <section className="panel spaced">
        <div className="row wrap meta">
          <span className="row">
            <CircleDot className="green" />
            Issue #{issue.number}
          </span>
          <Priority level={issue.priority} />
          <span className="row muted">
            <FileCode2 />
            {issue.path}
          </span>
        </div>
        <p>{issue.body}</p>
        {report && (
          <>
            <hr />
            <h2>Root cause</h2>
            <p>{report.cause}</p>
            <h3>Proposed change</h3>
            <p>{report.plan[1]}</p>
          </>
        )}
      </section>
      {report && (
        <>
          <TestResults report={report} />
          <Patch report={report} number={issue.number} />
          <div className="row apart wrap">
            <span className="muted">Local checks only. The original files are unchanged.</span>
            {draft ? (
              <button className="btn primary" onClick={() => go('drafts/' + issue.number)}>
                <GitPullRequest />
                Open PR draft
              </button>
            ) : (
              <button
                className="btn primary"
                disabled={!report.tests.every((t) => t.after)}
                onClick={createDraft}
              >
                <GitPullRequest />
                Prepare PR draft
              </button>
            )}
          </div>
          <Experiment key={issue.number} number={issue.number} />
        </>
      )}
      <section className="panel spaced hint">
        <h2 className="row">
          <CopilotIcon />
          Try it in Copilot
        </h2>
        {issue.number === 125 ? (
          <p>
            Open Challenge 2 to write a prompt and compare two replies in GitHub Copilot on your
            phone.
          </p>
        ) : (
          <>
            {' '}
            <p>
              With the local MCP server enabled, run this in VS Code Chat. Compare Copilot’s
              explanation with the test results.
            </p>
            <div className="command row apart">
              <code>/investigate {issue.number}</code>
              <CopyButton
                compact
                value={'/investigate ' + issue.number}
                label="Copy Copilot command"
              />
            </div>
          </>
        )}
        <button
          className="link"
          onClick={() =>
            go('challenges/' + (issue.number === 125 ? 2 : issue.number === 118 ? 3 : 1))
          }
        >
          {issue.number === 121 ? 'MCP setup' : 'Open related challenge'} <ArrowRight />
        </button>
      </section>
    </div>
  )
}

export function History({
  runs,
  issues,
  drafts,
  drafting,
  go,
}: {
  runs: Run[]
  issues: Issue[]
  drafts: Progress['drafts']
  drafting: boolean
  go: (p: string) => void
}) {
  const entries = runs.filter((r) => !drafting || drafts[r.number])
  return (
    <div className="stack">
      <div className="titleRow">
        <h1>{drafting ? 'PR drafts' : 'Investigations'}</h1>
        <button className="btn" onClick={() => go('issues')}>
          Browse issues <ArrowRight />
        </button>
      </div>
      {entries.length > 0 ? (
        <section className="panel">
          <div className="panelhead">
            <h2>{drafting ? 'Saved on this device' : 'Latest run per issue'}</h2>
          </div>
          {entries.map((r) => (
            <button
              key={r.number}
              className="choice row item"
              onClick={() => go((drafting ? 'drafts/' : 'investigations/') + r.number)}
            >
              {drafting ? <GitPullRequest /> : <SquareTerminal />}
              <span>
                {drafting
                  ? drafts[r.number].title
                  : issues.find((i) => i.number === r.number)?.title}
                <small>
                  #{r.number} · {drafting ? 'Local draft' : new Date(r.date).toLocaleString()}
                </small>
              </span>
              {!drafting && (
                <span className="pill green">
                  {r.report.tests.filter((t) => t.after).length}/{r.report.tests.length} passed
                </span>
              )}
              <ArrowRight />
            </button>
          ))}
        </section>
      ) : (
        <section className="panel empty">
          {drafting ? <GitPullRequest /> : <SquareTerminal />}
          <h2>{drafting ? 'No PR drafts yet' : 'No investigations yet'}</h2>
          <p>
            {drafting
              ? 'After you review a passing fix, prepare a local pull request draft.'
              : 'Run a local investigation to compare the original code with a proposed fix.'}
          </p>
          <button className="btn primary" onClick={() => go('issues/128')}>
            Explore issue #128 <ArrowRight />
          </button>
        </section>
      )}
    </div>
  )
}

export function Editor({
  draft,
  number,
  save,
}: {
  draft: Draft
  number: number
  save: (d: Draft) => void
}) {
  const content = '# ' + draft.title + '\n\n' + draft.body + '\n'
  return (
    <div className="stack">
      <div className="titleRow wrap">
        <h1>
          PR draft <span className="muted">#{number}</span>
        </h1>
        <div className="row">
          <CopyButton value={content} label="Copy markdown" />
          <button
            className="btn primary"
            onClick={() => saveText('draft-' + number + '.md', content)}
          >
            <Download />
            Export
          </button>
        </div>
      </div>
      <section className="panel spaced form">
        <label>
          Pull request title
          <input value={draft.title} onChange={(e) => save({ ...draft, title: e.target.value })} />
        </label>
        <label>
          Description
          <textarea
            rows={17}
            value={draft.body}
            onChange={(e) => save({ ...draft, body: e.target.value })}
          />
        </label>
        <div className="row apart wrap">
          <span className="muted">Autosaved in this browser. Nothing is sent to GitHub.</span>
          <a href={'#/investigations/' + number} className="link">
            Review investigation <ArrowRight />
          </a>
        </div>
      </section>
    </div>
  )
}

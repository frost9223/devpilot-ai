import { PromptPractice } from './PromptPractice'
import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  LoaderCircle,
  Play,
  Plug,
  SlidersHorizontal,
  Workflow,
} from 'lucide-react'
import {
  type Progress,
  type Evidence,
  type Report,
  type Issue,
  request,
  CopilotIcon,
  CopyButton,
} from './core'

export const lessons = [
  {
    title: 'Connect Copilot with MCP',
    tagline: 'Give Copilot the tools to investigate issues and test fixes in your local workspace.',
    icon: Plug,
    issue: 128,
    command: '/investigate 128',
    task: 'Use the Model Context Protocol (MCP) to inspect the checkout bug. Check the server’s response here before trying the same tools in VS Code.',
    instructions: [
      'Start the local check below. It launches python -m devpilot_mcp and asks which tools the server provides.',
      'Inspect the report for issue #128. Compare the original and patched totals with the expected price.',
      'For Copilot practice, open this folder in VS Code with the Python environment active. Run “MCP: List Servers”, start devpilot-lab and look for all three tools in Chat. Run the prompt below. Expand the tool calls and compare them with the local result.',
    ],
    question: 'Why does the $80 order come out to $60 with a $10 coupon?',
    options: [
      'The order includes two items.',
      'The return statement subtracts the coupon a second time.',
      'The minimum charge is $60.',
    ],
    answer: 1,
    why: 'The total was already discounted. Returning max(0, total) preserves the minimum and makes this order $70.',
  },
  {
    title: 'Customize your Copilot prompt',
    tagline: 'Turn a vague cart report into a precise comparison of product lines and units.',
    icon: SlidersHorizontal,
    issue: 125,
    command: '/investigate 125',
    task: 'Use a reusable prompt file to change how Copilot explains the cart count. Check its reasoning against the executable example.',
    instructions: [
      'Investigate #125 in DevPilot. Compare the count of distinct products with the total number of units.',
      'In VS Code Chat, run the prompt below. Save the response, then open .github/prompts/investigate.prompt.md.',
      'Add “Show one row per cart line and explain the difference between lines and units.” Run the same prompt in a new chat and compare the evidence.',
    ],
    question: 'For two mugs and three notebooks, which report matches the intended behavior?',
    options: [
      '2 product lines, 5 units. Show 5 on the badge.',
      '2 product lines, 5 units. Show 2 on the badge.',
      '5 product lines, 2 units. Show 5 on the badge.',
    ],
    answer: 0,
    why: 'The badge represents units, so it must sum the quantities instead of counting the rows.',
  },
  {
    title: 'Hand off to a review agent',
    tagline: 'Pair a triage agent with an independent reviewer to verify a shipping fix.',
    icon: Workflow,
    issue: 118,
    command: '/verify-fix 118',
    task: 'Practice a handoff between DevPilot Triage and DevPilot Verifier. Look for a boundary case that would disprove the proposed fix.',
    instructions: [
      'Predict the shipping fees for $49.99, $50 and $50.01 when free shipping starts at $50. Compare them with the test results for #118.',
      'In VS Code Chat, run /investigate 118 with DevPilot Triage. Choose “Verify the candidate” or run the verifier prompt below.',
      'Read the verifier’s verdict. Check the inequality in the proposed diff yourself and name one extra order value to test.',
    ],
    question: 'Which fees should the reviewer expect at $49.99, $50 and $50.01 in that order?',
    options: ['$5, $5, $0', '$0, $0, $0', '$5, $0, $0'],
    answer: 2,
    why: 'A $50 order qualifies. The test one cent below the threshold confirms shipping still applies there.',
  },
]

export function Banner({ progress }: { progress: Progress }) {
  const current = lessons.findIndex((_, idx) => !progress.solved.includes(idx + 1))
  const ready = current < 0
  return (
    <section className="banner">
      <div className="bannerBody">
        <div className="overline row">
          <CopilotIcon />
          Copilot challenge
          <span /> {ready ? '3 of 3 complete' : current + 1 + ' of 3'}
        </div>
        <h2>{ready ? 'Local practice complete' : lessons[current].title}</h2>
        <p>
          {ready
            ? 'Review your results, revisit a prompt or try the same tools in VS Code.'
            : lessons[current].tagline}
        </p>
        <a className="btn primary" href={ready ? '#/challenges' : '#/challenges/' + (current + 1)}>
          {ready ? 'Review challenges' : 'Start challenge'}
          <ArrowRight />
        </a>
      </div>
    </section>
  )
}

export function Challenges({ progress }: { progress: Progress }) {
  return (
    <div className="stack">
      <h1>Copilot challenges</h1>
      <Banner progress={progress} />
      <section className="panel">
        <div className="panelhead row apart">
          <h2>Local practice</h2>
          <span className="muted">{progress.solved.length} of 3 complete</span>
        </div>
        {lessons.map((l, idx) => (
          <a className="choice row item" key={idx} href={'#/challenges/' + (idx + 1)}>
            <l.icon />
            <span>
              {idx + 1}. {l.title}
              <small>{l.tagline}</small>
            </span>
            {progress.solved.includes(idx + 1) && (
              <CheckCircle2 aria-label="Complete" className="green" />
            )}
            <ChevronRight />
          </a>
        ))}
      </section>
      <p className="muted">
        These exercises track your local practice. Official GitHub Skills progress is recorded
        separately in GitHub’s course repositories.
      </p>
    </div>
  )
}

interface Response extends Evidence {
  issue: Issue
  report: Report
}
interface Props {
  number: number
  progress: Progress
  solve: () => void
  checked: (data: Response) => void
  editInstruction: (instruction: string) => void
  saveReport: (report: Report) => void
}
export function Lesson({ number, progress, solve, checked, editInstruction, saveReport }: Props) {
  const lesson = lessons[number - 1]
  const [answer, setAnswer] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const connection = progress.connection
  const finished = progress.solved.includes(number)
  const report = progress.runs.find((r) => r.number === lesson.issue)?.report
  const unlocked = Boolean(report && (number !== 1 || connection))
  async function check() {
    setError('')
    setRunning(true)
    try {
      checked(await request<Response>('mcp/check'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'MCP check failed. Try again.')
    } finally {
      setRunning(false)
    }
  }
  const desktopTask = (
    <section className="panel spaced">
      <h2 className="row">
        <lesson.icon />
        Your task
      </h2>
      <p>{lesson.task}</p>
      <ol>
        {lesson.instructions.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <div className="row wrap">
        {number === 1 && (
          <button className="btn primary" onClick={check} disabled={running}>
            {running ? <LoaderCircle className="spin" /> : <Play />}
            {running ? 'Calling MCP tools…' : connection ? 'Run MCP check again' : 'Run MCP check'}
          </button>
        )}
        {number !== 2 && (number !== 1 || connection) && (
          <a
            className={'btn ' + (number !== 1 ? 'primary' : '')}
            href={'#/' + (report ? 'investigations/' : 'issues/') + lesson.issue}
          >
            {report ? 'View report' : 'Open issue'} #{lesson.issue}
            <ArrowRight />
          </a>
        )}
      </div>
      {error && (
        <p className="red" role="alert">
          {error}
        </p>
      )}
      {number === 1 && connection && report && (
        <div className="notice">
          <h3 className="row green">
            <CheckCircle2 />
            Local MCP check passed
          </h3>
          <p>
            {connection.server} · protocol {connection.protocol}
          </p>
          <code>{connection.tools.join(' → ')}</code>
          <p>{report.summary}</p>
          <small>
            This verifies the local server. Check Copilot’s connection separately in VS Code.
          </small>
        </div>
      )}
      <hr />
      <h3 className="row">
        <CopilotIcon />
        VS Code Chat
      </h3>
      <div className="command row apart">
        <code>{lesson.command}</code>
        <CopyButton compact label="Copy prompt" value={lesson.command} />
      </div>
      <small>
        Optional for local practice. Copilot sends your prompt and selected context to its service.
        See docs/copilot-lab.md for setup.
      </small>
    </section>
  )
  return (
    <div className="stack">
      <div>
        <span className="eyebrow">Local challenge {number} of 3</span>
        <h1>{lesson.title}</h1>
      </div>
      {number === 2 ? (
        <>
          <PromptPractice
            instruction={progress.cartInstruction}
            edit={editInstruction}
            report={report}
            record={saveReport}
          />
          <details className="panel desktopTips">
            <summary>Optional VS Code instructions</summary>
            {desktopTask}
          </details>
        </>
      ) : (
        desktopTask
      )}
      <section className="panel spaced">
        <h2 className="row">
          <CircleHelp />
          Knowledge check
        </h2>
        {!unlocked ? (
          <p>
            {number === 1
              ? 'Run the local MCP check'
              : number === 2
                ? 'Run the cart test'
                : 'Run the investigation for #' + lesson.issue}{' '}
            to unlock this question.
          </p>
        ) : (
          <>
            <p>{lesson.question}</p>
            <div className="answers">
              {lesson.options.map((option, idx) => (
                <button
                  key={idx}
                  disabled={finished}
                  className={
                    'btn answer ' +
                    (finished && lesson.answer === idx
                      ? 'correct'
                      : answer === idx
                        ? 'incorrect'
                        : '')
                  }
                  onClick={() => {
                    setAnswer(idx)
                    if (idx === lesson.answer) solve()
                  }}
                >
                  {option}
                  {finished && lesson.answer === idx && <Check />}
                </button>
              ))}
            </div>
            {finished ? (
              <div role="status">
                <p className="green">Local challenge complete. {lesson.why}</p>
                <a
                  className="btn primary"
                  href={number === 3 ? '#/challenges' : '#/challenges/' + (number + 1)}
                >
                  {number === 3 ? 'View progress' : 'Next challenge'}
                  <ChevronRight />
                </a>
              </div>
            ) : (
              answer !== null && (
                <p role="alert" className="red">
                  Check the original and patched results again. Which behavior changed?
                </p>
              )
            )}
          </>
        )}
      </section>
    </div>
  )
}

export function Guide() {
  return (
    <div className="stack">
      <h1>Workspace guide</h1>
      <section className="panel spaced">
        <h2 className="row">
          <BookOpen />
          From issue to PR draft
        </h2>
        <p>
          DevPilot is a local practice workspace. The checkout-demo project contains four
          deliberately faulty Python functions. Each has a prepared candidate fix and four
          executable checks.
        </p>
        <ol>
          <li>
            Choose an issue in the{' '}
            <a className="link" href="#/issues">
              queue
            </a>
            . Read its report and predict the failure.
          </li>
          <li>
            Run an investigation. Python executes the same examples against the original function
            and its candidate. Read the diff and check both results.
          </li>
          <li>
            Download the patch or prepare an editable pull request draft. Exporting it saves
            Markdown without submitting a pull request.
          </li>
        </ol>
        <a className="btn primary" href="#/issues/128">
          Explore issue #128 <ArrowRight />
        </a>
      </section>
      <section className="panel spaced">
        <h2 className="row">
          <CopilotIcon />
          Where Copilot fits
        </h2>
        <p>
          The dashboard replays curated cases locally. Diagnoses and patches are supplied examples.
          No model runs in your browser. To ask a model to investigate, select DevPilot Triage or
          DevPilot Verifier in VS Code with GitHub Copilot enabled.
        </p>
        <p>
          Start the{' '}
          <a className="link" href="#/challenges/1">
            first challenge
          </a>{' '}
          to check the MCP connection. The project includes setup instructions in
          docs/copilot-lab.md. You can complete all local quizzes without signing in.
        </p>
      </section>
      <section className="panel spaced">
        <h2>Local data</h2>
        <p>
          Reports, drafts and quiz results stay in this browser. The dashboard runs local code and
          never contacts GitHub. Use Settings to erase saved progress on this device.
        </p>
      </section>
    </div>
  )
}

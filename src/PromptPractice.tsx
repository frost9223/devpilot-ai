import { useState } from 'react'
import { ArrowRight, CheckCircle2, Download, ExternalLink, Play, Plus } from 'lucide-react'
import { CopyButton, Dialog, request, saveText, type Report } from './core'

const starter =
  'My cart contains 2 mugs and 3 notebooks. The badge should count every item. In Python, quantities = [2, 3] and cart_count returns len(quantities). Why does the badge show 2? Suggest the smallest fix.'
const example =
  'Show a table with one row per product and its quantity. Explain the difference between product lines and total units.'
const testRequest = 'Give me one test that fails before the fix and passes after it.'

function PromptActions({ text, label }: { text: string; label: string }) {
  const [manual, setManual] = useState(false)
  return (
    <div className="row wrap promptActions">
      <CopyButton value={text} label={label} onBlocked={() => setManual(true)} />
      {manual && (
        <Dialog title="Copy by hand" close={() => setManual(false)}>
          <p>Press and hold the text, choose Select All if needed, then tap Copy.</p>
          <textarea
            aria-label="Full prompt"
            readOnly
            rows={8}
            value={text}
            onFocus={(event) => event.currentTarget.select()}
          />
          <button className="link" onClick={() => setManual(false)}>
            Done
          </button>
        </Dialog>
      )}
      <a
        className="link"
        href="https://github.com/copilot"
        target="_blank"
        rel="noopener noreferrer"
      >
        Open Copilot <ExternalLink />
      </a>
    </div>
  )
}

interface Props {
  instruction?: string
  edit: (value: string) => void
  report?: Report
  record: (report: Report) => void
}

export function PromptPractice({ instruction = example, edit, report, record }: Props) {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const custom = starter + '\n\n' + instruction.trim()
  const hasTest = instruction.includes(testRequest)
  const first = report?.tests[0]
  async function compare() {
    setPending(true)
    setFailed(false)
    try {
      record(await request<Report>('investigate/125'))
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }
  return (
    <>
      <section className="panel spaced practice">
        <h2 className="row">
          <span>1</span>Try the starter prompt
        </h2>
        <p>
          Copy this cart example. Open GitHub Copilot, sign in if asked, then paste and send it in a
          new chat.
        </p>
        <div className="sample">{starter}</div>
        <PromptActions text={starter} label="Copy starter" />
        <small>
          Only send text you want to share with GitHub. You can also practice here without sending
          anything.
        </small>
      </section>
      <section className="panel spaced practice">
        <h2 className="row">
          <span>2</span>Customize the reply
        </h2>
        <p>
          Keep the cart facts the same. Edit the instruction below or tap <b>Add a test</b> to ask
          for proof that the fix works.
        </p>
        <label>
          Your instruction
          <textarea rows={4} value={instruction} onChange={(e) => edit(e.target.value)} />
        </label>
        <div className="row wrap">
          <button
            className="btn"
            disabled={hasTest}
            onClick={() => edit([instruction.trim(), testRequest].filter(Boolean).join(' '))}
          >
            {hasTest ? <CheckCircle2 /> : <Plus />}
            {hasTest ? 'Test added' : 'Add a test'}
          </button>
          <button className="link" onClick={() => edit(example)} disabled={instruction === example}>
            Reset example
          </button>
        </div>
        {instruction.trim() ? (
          <>
            <details>
              <summary>Full custom prompt</summary>
              <div className="sample">{custom}</div>
              <button
                className="link"
                onClick={() =>
                  saveText(
                    'cart-review.prompt.md',
                    '---\ndescription: Review a cart count discrepancy\n---\n\n' + custom + '\n',
                  )
                }
              >
                <Download />
                Save VS Code prompt file
              </button>
            </details>
            <PromptActions text={custom} label="Copy custom prompt" />
            <small>
              Paste the full prompt in a fresh Copilot chat. This keeps the first answer from
              influencing the second. Your instruction stays in this browser until you share it.
            </small>
          </>
        ) : (
          <p>Type an instruction to add to the starter.</p>
        )}
      </section>
      <section className="panel spaced practice">
        <h2 className="row">
          <span>3</span>Compare the answers
        </h2>
        <p>
          Which reply makes the count easier to verify? Check the proposed fix against the local
          Python example for issue #125.
        </p>
        <div className="row wrap">
          <button className="btn primary" disabled={pending} onClick={compare}>
            <Play />
            {pending ? 'Testing…' : report ? 'Run cart test again' : 'Run cart test'}
          </button>
          <a href={report ? '#/investigations/125' : '#/issues/125'} className="link">
            {report ? 'View report' : 'Open issue'} #125 <ArrowRight />
          </a>
        </div>
        {failed && (
          <p className="red" role="alert">
            The local cart test could not run. Please try again.
          </p>
        )}
        {first && (
          <div className="notice" role="status">
            <h3>Cart badge · {first.name}</h3>
            <p>
              Original <b>{first.actualBefore}</b> · Patched <b>{first.actualAfter}</b> · Expected{' '}
              <b>{first.expected}</b>
            </p>
            <small>
              {report?.cause} {report?.plan[1]}
            </small>
          </div>
        )}
      </section>
    </>
  )
}

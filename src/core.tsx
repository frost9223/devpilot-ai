import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Copy, X } from 'lucide-react'

export interface Issue {
  number: number
  title: string
  body: string
  path: string
  priority: 'High' | 'Medium' | 'Low'
  label: 'bug' | 'improvement'
}
export interface Report {
  summary: string
  cause: string
  plan: string[]
  path: string
  diff: string
  tests: {
    name: string
    before: boolean
    after: boolean
    expected: string
    actualBefore: string
    actualAfter: string
  }[]
  prTitle: string
  prBody: string
}
export interface Run {
  number: number
  date: number
  report: Report
}
export interface Draft {
  title: string
  body: string
}
export interface Evidence {
  server: string
  protocol: string
  tools: string[]
}
export interface Progress {
  runs: Run[]
  drafts: Record<number, Draft>
  solved: number[]
  cartInstruction?: string
  connection?: Evidence
  epoch?: string
}
export const empty: Progress = { runs: [], drafts: {}, solved: [] }
export const storageKey = 'devpilot.workspace.1'

export function readProgress(): Progress {
  const raw = localStorage.getItem(storageKey)
  try {
    const data = JSON.parse(raw || 'null')
    if (Array.isArray(data?.runs) && data.drafts && Array.isArray(data.solved)) return data
  } catch {
    // Invalid saved data is not a usable workspace.
  }
  return empty
}
export function loadProgress(): Progress {
  try {
    return readProgress()
  } catch {
    /* Allow temporary sessions without storage access. */
  }
  return empty
}
export async function request<T>(path: string, post = true): Promise<T> {
  const res = await fetch('/api/' + path, {
    method: post ? 'POST' : 'GET',
    signal: AbortSignal.timeout(25000),
  })
  if (!res.ok)
    throw new Error(
      (await res.json().catch(() => null))?.detail || 'Could not reach the local lab.',
    )
  return res.json()
}

export function saveText(name: string, text: string) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function CopyButton({
  value,
  label = 'Copy',
  compact,
  onBlocked,
}: {
  value: string
  label?: string
  compact?: boolean
  onBlocked?: () => void
}) {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 2000)
    return () => clearTimeout(timer)
  }, [status])
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setStatus('Copied')
    } catch {
      onBlocked?.()
      setStatus('Select text to copy')
    }
  }
  return (
    <button
      type="button"
      className={compact && status !== 'Select text to copy' ? 'icon' : 'btn sm'}
      onClick={copy}
      title={status || label}
      aria-label={status || label}
    >
      {status === 'Copied' ? <Check /> : <Copy />}
      {(!compact || status === 'Select text to copy') && (status || label)}
    </button>
  )
}

export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <div className="row apart">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}

export function CopilotIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="3" width="7.8" height="7.2" rx="2.7" transform="rotate(-10 7.9 6.6)" />
      <rect x="12.2" y="3" width="7.8" height="7.2" rx="2.7" transform="rotate(10 16.1 6.6)" />
      <path d="M4.7 9Q3 10.4 3.5 17Q12 24 20.5 17Q21 10 19.3 9M3 11q-4 4 0 6m18-6q4 4 0 6M9 13v3m6-3v3" />
    </svg>
  )
}

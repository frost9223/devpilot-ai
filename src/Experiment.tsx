import { useState, type FormEvent } from 'react'
import { Play, TestTube2 } from 'lucide-react'

const inputs: Record<number, string[]> = {
  128: ['Order subtotal ($)', '80.00', 'Coupon ($)', '10.00'],
  125: ['Quantities, separated by commas', '2, 3'],
  121: ['Products, separated by commas', 'Travel Mug, Cup', 'Search query', 'mug'],
  118: ['Order subtotal ($)', '50.00'],
}
interface Comparison {
  actualBefore: string
  actualAfter: string
}

export function Experiment({ number }: { number: number }) {
  const [label, initial, otherLabel, otherInitial] = inputs[number]
  const [first, setFirst] = useState(initial)
  const [second, setSecond] = useState(otherInitial || '')
  const [result, setResult] = useState<Comparison>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function compare(e: FormEvent) {
    e.preventDefault()
    setPending(true)
    setError('')
    setResult(undefined)
    try {
      const response = await fetch('/api/probe/' + number, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ first, second }),
        signal: AbortSignal.timeout(10000),
      })
      const data = await response.json()
      if (response.ok) setResult(data)
      else
        setError(typeof data.detail === 'string' ? data.detail : 'Check the values and try again.')
    } catch {
      setError('Could not reach the local server. Try again.')
    } finally {
      setPending(false)
    }
  }
  return (
    <form className="panel spaced form experiment" onSubmit={compare}>
      <h2 className="row">
        <TestTube2 />
        Try your own case
      </h2>
      <p>Predict the result, then run the same input through both versions of the function.</p>
      <div className="row wrap">
        <label>
          {label}
          <input
            disabled={pending}
            maxLength={500}
            value={first}
            onChange={(e) => {
              setFirst(e.target.value)
              setResult(undefined)
            }}
          />
        </label>
        {otherLabel && (
          <label>
            {otherLabel}
            <input
              disabled={pending}
              maxLength={60}
              value={second}
              onChange={(e) => {
                setSecond(e.target.value)
                setResult(undefined)
              }}
            />
          </label>
        )}
        <button className="btn" disabled={pending}>
          <Play />
          Compare results
        </button>
      </div>
      {error && (
        <p role="alert" className="red">
          {error}
        </p>
      )}
      {result && (
        <div className="row wrap probe" role="status">
          <div>
            Original <strong>{result.actualBefore}</strong>
          </div>
          <div>
            Patched <strong>{result.actualAfter}</strong>
          </div>
        </div>
      )}
    </form>
  )
}

import { FormEvent, useState } from 'react'
import { connectFinnhub, disconnectFinnhub, quoteSourceLabel, useLiveQuotes } from './liveQuotes'

/** Settings panel 01: connect a personal Finnhub key for live quotes, or keep the demo prices. */
export function MarketDataSettings({ apiConnected, setApiConnected }: { apiConnected: boolean; setApiConnected: (connected: boolean) => void }) {
  const live = useLiveQuotes()
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true); setNotice('')
    const result = await connectFinnhub(draft)
    setBusy(false)
    if (result.error) { setNotice(result.error); return }
    setDraft('')
    setApiConnected(true)
    setNotice('Key verified. Prices for supported tickers now refresh every minute.')
  }

  const remove = () => {
    disconnectFinnhub()
    setNotice('Key removed from this browser. Back to fixed demo prices.')
  }

  return (
    <section className="panel settings-section">
      <div className="settings-title">
        <span className="settings-index">01</span>
        <div><h2>Live market data</h2><p>Paste your free Finnhub API key to swap the demo prices for real quotes on the supported tickers. The key is stored only in this browser and sent only to Finnhub. Get one at finnhub.io.</p></div>
        <span className={live.connected ? 'status-pill verified' : 'status-pill'}>{live.connected ? 'Live' : 'Demo prices'}</span>
      </div>
      {!live.connected && (
        <form className="settings-form" id="finnhub-key-form" onSubmit={save}>
          <label>Provider<input value="Finnhub" readOnly /></label>
          <label>API key<input type="password" autoComplete="off" spellCheck={false} value={draft} onChange={event => setDraft(event.target.value)} placeholder="Paste your Finnhub key" required /></label>
        </form>
      )}
      <div className="settings-actions">
        <p>{notice || live.error || `Quotes: ${quoteSourceLabel()} · Virtual money only`}</p>
        <div className="button-pair">
          <button className="secondary-button" type="button" onClick={() => setApiConnected(!apiConnected)}>{apiConnected ? 'Hide demo scanner' : 'Show demo scanner'}</button>
          {live.connected
            ? <button className="danger-button" type="button" onClick={remove}>Remove key</button>
            : <button className="primary-button compact" type="submit" form="finnhub-key-form" disabled={busy || !draft.trim()}>{busy ? 'Checking…' : 'Save and test key'}</button>}
        </div>
      </div>
    </section>
  )
}

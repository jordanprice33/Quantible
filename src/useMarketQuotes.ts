import { useEffect, useState } from 'react'
import { DEMO_QUOTES } from './trading'
export type MarketQuote = { price: number; timestamp: string }
export type MarketQuotes = Record<string, MarketQuote>
const symbols = Object.keys(DEMO_QUOTES)
const endpoint = '/api/market-quotes'
// Only the in-browser view is updated. Remote quotes are never written to private cloud storage.
export function useMarketQuotes(enabled: boolean) {
  const [quotes, setQuotes] = useState<MarketQuotes>({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [lastFetchedAt, setLastFetchedAt] = useState('')
  useEffect(() => {
    if (!enabled) return
    let active = true
    const refresh = async () => {
      setLoading(true)
      try {
        const response = await fetch(endpoint, { cache: 'no-store' })
        const data = await response.json() as { error?: string; prices?: MarketQuotes }
        if (!response.ok || !data.prices) throw new Error(data.error || `Market data HTTP ${response.status}`)
        if (!active) return
        const next: MarketQuotes = {}
        for (const symbol of symbols) {
          const candidate = data.prices[symbol]
          const timestamp = candidate && Date.parse(candidate.timestamp)
          if (candidate && Number.isFinite(candidate.price) && candidate.price > 0 && Number.isFinite(timestamp) && timestamp <= Date.now() + 300000) next[symbol] = candidate
        }
        setQuotes(next); setLastFetchedAt(new Date().toISOString()); setError('')
      } catch (reason) {
        if (active) { setQuotes({}); setError(reason instanceof Error ? reason.message : 'Could not fetch market quotes.') }
      } finally { if (active) setLoading(false) }
    }
    void refresh()
    const timer = window.setInterval(() => { void refresh() }, 60000)
    return () => { active = false; window.clearInterval(timer) }
  }, [enabled])
  return { quotes: enabled ? quotes : {}, error, loading, lastFetchedAt, refreshIntervalSeconds: 60 }
}
export function isFreshMarketQuote(quote: MarketQuote | undefined, now = Date.now()): quote is MarketQuote {
  if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) return false
  const age = now - Date.parse(quote.timestamp)
  return Number.isFinite(age) && age >= -300000 && age <= 5 * 60000
}

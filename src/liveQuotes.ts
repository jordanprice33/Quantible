/** Optional live stock quotes from Finnhub (https://finnhub.io), using each user's own free API key.
 * The key is saved only in this browser (localStorage) and is sent only to finnhub.io; it never goes to Supabase.
 * Live prices overwrite DEMO_QUOTES[ticker].price, so trades, equity and P&L all use the price shown on screen.
 * Removing the key restores the fixed demo prices.
 */
import { useSyncExternalStore } from 'react'
import { DEMO_QUOTES } from './trading'

const KEY_STORAGE = 'quantible-finnhub-key'
// 6 supported tickers once a minute = 6 requests/minute, well under Finnhub's free limit of 60.
const REFRESH_MS = 60_000
const DEMO_PRICES: Record<string, number> = Object.fromEntries(Object.entries(DEMO_QUOTES).map(([ticker, quote]) => [ticker, quote.price]))

export type LiveQuote = { price: number; change: number; changePercent: number; time: number }
export type LiveState = { connected: boolean; quotes: Record<string, LiveQuote>; updatedAt: number | null; error: string }

let state: LiveState = { connected: false, quotes: {}, updatedAt: null, error: '' }
let timer: number | undefined
let activeKey = ''
const listeners = new Set<() => void>()

function setState(patch: Partial<LiveState>) {
  state = { ...state, ...patch }
  listeners.forEach(listener => listener())
}

function savedKey(): string {
  try { return localStorage.getItem(KEY_STORAGE) ?? '' } catch { return '' }
}

async function fetchQuote(symbol: string, key: string): Promise<LiveQuote> {
  const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(key)}`
  let response: Response
  try { response = await fetch(url) } catch { throw new Error('Could not reach Finnhub. Check your connection.') }
  if (response.status === 401 || response.status === 403) throw new Error('Finnhub rejected this API key.')
  if (response.status === 429) throw new Error('Finnhub rate limit reached. Prices will retry next minute.')
  if (!response.ok) throw new Error(`Finnhub returned HTTP ${response.status}.`)
  const body = await response.json() as { c?: number; d?: number | null; dp?: number | null; t?: number }
  const price = Number(body.c)
  if (!Number.isFinite(price) || price <= 0) throw new Error(`Finnhub has no quote for ${symbol}.`)
  return { price, change: Number(body.d) || 0, changePercent: Number(body.dp) || 0, time: (Number(body.t) || 0) * 1000 }
}

async function refresh(key: string) {
  const symbols = Object.keys(DEMO_QUOTES)
  const results = await Promise.allSettled(symbols.map(symbol => fetchQuote(symbol, key)))
  if (key !== activeKey) return // The key was removed or replaced while the requests were running.
  const quotes = { ...state.quotes }
  let error = ''
  results.forEach((result, index) => {
    const symbol = symbols[index]
    if (result.status === 'fulfilled') {
      quotes[symbol] = result.value
      DEMO_QUOTES[symbol].price = result.value.price
    } else if (!error) {
      error = result.reason instanceof Error ? result.reason.message : 'A live quote request failed.'
    }
  })
  const anyFresh = results.some(result => result.status === 'fulfilled')
  setState({ quotes, error, updatedAt: anyFresh ? Date.now() : state.updatedAt })
}

function start(key: string) {
  stop()
  activeKey = key
  setState({ connected: true, error: '' })
  void refresh(key)
  timer = window.setInterval(() => { if (document.visibilityState !== 'hidden') void refresh(key) }, REFRESH_MS)
}

function stop() {
  if (timer !== undefined) window.clearInterval(timer)
  timer = undefined
  activeKey = ''
}

/** Checks the key with one test quote, saves it in this browser, and starts live prices. */
export async function connectFinnhub(rawKey: string): Promise<{ error?: string }> {
  const key = rawKey.trim()
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(key)) return { error: 'That does not look like a Finnhub API key.' }
  try { await fetchQuote('AAPL', key) } catch (cause) { return { error: cause instanceof Error ? cause.message : 'Could not verify the key.' } }
  try { localStorage.setItem(KEY_STORAGE, key) } catch { return { error: 'This browser blocked local storage, so the key could not be saved.' } }
  start(key)
  return {}
}

/** Forgets the key and goes back to the fixed demo prices. */
export function disconnectFinnhub() {
  stop()
  try { localStorage.removeItem(KEY_STORAGE) } catch { /* Nothing saved. */ }
  for (const [ticker, price] of Object.entries(DEMO_PRICES)) DEMO_QUOTES[ticker].price = price
  setState({ connected: false, quotes: {}, updatedAt: null, error: '' })
}

export const liveQuote = (symbol: string): LiveQuote | undefined => (state.connected ? state.quotes[symbol] : undefined)
export const pricesAreLive = () => state.connected && Object.keys(state.quotes).length > 0

/** "+1.20 (+0.45%) today" for a live ticker, or "Fixed demo price". */
export function liveChangeLabel(symbol: string): string {
  const live = liveQuote(symbol)
  if (!live) return 'Fixed demo price'
  const sign = (value: number) => (value >= 0 ? '+' : '')
  return `${sign(live.change)}${live.change.toFixed(2)} (${sign(live.changePercent)}${live.changePercent.toFixed(2)}%) today`
}

/** Short label for headers, e.g. "live · Finnhub · 2:41 PM" or "simulated · fixed". */
export function quoteSourceLabel(): string {
  if (!pricesAreLive() || !state.updatedAt) return state.connected ? 'connecting to Finnhub…' : 'simulated · fixed'
  return `live · Finnhub · ${new Date(state.updatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Resume with a key saved on an earlier visit the first time any screen asks for quotes.
  if (!activeKey) {
    const key = savedKey()
    if (key) queueMicrotask(() => { if (!activeKey) start(key) })
  }
  return () => { listeners.delete(listener) }
}

/** Re-renders the calling component whenever live prices refresh. */
export function useLiveQuotes(): LiveState {
  return useSyncExternalStore(subscribe, () => state)
}

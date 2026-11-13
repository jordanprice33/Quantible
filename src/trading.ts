/** Local-only educational trading simulation. No broker or market-data API is used. */
export const DEMO_QUOTES: Record<string, { name: string; price: number }> = {
  AAPL: { name: 'Apple Inc.', price: 189.42 },
  MSFT: { name: 'Microsoft Corp.', price: 415.0 },
  NVDA: { name: 'NVIDIA Corp.', price: 875.2 },
  AMD: { name: 'Advanced Micro Devices', price: 165.5 },
  TSLA: { name: 'Tesla, Inc.', price: 248.1 },
  SMCI: { name: 'Super Micro Computer', price: 798.32 },
}

export type Position = { ticker: string; shares: number; averageCost: number }
export type Transaction = {
  id: string
  timestamp: string
  ticker: string
  side: 'buy' | 'sell'
  shares: number
  price: number
  total: number
  settlementDate: string
  settled?: boolean
}
export type Account = {
  settledCash: number
  unsettledCash: number
  positions: Position[]
  transactions: Transaction[]
}
const STORAGE_KEY = 'quantible-demo-trading-v1'
export const initialAccount = (): Account => ({ settledCash: 100000, unsettledCash: 0, positions: [], transactions: [] })
export const money = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
export const roundCents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100
export const stockEquity = (account: Account) => roundCents(account.positions.reduce((sum, p) => sum + p.shares * (DEMO_QUOTES[p.ticker]?.price ?? 0), 0))
export const totalValue = (account: Account) => roundCents(account.settledCash + account.unsettledCash + stockEquity(account))
export const unrealizedPnL = (account: Account) => roundCents(account.positions.reduce((sum, p) => sum + p.shares * ((DEMO_QUOTES[p.ticker]?.price ?? 0) - p.averageCost), 0))

/** Date-only local business-day settlement for demo purposes (excludes weekends, not holidays). */
export function nextBusinessDay(date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  const y = d.getFullYear()
  return `${y}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function localToday(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
export function settleDue(account: Account, now = new Date()): Account {
  const today = localToday(now)
  const due = account.transactions.filter(t => t.side === 'sell' && t.settlementDate <= today)
  const pending = due.filter(t => !t.settled)
  if (!pending.length) return account
  const amount = roundCents(pending.reduce((sum, t) => sum + t.total, 0))
  return {
    ...account,
    settledCash: roundCents(account.settledCash + amount),
    unsettledCash: Math.max(0, roundCents(account.unsettledCash - amount)),
    transactions: account.transactions.map(t => pending.some(p => p.id === t.id) ? { ...t, settled: true } : t),
  }
}
export function loadAccount(userId: string): Account {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}:${userId}`)
    if (!raw) return initialAccount()
    const saved = JSON.parse(raw) as Account
    if (!Number.isFinite(saved.settledCash) || !Number.isFinite(saved.unsettledCash) || !Array.isArray(saved.positions) || !Array.isArray(saved.transactions)) return initialAccount()
    return settleDue(saved)
  } catch { return initialAccount() }
}
export function saveAccount(account: Account, userId: string) {
  try { localStorage.setItem(`${STORAGE_KEY}:${userId}`, JSON.stringify(account)) } catch { /* Storage may be blocked; app remains usable until refresh. */ }
}
export function submitTrade(account: Account, side: 'buy' | 'sell', ticker: string, shares: number, now = new Date()): { account?: Account; error?: string } {
  const quote = DEMO_QUOTES[ticker]
  if (!quote) return { error: 'This ticker has no simulated quote.' }
  if (!Number.isSafeInteger(shares) || shares <= 0) return { error: 'Enter a positive whole number of shares.' }
  const total = roundCents(shares * quote.price)
  if (!Number.isFinite(total) || total > 1e12) return { error: 'Order amount exceeds the simulation limit.' }
  const active = settleDue(account, now)
  const owned = active.positions.find(p => p.ticker === ticker)
  if (side === 'buy' && total > active.settledCash) return { error: `Insufficient settled cash. Available: ${money(active.settledCash)}.` }
  if (side === 'sell' && (!owned || shares > owned.shares)) return { error: `Not enough ${ticker} shares. You own ${owned?.shares ?? 0}. Short-selling is disabled.` }
  let positions: Position[]
  if (side === 'buy') {
    const currentShares = owned?.shares ?? 0
    const avg = (currentShares * (owned?.averageCost ?? 0) + total) / (currentShares + shares)
    positions = [...active.positions.filter(p => p.ticker !== ticker), { ticker, shares: currentShares + shares, averageCost: avg }]
  } else {
    positions = active.positions.filter(p => p.ticker !== ticker)
    if (owned && owned.shares > shares) positions.push({ ...owned, shares: owned.shares - shares })
  }
  const transaction: Transaction = {
    id: `${now.getTime()}-${Math.random().toString(36).slice(2, 10)}`,
    timestamp: now.toISOString(), ticker, side, shares, price: quote.price, total,
    settlementDate: side === 'sell' ? nextBusinessDay(now) : 'Settled',
  }
  return { account: {
    settledCash: roundCents(active.settledCash - (side === 'buy' ? total : 0)),
    unsettledCash: roundCents(active.unsettledCash + (side === 'sell' ? total : 0)),
    positions, transactions: [transaction, ...active.transactions],
  } }
}

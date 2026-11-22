import type { Account, Transaction } from './trading'

export type ClosedSale = {
  id: string
  timestamp: string
  ticker: string
  shares: number
  proceeds: number
  costBasis: number
  realizedPnL: number
}
export type TickerResult = { ticker: string; sells: number; realizedPnL: number; sharesSold: number }
export type TradingStats = {
  totalTrades: number
  buys: number
  sells: number
  matchedSales: number
  unmatchedSales: number
  wins: number
  losses: number
  breakeven: number
  winRate: number | null
  realizedPnL: number
  avgWin: number | null
  avgLoss: number | null
  biggestWin: number | null
  biggestLoss: number | null
  closedSales: ClosedSale[]
  byTicker: TickerResult[]
}

const cents = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100

/**
 * Replays saved trades from oldest to newest using the same weighted-average
 * cost basis method as the trading engine. A sell without a complete recorded
 * buy history is excluded, not guessed. Completed sales (including partial
 * sales) are the units used for win rate; open holdings are not counted.
 */
export function calculateTradingStats(account: Account): TradingStats {
  const trades = [...(account.transactions ?? [])]
    .filter((t): t is Transaction => Boolean(t) && (t.side === 'buy' || t.side === 'sell') &&
      typeof t.ticker === 'string' && Number.isFinite(t.shares) && t.shares > 0 &&
      Number.isFinite(t.price) && t.price >= 0 && !Number.isNaN(Date.parse(t.timestamp)))
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
  const inventory = new Map<string, { shares: number; avgCost: number }>()
  const closedSales: ClosedSale[] = []
  let unmatchedSales = 0
  for (const trade of trades) {
    const previous = inventory.get(trade.ticker) ?? { shares: 0, avgCost: 0 }
    if (trade.side === 'buy') {
      const nextShares = previous.shares + trade.shares
      inventory.set(trade.ticker, {
        shares: nextShares,
        avgCost: (previous.shares * previous.avgCost + trade.shares * trade.price) / nextShares,
      })
      continue
    }
    if (previous.shares + 1e-8 < trade.shares) {
      unmatchedSales++
      // Do not pretend that the sale has a known cost basis.
      continue
    }
    const proceeds = cents(trade.shares * trade.price)
    const costBasis = cents(trade.shares * previous.avgCost)
    closedSales.push({
      id: trade.id, timestamp: trade.timestamp, ticker: trade.ticker, shares: trade.shares,
      proceeds, costBasis, realizedPnL: cents(proceeds - costBasis),
    })
    inventory.set(trade.ticker, { shares: Math.max(0, previous.shares - trade.shares), avgCost: previous.avgCost })
  }
  const wins = closedSales.filter(s => s.realizedPnL > 0)
  const losses = closedSales.filter(s => s.realizedPnL < 0)
  const breakeven = closedSales.length - wins.length - losses.length
  const tickerMap = new Map<string, TickerResult>()
  for (const sale of closedSales) {
    const row = tickerMap.get(sale.ticker) ?? { ticker: sale.ticker, sells: 0, realizedPnL: 0, sharesSold: 0 }
    row.sells++
    row.sharesSold += sale.shares
    row.realizedPnL = cents(row.realizedPnL + sale.realizedPnL)
    tickerMap.set(sale.ticker, row)
  }
  return {
    totalTrades: trades.length,
    buys: trades.filter(t => t.side === 'buy').length,
    sells: trades.filter(t => t.side === 'sell').length,
    matchedSales: closedSales.length,
    unmatchedSales,
    wins: wins.length,
    losses: losses.length,
    breakeven,
    // Exclude break-even sales from the win-rate denominator.
    winRate: wins.length + losses.length ? wins.length / (wins.length + losses.length) * 100 : null,
    realizedPnL: cents(closedSales.reduce((sum, s) => sum + s.realizedPnL, 0)),
    avgWin: wins.length ? cents(wins.reduce((sum, s) => sum + s.realizedPnL, 0) / wins.length) : null,
    avgLoss: losses.length ? cents(losses.reduce((sum, s) => sum + s.realizedPnL, 0) / losses.length) : null,
    biggestWin: wins.length ? Math.max(...wins.map(s => s.realizedPnL)) : null,
    biggestLoss: losses.length ? Math.min(...losses.map(s => s.realizedPnL)) : null,
    closedSales: closedSales.reverse(),
    byTicker: [...tickerMap.values()].sort((a, b) => b.realizedPnL - a.realizedPnL),
  }
}

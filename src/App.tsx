import { FormEvent, useEffect, useState } from 'react'
import { useCloudSnapshot } from './useCloudSnapshot'
import { useChatUnread } from './useChatUnread'
import { isFreshMarketQuote, useMarketQuotes, type MarketQuotes } from './useMarketQuotes'
import { calculateTradingStats } from './tradingAnalytics'
import type { Session } from '@supabase/supabase-js'
import { supabase, authConfigured } from './supabase'
import { WatchlistState, addSymbol, alertKey, clearPriceAlert, createList, deleteList, loadWatchlists, removeSymbol, renameList, saveWatchlists, setPriceAlert } from './watchlists'
import { Account, DEMO_QUOTES, initialAccount, loadAccount, money, saveAccount, settleDue, stockEquity, submitTrade, totalValue, unrealizedPnL, withPerformanceEvent } from './trading'

type PriceMode = 'demo' | 'iex'
const displayQuote = (symbol: string, prices: Record<string, number>) => ({ ...DEMO_QUOTES[symbol], price: prices[symbol] ?? DEMO_QUOTES[symbol]?.price ?? 0 })
type Page = 'dashboard' | 'stock' | 'portfolio' | 'watchlists' | 'chat' | 'settings'
type PublicProfile = { id: string; display_name: string; bio: string; updated_at: string }
type ProfileMap = Record<string, PublicProfile>
const fallbackName = (id: string) => `Trader-${id.slice(0, 8)}`
const profileName = (id: string, profiles: ProfileMap, ownId: string) => profiles[id]?.display_name || (id === ownId ? 'You' : fallbackName(id))

const movers = [
  { ticker: 'NVDA', name: 'NVIDIA Corp.', price: 875.2, change: 6.42, volume: '45.2M' },
  { ticker: 'AMD', name: 'Advanced Micro Devices', price: 165.5, change: 3.85, volume: '18.9M' },
  { ticker: 'TSLA', name: 'Tesla, Inc.', price: 248.1, change: -2.4, volume: '32.1M' },
  { ticker: 'SMCI', name: 'Super Micro Computer', price: 798.32, change: 2.81, volume: '9.7M' },
]

const watchRows = [
  ['SLN', '19.585', '+125.63%', '27.56M', 'Above $20', '8:55, 9:29'],
  ['YMAT', '2.130', '+62.60%', '43.36M', 'None', '9:29, 9:35'],
  ['MASK', '1.130', '+41.78%', '48.28M', 'Below $1', '8:55'],
  ['AAME', '1.400', '+33.35%', '33.77M', 'None', 'None'],
  ['NVDA', '875.20', '+6.42%', '45.2M', 'Above $900', '9:29'],
  ['TSLA', '248.10', '−2.40%', '32.1M', 'Below $240', 'None'],
]

const chartPoints = '0,172 36,158 72,169 108,123 144,140 180,90 216,112 252,48 288,73 324,54 360,87 396,58 432,70 468,30 504,44 540,18 576,48 612,28 648,38 684,8'

function Mark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  )
}

function Trend({ positive = true }: { positive?: boolean }) {
  return <span className={positive ? 'trend up' : 'trend down'}>{positive ? '↗' : '↘'}</span>
}

function AppShell({
  page,
  setPage,
  apiConnected,
  account,
  onSelectTicker,
  onSignOut,
  userEmail,
  displayName,
  unreadCount,
  prices,
  priceMode,
  children,
}: {
  page: Page
  setPage: (page: Page) => void
  apiConnected: boolean
  account: Account
  onSelectTicker: (ticker: string) => void
  onSignOut: () => void
  userEmail: string
  displayName: string
  unreadCount: number
  prices: Record<string, number>
  priceMode: PriceMode
  children: React.ReactNode
}) {
  const [cashOpen, setCashOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [searchIndex, setSearchIndex] = useState(0)
  const [searchMessage, setSearchMessage] = useState('')
  const matchingStocks = Object.entries(DEMO_QUOTES)
    .filter(([ticker, quote]) => `${ticker} ${quote.name}`.toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 6)
  const showSearchResults = searchFocused && query.trim().length > 0

  const chooseStock = (symbol: string) => {
    onSelectTicker(symbol)
    setQuery('')
    setSearchFocused(false)
    setSearchMessage('')
    setSearchIndex(0)
  }

  const navigate = (next: Page) => {
    setPage(next)
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const search = (event: FormEvent) => {
    event.preventDefault()
    if (!query.trim()) return
    if (matchingStocks.length) chooseStock(matchingStocks[Math.min(searchIndex, matchingStocks.length - 1)][0])
    else setSearchMessage('Not in the demo catalog. Search AAPL, MSFT, NVDA, AMD, TSLA, or SMCI.')
  }

  return (
    <div className="app-shell">
      <header className="global-header">
        <div className="header-primary">
          <button className="brand" onClick={() => navigate('dashboard')} type="button">
            <Mark />
            <span>Quantible</span>
          </button>
          <form className="global-search" onSubmit={search} role="search" onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setSearchFocused(false)
          }}>
            <span className="search-icon" aria-hidden="true" />
            <input
              value={query}
              onFocus={() => setSearchFocused(true)}
              onChange={(event) => { setQuery(event.target.value); setSearchIndex(0); setSearchMessage('') }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') { setSearchFocused(false); setSearchMessage(''); return }
                if (!matchingStocks.length || !showSearchResults) return
                if (event.key === 'ArrowDown') { event.preventDefault(); setSearchIndex(i => (i + 1) % matchingStocks.length) }
                if (event.key === 'ArrowUp') { event.preventDefault(); setSearchIndex(i => (i - 1 + matchingStocks.length) % matchingStocks.length) }
              }}
              placeholder="Search ticker or company"
              aria-label="Search ticker or company"
              aria-expanded={showSearchResults}
              aria-controls="quantible-search-results"
              aria-activedescendant={showSearchResults && matchingStocks.length ? `stock-option-${matchingStocks[Math.min(searchIndex, matchingStocks.length - 1)][0]}` : undefined}
              autoComplete="off"
            />
            <kbd>↵</kbd>
            {showSearchResults && (
              <div className="search-results" id="quantible-search-results" role="listbox" aria-label="Matching demo stocks">
                {matchingStocks.length ? matchingStocks.map(([symbol, quote], index) => (
                  <button
                    id={`stock-option-${symbol}`}
                    key={symbol}
                    className={`search-result ${index === searchIndex ? 'selected' : ''}`}
                    role="option"
                    aria-selected={index === searchIndex}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => chooseStock(symbol)}
                  >
                    <strong>{symbol}</strong><span>{quote.name}</span><small>{money(quote.price)}</small>
                  </button>
                )) : <p className="search-empty">No matching demo stocks. Try AAPL, MSFT, NVDA, AMD, TSLA, or SMCI.</p>}
              </div>
            )}
            {searchMessage && <p className="search-feedback" role="status">{searchMessage}</p>}
          </form>
          <div className="market-status">
            <span />
            <div>
              <strong>{priceMode === 'iex' ? 'IEX price mode' : 'Demo mode'}</strong>
              <small>{priceMode === 'iex' ? 'IEX quotes · simulated trades' : 'Fixed simulated prices'}</small>
            </div>
          </div>
          <button className="mobile-trigger" type="button" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? 'Close' : 'Menu'}
          </button>
        </div>
        <div className={`header-secondary ${mobileOpen ? 'open' : ''}`}>
          <nav aria-label="Main navigation">
            {(['dashboard', 'portfolio', 'watchlists', 'chat'] as Page[]).map((item) => (
              <button
                className={page === item ? 'active' : ''}
                type="button"
                key={item}
                onClick={() => navigate(item)}
              >
                {item[0].toUpperCase() + item.slice(1)}
                {item === 'chat' && unreadCount > 0 && <span className="nav-badge" aria-label={`${unreadCount} unread chat messages`}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
              </button>
            ))}
          </nav>
          <div className="header-tools">
            <div className="connection-state">
              <span className={apiConnected ? 'connected' : ''} />
              {apiConnected ? 'Demo data' : 'Scanner locked'}
            </div>
            <div className="cash-wrap">
              <button className="cash-button" type="button" onClick={() => setCashOpen(!cashOpen)}>
                <span>Cash <strong>{money(account.settledCash + account.unsettledCash)}</strong></span>
                <span>Demo account</span>
                <span className="chevron">⌄</span>
              </button>
              {cashOpen && (
                <div className="cash-popover">
                  <div><span>Settled cash</span><strong>{money(account.settledCash)}</strong></div>
                  <div><span>Unsettled cash</span><strong>{money(account.unsettledCash)}</strong></div>
                  <div><span>Stock equity</span><strong>{money(stockEquity(account, prices))}</strong></div>
                  <button type="button" onClick={() => navigate('portfolio')}>View portfolio ledger</button>
                </div>
              )}
            </div>
            <span className="account-email" title={userEmail}>{displayName}</span>
            <button className="signout-button" type="button" onClick={onSignOut}>Log out</button>
            <button className="settings-button" type="button" onClick={() => navigate('settings')} aria-label="Open settings">
              <span className="gear-icon" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
      {children}
      <footer className="app-footer">
        <span><Mark /> Quantible Simulation Environment</span>
        <span>Virtual money only · T+1 settlement</span>
        <button type="button" onClick={() => navigate('settings')}>Help & feedback</button>
      </footer>
    </div>
  )
}

function PageIntro({ eyebrow, title, action }: { eyebrow: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="page-intro">
      <div>
        <p className="breadcrumb">Quantible <span>/</span> {eyebrow}</p>
        <h1>{title}</h1>
      </div>
      {action}
    </div>
  )
}

function SummaryCard({
  label,
  value,
  note,
  variant,
}: {
  label: string
  value: string
  note: string
  variant?: 'positive' | 'dark'
}) {
  return (
    <article className={`summary-card ${variant || ''}`}>
      <div className="card-label">{label}<span>•••</span></div>
      <strong>{value}</strong>
      <p>{variant === 'positive' && <Trend />} {note}</p>
    </article>
  )
}

function Dashboard({ setPage, apiConnected, account, selectTicker, watchlists, prices, priceMode }: { setPage: (page: Page) => void; apiConnected: boolean; account: Account; selectTicker: (ticker: string) => void; watchlists: WatchlistState; prices: Record<string, number>; priceMode: PriceMode }) {
  const [moverType, setMoverType] = useState('Gainers')
  return (
    <div className="page">
      <PageIntro eyebrow="Dashboard / Overview" title="Market overview" action={<p className="as-of">Quotes <strong>{priceMode === 'iex' ? 'Alpaca IEX · latest trades' : 'simulated · fixed'}</strong></p>} />
      <section className="summary-grid" aria-label="Portfolio summary">
        <SummaryCard label="Total portfolio value" value={money(totalValue(account, prices))} note="Virtual account value" variant="dark" />
        <SummaryCard label="Total cash" value={money(account.settledCash + account.unsettledCash)} note={`${money(account.settledCash)} settled · ${money(account.unsettledCash)} pending`} />
        <SummaryCard label="Unrealized P&L" value={money(unrealizedPnL(account, prices))} note={priceMode === 'iex' ? 'IEX quotes (missing: demo fallback)' : 'Based on demo prices'} variant="positive" />
        <SummaryCard label="Buying power" value={money(account.settledCash)} note="Settled cash available" />
      </section>

      <section className="dashboard-split">
        <div className="panel allocation-panel">
          <div className="panel-heading">
            <div><span className="card-label">Portfolio allocation</span><h2>{money(totalValue(account, prices))}</h2></div>
            <button className="text-button" type="button" onClick={() => setPage('portfolio')}>View portfolio →</button>
          </div>
          <div className="allocation-content">
            <div className="donut" aria-label="Demo portfolio allocation"><div><strong>{Math.round(stockEquity(account, prices) / Math.max(1, totalValue(account, prices)) * 100)}%</strong><span>Invested</span></div></div>
            <div className="legend">
              <div><i className="swatch cash" /><span>Cash</span><strong>{money(account.settledCash + account.unsettledCash)}</strong></div>
              {account.positions.map((position) => <div key={position.ticker}><i className="swatch aapl" /><span>{position.ticker}</span><strong>{money(position.shares * displayQuote(position.ticker, prices).price)}</strong></div>)}
            </div>
          </div>
        </div>
        <div className="panel quick-watch">
          <div className="panel-heading">
            <div><span className="card-label">Watchlist</span><h2>{watchlists.lists.find(list => list.id === watchlists.activeId)?.name ?? 'My watchlist'}</h2></div>
            <button className="text-button" type="button" onClick={() => setPage('watchlists')}>Manage →</button>
          </div>
          {(watchlists.lists.find(list => list.id === watchlists.activeId)?.symbols ?? []).slice(0, 3).map(symbol => {
            const quote = DEMO_QUOTES[symbol] ? displayQuote(symbol, prices) : undefined
            return <button className="watch-row" key={symbol} type="button" onClick={() => quote ? selectTicker(symbol) : setPage('watchlists')}>
              <span className="ticker-logo">{symbol[0]}</span>
              <span><strong>{symbol}</strong><small>{quote?.name ?? 'Watchlist symbol'}</small></span>
              <span className="sparkline">⌁</span>
              <span><strong>{quote ? money(quote.price) : '—'}</strong><small>{quote ? priceMode === 'iex' && prices[symbol] !== undefined ? 'IEX trade' : 'Demo fallback' : 'No quote'}</small></span>
            </button>
          })}
          {(watchlists.lists.find(list => list.id === watchlists.activeId)?.symbols.length ?? 0) === 0 && <p className="watch-empty">No symbols yet. Add one on the Watchlists page.</p>}
        </div>
      </section>

      <section className="panel scanner-panel">
        <div className="panel-heading scanner-heading">
          <div><span className="card-label">Market discovery</span><h2>Top movers</h2></div>
          <div className="filters">
            <select value={moverType} onChange={(event) => setMoverType(event.target.value)} aria-label="Mover type">
              <option>Gainers</option><option>Losers</option>
            </select>
            <select aria-label="Minimum volume"><option>Volume &gt; 1M</option><option>Volume &gt; 10M</option></select>
            <select aria-label="Price range"><option>Price $1 – $1,000</option><option>Price under $20</option></select>
          </div>
        </div>
        {!apiConnected ? (
          <div className="locked-state">
            <span className="lock-icon">×</span>
            <h3>Demo scanner locked</h3>
            <p>Enable the demo scanner in Settings. Trades use fixed simulated quotes, not real market data.</p>
            <button className="primary-button" type="button" onClick={() => setPage('settings')}>Add a key in Settings</button>
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Ticker</th><th>Company name</th><th>Price</th><th>Change</th><th>Volume</th><th aria-label="Action" /></tr></thead>
              <tbody>
                {movers.map((stock) => (
                  <tr key={stock.ticker} onClick={() => selectTicker(stock.ticker)}>
                    <td><span className="ticker-logo small">{stock.ticker[0]}</span><strong>{stock.ticker}</strong></td>
                    <td>{stock.name}</td><td className="mono">${stock.price.toFixed(2)}</td>
                    <td className={stock.change > 0 ? 'positive' : 'negative'}><Trend positive={stock.change > 0} /> {stock.change > 0 ? '+' : ''}{stock.change.toFixed(2)}%</td>
                    <td className="mono">{stock.volume}</td>
                    <td><button className="trade-button" type="button">Trade / chart <span>→</span></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

function PriceChart() {
  return (
    <div className="chart-wrap">
      <div className="chart-axis"><span>$191</span><span>$189</span><span>$187</span><span>$185</span></div>
      <svg viewBox="0 0 684 190" role="img" aria-label="Apple intraday price chart trending upward">
        <defs>
          <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#30b982" stopOpacity=".28" />
            <stop offset="1" stopColor="#30b982" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="chart-area" d={`M${chartPoints} L684,190 L0,190 Z`} />
        <polyline points={chartPoints} />
        <line x1="0" y1="44" x2="684" y2="44" />
      </svg>
      <div className="chart-times"><span>10 AM</span><span>11 AM</span><span>12 PM</span><span>1 PM</span><span>2 PM</span><span>3 PM</span></div>
    </div>
  )
}

function StockDetail({ setPage, ticker, account, onTrade, onAddToWatchlist, prices, priceMode, liveQuote }: { setPage: (page: Page) => void; ticker: string; account: Account; onTrade: (side: 'buy' | 'sell', ticker: string, shares: number) => Promise<string>; onAddToWatchlist: (symbol: string) => string; prices: Record<string, number>; priceMode: PriceMode; liveQuote?: {price: number; timestamp: string} }) {
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [shares, setShares] = useState(10)
  const [timeframe, setTimeframe] = useState('1D')
  const [notice, setNotice] = useState('')
  const [executing, setExecuting] = useState(false)
  const quote = displayQuote(ticker, prices)
  const total = money(shares * quote.price)
  const owned = account.positions.find(position => position.ticker === ticker)?.shares ?? 0
  const execute = async () => {
    if (executing) return
    if (!Number.isSafeInteger(shares) || shares < 1) { setNotice('Enter a positive whole number of shares.'); return }
    if (priceMode === 'iex' && !isFreshMarketQuote(liveQuote)) { setNotice('IEX quote is missing or more than 5 minutes old. Switch to Demo prices to trade.'); return }
    if (!window.confirm(`${side === 'buy' ? 'Buy' : 'Sell'} ${shares} ${ticker} shares at ${money(quote.price)} each for ${total}?\n\nThis uses virtual money only.`)) return
    setExecuting(true)
    try { setNotice(await onTrade(side, ticker, shares)) } finally { setExecuting(false) }
  }
  return (
    <div className="page">
      {notice && <div className="toast"><span>{/^(Bought|Sold)/.test(notice) ? '✓' : '!'}</span>{notice}</div>}
      <PageIntro
        eyebrow={`Market / ${ticker}`}
        title={quote.name}
        action={<button className="secondary-button" type="button" onClick={() => setNotice(onAddToWatchlist(ticker))}>＋ Add to watchlist</button>}
      />
      <div className="quote-strip">
        <div className="quote-symbol"><span className="ticker-logo">{ticker[0]}</span><div><strong>{ticker}</strong><small>{priceMode === 'iex' && prices[ticker] !== undefined ? 'Alpaca IEX trade · USD' : 'Fixed demo quote · USD'}</small></div></div>
        <strong className="quote-price">{money(quote.price)}</strong>
        <span className="quote-change">{priceMode === 'iex' ? (liveQuote ? `Trade time: ${new Date(liveQuote.timestamp).toLocaleString()}` : 'No IEX trade received') : 'Fixed demo price'}</span>
        <span className="quote-status">{priceMode === 'iex' ? (isFreshMarketQuote(liveQuote) ? 'Recent IEX trade · not consolidated market price' : 'Stale/missing IEX data · trading blocked') : 'Simulated · Not live market data'}</span>
      </div>
      <section className="trade-layout">
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div><span className="card-label">Interactive price chart</span><h2>{ticker} illustrative chart</h2></div>
            <div className="timeframes">{['1m', '5m', '1D', '1M'].map((item) => <button className={timeframe === item ? 'active' : ''} onClick={() => setTimeframe(item)} key={item} type="button">{item}</button>)}</div>
          </div>
          <PriceChart />
          <div className="key-stats">
            <div><span>Indicative fill price</span><strong>{money(quote.price)}</strong></div>
            <div><span>Chart</span><strong>Illustrative only</strong></div>
          </div>
        </div>
        <aside className="panel order-ticket">
          <div><span className="card-label">Trading engine</span><h2>Order ticket</h2></div>
          <div className="side-toggle">
            <button type="button" className={side === 'buy' ? 'active' : ''} onClick={() => setSide('buy')}>Buy</button>
            <button type="button" className={side === 'sell' ? 'active sell' : ''} onClick={() => setSide('sell')}>Sell</button>
          </div>
          <label className="field-label">Order type</label>
          <div className="static-field">Market <span>Limit orders coming soon</span></div>
          <label className="field-label" htmlFor="shares">Number of shares</label>
          <div className="number-field"><button type="button" onClick={() => setShares(Math.max(1, shares - 1))}>−</button><input id="shares" min="1" value={shares} onChange={(event) => setShares(Number(event.target.value))} type="number" /><button type="button" onClick={() => setShares(shares + 1)}>＋</button></div>
          <div className="estimate">
            <div><span>{side === 'buy' ? 'Estimated cost' : 'Estimated proceeds'}</span><strong>{total}</strong></div>
            <p>{shares} shares × {money(quote.price)}</p>
            <div><span>Estimated fee</span><strong>$0.00</strong></div>
          </div>
          <div className="available"><span>Settled cash available</span><strong>{money(account.settledCash)}</strong></div>
          <div className="available"><span>{ticker} shares owned</span><strong>{owned}</strong></div>
          <button className="primary-button execute" type="button" onClick={execute} disabled={executing || (priceMode === 'iex' && !isFreshMarketQuote(liveQuote))}>
            {executing ? 'Saving order…' : `Confirm ${side} order`} <span>→</span>
          </button>
          <p className="ticket-note">{priceMode === 'iex' ? 'Latest IEX trade is indicative, not an executable market price · Simulated fills only' : 'Fixed demo quotes · Virtual money only · No real trades'}</p>
        </aside>
      </section>
      <section className="panel discussion">
        <div><span className="card-label">Related discussion</span><h2>#stocks-general</h2></div>
        <p><span className="avatar">TJ</span><strong>@TraderJoe</strong> Apple looking strong into earnings!</p>
        <button className="secondary-button" type="button" onClick={() => setPage('chat')}>Open conversation →</button>
      </section>
    </div>
  )
}

function PortfolioPerformance({ account }: { account: Account }) {
  const [range, setRange] = useState<'all' | '7d' | '30d'>('all')
  const history = (account.performanceHistory ?? []).filter(p => Number.isFinite(p.value) && !Number.isNaN(Date.parse(p.timestamp)))
  const cutoff = range === '7d' ? Date.now() - 7 * 86400000 : range === '30d' ? Date.now() - 30 * 86400000 : 0
  const points = range === 'all' ? history : history.filter(p => Date.parse(p.timestamp) >= cutoff)
  const first = points[0]
  const last = points[points.length - 1]
  const change = first && last ? last.value - first.value : 0
  const percent = first && first.value ? change / first.value * 100 : 0
  const values = points.map(p => p.value)
  const min = values.length ? Math.min(...values) : 0
  const max = values.length ? Math.max(...values) : 1
  const width = 760, height = 215, margin = 16
  const span = Math.max(max - min, max * 0.001, 1)
  const x = (i: number) => margin + (points.length === 1 ? (width - margin * 2) / 2 : i / (points.length - 1) * (width - margin * 2))
  const y = (v: number) => height - margin - ((v - min + span * .10) / (span * 1.2)) * (height - margin * 2)
  const line = points.map((point, i) => `${x(i)},${y(point.value)}`).join(' ')
  const displayTime = (timestamp: string) => new Date(timestamp).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
  return <section className="panel performance-panel" aria-label="Historical portfolio performance">
    <div className="panel-heading performance-heading">
      <div><span className="card-label">Portfolio analytics · Recorded snapshots</span><h2>Portfolio performance</h2></div>
      <div className="performance-ranges" aria-label="Performance date range">{(['all', '7d', '30d'] as const).map(option => <button key={option} type="button" className={range === option ? 'selected' : ''} aria-pressed={range === option} onClick={() => setRange(option)}>{option === 'all' ? 'All' : option === '7d' ? '7 days' : '30 days'}</button>)}</div>
    </div>
    {points.length === 0 ? <p className="performance-empty">No recorded snapshots for this range. Make a simulated trade to start tracking your account's value. Existing trades cannot be reconstructed into historical prices.</p> : <>
      <div className="performance-metrics"><div><span className="card-label">Latest recorded value</span><strong>{money(last.value)}</strong></div><div><span className="card-label">Change across selected snapshots</span><strong className={change >= 0 ? 'positive' : 'negative'}>{change >= 0 ? '+' : '−'}{money(Math.abs(change))} ({percent >= 0 ? '+' : ''}{percent.toFixed(2)}%)</strong></div></div>
      <div className="performance-chart-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Recorded portfolio value from ${money(first.value)} to ${money(last.value)} across ${points.length} snapshots`} preserveAspectRatio="none">
          {[0.2, 0.5, 0.8].map(v => <line key={v} x1="0" x2={width} y1={height * v} y2={height * v} stroke="#e0e8e3" strokeDasharray="5 6" />)}
          {points.length > 1 && <polyline points={line} fill="none" stroke="#11936c" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
          {points.map((point, i) => <circle key={`${point.timestamp}-${i}`} cx={x(i)} cy={y(point.value)} r={points.length <= 30 ? 4 : 2} fill="#11936c"><title>{`${displayTime(point.timestamp)} · ${point.event} · ${money(point.value)}`}</title></circle>)}
        </svg>
        <div className="performance-axis"><span>{displayTime(first.timestamp)}</span><span>{displayTime(last.timestamp)}</span></div>
      </div>
      <p className="performance-caption">{points.length} recorded snapshot{points.length === 1 ? '' : 's'}. Current position valuation uses fixed demo quotes; a flat line after trades is expected.</p>
    </>}
    <p className="performance-disclaimer">Educational simulation only. Values are recorded when trades are saved, not continuously or from real market feeds. Account resets start a new history. Historic balances before this feature are unavailable.</p>
  </section>
}

function TradingAnalytics({ account }: { account: Account }) {
  const stats = calculateTradingStats(account)
  const signed = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${money(Math.abs(value))}`
  const signedClass = (value: number) => value > 0 ? 'positive' : value < 0 ? 'negative' : ''
  return <section className="panel analytics-panel" aria-label="Trading statistics and realized profit and loss">
    <div className="panel-heading">
      <div><span className="card-label">Trading analytics · Actual simulation ledger</span><h2>Trading statistics</h2></div>
      <span className="subtle">Since last account reset</span>
    </div>
    <div className="analytics-metrics">
      <div className="analytics-metric"><span className="card-label">Total executed trades</span><strong>{stats.totalTrades}</strong><small>{stats.buys} buys · {stats.sells} sells</small></div>
      <div className="analytics-metric"><span className="card-label">Realized P&amp;L</span><strong className={signedClass(stats.realizedPnL)}>{signed(stats.realizedPnL)}</strong><small>Matched sell trades only</small></div>
      <div className="analytics-metric"><span className="card-label">Win rate</span><strong>{stats.winRate === null ? '—' : `${stats.winRate.toFixed(1)}%`}</strong><small>{stats.wins} wins · {stats.losses} losses · {stats.breakeven} break-even</small></div>
      <div className="analytics-metric"><span className="card-label">Completed sell trades</span><strong>{stats.matchedSales}</strong><small>Including partial exits</small></div>
      <div className="analytics-metric"><span className="card-label">Average winning sale</span><strong className="positive">{stats.avgWin === null ? '—' : signed(stats.avgWin)}</strong><small>Profitable exits only</small></div>
      <div className="analytics-metric"><span className="card-label">Average losing sale</span><strong className="negative">{stats.avgLoss === null ? '—' : signed(stats.avgLoss)}</strong><small>Losing exits only</small></div>
    </div>
    {stats.unmatchedSales > 0 && <p className="analytics-warning" role="status">{stats.unmatchedSales} sell trade{stats.unmatchedSales === 1 ? '' : 's'} excluded from P&amp;L because the saved history lacks enough earlier buys to determine cost basis.</p>}
    {stats.matchedSales === 0 ? <p className="analytics-empty">No completed buy-then-sell trades to analyze yet. Buy and then sell simulated shares to generate realized results.</p> : <>
      <div className="analytics-two-col">
        <div className="analytics-detail"><span className="card-label">Largest winning sale</span><strong className="positive">{stats.biggestWin === null ? '—' : signed(stats.biggestWin)}</strong></div>
        <div className="analytics-detail"><span className="card-label">Largest losing sale</span><strong className="negative">{stats.biggestLoss === null ? '—' : signed(stats.biggestLoss)}</strong></div>
      </div>
      <div className="analytics-table-title"><h3>Realized results by stock</h3><span className="subtle">Weighted-average cost basis</span></div>
      <div className="table-scroll"><table>
        <thead><tr><th>Ticker</th><th>Sell trades</th><th>Shares sold</th><th>Realized P&amp;L</th></tr></thead>
        <tbody>{stats.byTicker.map(item => <tr key={item.ticker}><td className="mono"><strong>{item.ticker}</strong></td><td>{item.sells}</td><td>{item.sharesSold}</td><td className={signedClass(item.realizedPnL)}>{signed(item.realizedPnL)}</td></tr>)}</tbody>
      </table></div>
    </>}
    <p className="performance-disclaimer">Win rate counts profitable sells divided by profitable plus losing sells; break-even sales are listed separately. This is not a per-position win rate. Realized P&amp;L uses the same weighted-average cost method as simulated holdings. Open positions and unrealized P&amp;L are excluded. In demo mode quotes are fixed; identical-price buys and sells produce break-even trades. In IEX mode, executed trades use recent IEX latest-trade prices when available. No actual broker executions occur.</p>
  </section>
}

function Portfolio({ account, prices, priceMode }: { account: Account; prices: Record<string, number>; priceMode: PriceMode }) {
  const [showFilters, setShowFilters] = useState(false)
  const [tickerFilter, setTickerFilter] = useState('all')
  const [sideFilter, setSideFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const filteredTransactions = account.transactions.filter(t => {
    const date = t.timestamp.slice(0, 10)
    return (tickerFilter === 'all' || t.ticker === tickerFilter)
      && (sideFilter === 'all' || t.side === sideFilter)
      && (!fromDate || date >= fromDate)
      && (!toDate || date <= toDate)
  })
  const hasFilters = tickerFilter !== 'all' || sideFilter !== 'all' || Boolean(fromDate) || Boolean(toDate)
  const resetFilters = () => { setTickerFilter('all'); setSideFilter('all'); setFromDate(''); setToDate('') }
  const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
  const downloadCsv = (filename: string, rows: (string | number)[][]) => {
    const content = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n')
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const exportCsv = () => downloadCsv('quantible-transactions.csv', [
    ['Date / Time (UTC)', 'Ticker', 'Action', 'Shares', 'Fill Price (USD)', 'Net Total (USD)', 'Settlement'],
    ...filteredTransactions.map(t => [t.timestamp, t.ticker, t.side.toUpperCase(), t.shares, t.price.toFixed(2), `${t.side === 'buy' ? '-' : ''}${t.total.toFixed(2)}`, t.side === 'buy' || t.settled ? 'Settled' : `Pending until ${t.settlementDate}`]),
  ])
  const exportStatement = () => downloadCsv('quantible-portfolio-statement.csv', [
    ['Quantible - Virtual Portfolio Statement', new Date().toISOString()],
    [priceMode === 'iex' ? 'IEX latest-trade valuation with demo fallback - Not a brokerage statement' : 'Demo prices only - Not a brokerage statement'],
    [],
    ['Account Summary', 'USD'],
    ['Settled Cash', account.settledCash.toFixed(2)],
    ['Unsettled Cash', account.unsettledCash.toFixed(2)],
    ['Total Cash', (account.settledCash + account.unsettledCash).toFixed(2)],
    ['Stock Equity', stockEquity(account, prices).toFixed(2)],
    ['Portfolio Value', totalValue(account, prices).toFixed(2)],
    ['Unrealized P&L', unrealizedPnL(account, prices).toFixed(2)],
    [],
    ['Current Holdings'],
    ['Ticker', 'Shares', 'Average Cost (USD)', 'Displayed Price (USD)', 'Market Value (USD)', 'Unrealized P&L (USD)'],
    ...account.positions.map(p => {
      const quote = prices[p.ticker] ?? DEMO_QUOTES[p.ticker]?.price ?? 0
      return [p.ticker, p.shares, p.averageCost.toFixed(2), quote.toFixed(2), (quote * p.shares).toFixed(2), ((quote - p.averageCost) * p.shares).toFixed(2)]
    }),
  ])
  return (
    <div className="page">
      <PageIntro eyebrow="Portfolio management" title="Portfolio & asset ledger" action={<button className="secondary-button" type="button" onClick={exportStatement}>Export statement</button>} />
      <section className="summary-grid portfolio-summary">
        <SummaryCard label="Portfolio value" value={money(totalValue(account, prices))} note="Virtual portfolio value" variant="dark" />
        <SummaryCard label="Cash balance" value={money(account.settledCash + account.unsettledCash)} note={`${money(account.settledCash)} settled · ${money(account.unsettledCash)} pending`} />
        <SummaryCard label="Stock equity" value={money(stockEquity(account, prices))} note={`Across ${account.positions.length} positions`} />
        <SummaryCard label="Unrealized P&L" value={money(unrealizedPnL(account, prices))} note={priceMode === 'iex' ? 'IEX quotes (missing: demo fallback)' : 'Based on demo prices'} variant="positive" />
      </section>
      <PortfolioPerformance account={account} />
      <TradingAnalytics account={account} />
      <section className="panel data-panel">
        <div className="panel-heading"><div><span className="card-label">Current positions</span><h2>Your holdings</h2></div><span className="subtle">{priceMode === 'iex' ? 'IEX latest trades / demo fallback' : 'Fixed demo quotes'}</span></div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Ticker</th><th>Shares</th><th>Avg. cost</th><th>Price</th><th>Market value</th><th>Unrealized P&L</th></tr></thead>
            <tbody>{account.positions.length === 0 ? <tr><td colSpan={6}>No holdings yet. Visit the Stock Detail page to buy shares.</td></tr> : account.positions.map((position) => {
              const price = prices[position.ticker] ?? DEMO_QUOTES[position.ticker]?.price ?? 0
              const pnl = (price - position.averageCost) * position.shares
              return <tr key={position.ticker}><td><span className="ticker-logo small">{position.ticker[0]}</span><strong>{position.ticker}</strong></td><td>{position.shares}</td><td className="mono">{money(position.averageCost)}</td><td className="mono">{money(price)}</td><td className="mono">{money(price * position.shares)}</td><td className={pnl >= 0 ? 'positive' : 'negative'}>{money(pnl)}</td></tr>
            })}</tbody>
          </table>
        </div>
      </section>
      <section className="panel data-panel">
        <div className="panel-heading">
          <div><span className="card-label">Immutable ledger</span><h2>Transaction history</h2></div>
          <div className="button-pair"><button className="secondary-button" type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}>{showFilters ? "Hide filters" : "Filter"}{hasFilters ? " •" : ""}</button><button className="secondary-button" type="button" onClick={exportCsv}>Export CSV</button></div>
        </div>
        {showFilters && <div className="ledger-filters" aria-label="Transaction filters">
          <label>Ticker
            <select value={tickerFilter} onChange={e => setTickerFilter(e.target.value)}>
              <option value="all">All stocks</option>
              {[...new Set(account.transactions.map(t => t.ticker))].sort().map(ticker => <option key={ticker} value={ticker}>{ticker}</option>)}
            </select>
          </label>
          <label>Action
            <select value={sideFilter} onChange={e => setSideFilter(e.target.value)}>
              <option value="all">Buy & Sell</option>
              <option value="buy">Buy</option>
              <option value="sell">Sell</option>
            </select>
          </label>
          <label>From date <input type="date" value={fromDate} max={toDate || undefined} onChange={e => setFromDate(e.target.value)} /></label>
          <label>To date <input type="date" value={toDate} min={fromDate || undefined} onChange={e => setToDate(e.target.value)} /></label>
          <button type="button" className="secondary-button" onClick={resetFilters} disabled={!hasFilters}>Clear</button>
          <span className="subtle" role="status">{filteredTransactions.length} of {account.transactions.length} trades</span>
        </div>}
        <div className="table-scroll">
          <table>
            <thead><tr><th>Date / time</th><th>Ticker</th><th>Action</th><th>Shares</th><th>Fill price</th><th>Net total</th><th>Settlement</th></tr></thead>
            <tbody>{filteredTransactions.length === 0 ? <tr><td colSpan={7}>{account.transactions.length === 0 ? 'No trades yet. Your simulated orders will appear here.' : 'No trades match these filters. Clear the filters to see all trades.'}</td></tr> : filteredTransactions.map((t) => <tr key={t.id}>
              <td className="mono">{new Date(t.timestamp).toLocaleString()}</td><td className="mono">{t.ticker}</td><td className={`action ${t.side}`}>{t.side === 'buy' ? 'Buy' : 'Sell'}</td><td className="mono">{t.shares}</td><td className="mono">{money(t.price)}</td><td className="mono">{t.side === 'buy' ? '−' : '+'}{money(t.total)}</td><td className="settlement">{t.side === 'buy' || t.settled ? 'Settled' : `Pending until ${t.settlementDate}`}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function Watchlists({ watchlists, setWatchlists, selectTicker, prices, priceMode }: { watchlists: WatchlistState; setWatchlists: (next: WatchlistState) => void; selectTicker: (ticker: string) => void; prices: Record<string, number>; priceMode: PriceMode }) {
  const active = watchlists.lists.find(list => list.id === watchlists.activeId) ?? watchlists.lists[0]
  const [selected, setSelected] = useState('')
  const [notice, setNotice] = useState('')
  const currentSymbol = active.symbols.includes(selected) ? selected : active.symbols[0] ?? ''
  const add = () => {
    const input = window.prompt('Enter a ticker symbol (e.g., AAPL):')
    if (input === null) return
    const result = addSymbol(watchlists, active.id, input)
    if (result.error) setNotice(result.error)
    if (result.next) { setWatchlists(result.next); setSelected(input.trim().toUpperCase()); setNotice(`${input.trim().toUpperCase()} added to ${active.name}.`) }
  }
  const create = () => {
    const input = window.prompt('Name your new watchlist:')
    if (input === null) return
    const result = createList(watchlists, input)
    if (result.error) setNotice(result.error)
    if (result.next) { setWatchlists(result.next); setSelected(''); setNotice(`Created ${input.trim()}.`) }
  }
  const rename = () => {
    const input = window.prompt('Rename this watchlist:', active.name)
    if (input === null) return
    const result = renameList(watchlists, active.id, input)
    if (result.error) setNotice(result.error)
    if (result.next) { setWatchlists(result.next); setNotice('Watchlist renamed.') }
  }
  const remove = () => {
    if (!currentSymbol || !window.confirm(`Remove ${currentSymbol} from ${active.name}?`)) return
    setWatchlists(removeSymbol(watchlists, active.id, currentSymbol))
    setSelected('')
    setNotice(`${currentSymbol} removed.`)
  }
  const removeList = () => {
    if (watchlists.lists.length <= 1) { setNotice('Create another watchlist before deleting your last one.'); return }
    if (!window.confirm(`Delete the entire "${active.name}" watchlist and its price alerts? This cannot be undone.`)) return
    const result = deleteList(watchlists, active.id)
    if (result.error) { setNotice(result.error); return }
    if (result.next) { setWatchlists(result.next); setSelected(''); setNotice(`Deleted ${active.name}.`) }
  }
  const selectedAlert = watchlists.alerts?.[alertKey(active.id, currentSymbol)]
  const editAlert = () => {
    if (!currentSymbol) return
    const directionInput = window.prompt(`Alert for ${currentSymbol}: enter above or below`, selectedAlert?.direction ?? 'above')
    if (directionInput === null) return
    const direction = directionInput.trim().toLowerCase()
    if (direction !== 'above' && direction !== 'below') { setNotice('Choose "above" or "below".'); return }
    const targetInput = window.prompt(`Notify in this page when the demo price is ${direction} what dollar amount?`, selectedAlert ? String(selectedAlert.target) : '')
    if (targetInput === null) return
    if (!targetInput.trim()) { setNotice('Enter a target price.'); return }
    const result = setPriceAlert(watchlists, active.id, currentSymbol, direction, Number(targetInput))
    if (result.error) { setNotice(result.error); return }
    if (result.next) { setWatchlists(result.next); setNotice(`${currentSymbol} demo-price alert saved.`) }
  }
  const removeAlert = () => {
    if (!currentSymbol) return
    setWatchlists(clearPriceAlert(watchlists, active.id, currentSymbol))
    setNotice(`Removed ${currentSymbol} alert.`)
  }
  const demoPrice = priceMode === 'iex' ? prices[currentSymbol] : DEMO_QUOTES[currentSymbol]?.price
  const targetMet = selectedAlert && demoPrice !== undefined &&
    (selectedAlert.direction === 'above' ? demoPrice >= selectedAlert.target : demoPrice <= selectedAlert.target)
  return (
    <div className="page">
      {notice && <div className="toast" role="status"><span>ⓘ</span>{notice}</div>}
      <PageIntro eyebrow="Watchlists" title={`${active.name} (${active.symbols.length})`} action={<div className="button-pair"><button className="secondary-button" type="button" onClick={add}>＋ Add symbol</button><button className="secondary-button" type="button" onClick={rename}>Rename</button><button className="secondary-button delete-watchlist" type="button" onClick={removeList}>Delete list</button><button className="primary-button compact" type="button" onClick={create}>New watchlist</button></div>} />
      <section className="watchlist-layout">
        <aside className="panel list-sidebar">
          <span className="card-label">My watchlists</span>
          {watchlists.lists.map(list => (
            <button type="button" className={active.id === list.id ? 'active' : ''} onClick={() => { setWatchlists({ ...watchlists, activeId: list.id }); setSelected(''); setNotice('') }} key={list.id}><span>{list.name}</span><small>{list.symbols.length}</small></button>
          ))}
          <div className="snapshot-title"><span className="card-label">Scan snapshots</span><small>Future · sample only</small></div>
          {['8:55 AM scan', '9:29 AM scan', '9:35 AM scan'].map(scan => <div className="snapshot-placeholder" key={scan}>{scan} · Coming later</div>)}
        </aside>
        <div className="panel watch-table-panel">
          <div className="table-scroll">
            <table>
              <thead><tr><th>Symbol</th><th>Last</th><th>Change</th><th>Volume</th><th>Alert</th><th>Scan flags</th></tr></thead>
              <tbody>{active.symbols.length === 0 ? <tr><td colSpan={6}>This list is empty. Click “Add symbol” to get started.</td></tr> : active.symbols.map(symbol => {
                const sample = watchRows.find(row => row[0] === symbol)
                const quote = DEMO_QUOTES[symbol] ? displayQuote(symbol, prices) : undefined
                return <tr className={currentSymbol === symbol ? 'selected' : ''} onClick={() => setSelected(symbol)} key={symbol}>
                  <td className="symbol-cell"><span className="ticker-logo small">{symbol[0]}</span>{symbol}</td>
                  <td className="mono">{quote ? money(quote.price) : sample?.[1] ?? '—'}</td>
                  <td className={sample ? sample[2].startsWith('+') ? 'positive' : 'negative' : 'mono'}>{sample?.[2] ?? '—'}</td>
                  <td className="mono">{sample?.[3] ?? '—'}</td>
                  <td className="mono">{watchlists.alerts?.[alertKey(active.id, symbol)] ? `${watchlists.alerts[alertKey(active.id, symbol)].direction === 'above' ? 'Above' : 'Below'} ${money(watchlists.alerts[alertKey(active.id, symbol)].target)}` : 'Not set'}</td>
                  <td className="mono">{sample?.[5] ?? '—'}</td>
                </tr>
              })}</tbody>
            </table>
          </div>
          <p className="watch-help">Price alerts compare against the currently selected price source while you are viewing this page. They do not monitor live markets, run in the background, or send push/email notifications. Unavailable symbols cannot be evaluated.</p>
          {currentSymbol && <div className="selected-stock">
            <div><span className="ticker-logo">{currentSymbol[0]}</span><div><span className="card-label">Selected symbol</span><h2>{currentSymbol}</h2></div></div>
            <div className="mini-chart">⌁</div>
            <div className="alert-actions">
              <button className="secondary-button" type="button" onClick={editAlert}>{selectedAlert ? 'Edit price alert' : 'Set price alert'}</button>
              {selectedAlert && <button className="secondary-button" type="button" onClick={removeAlert}>Remove alert</button>}
              {selectedAlert && <span className={targetMet ? 'alert-met' : 'alert-pending'} role="status">{demoPrice === undefined ? 'Demo price unavailable' : targetMet ? `Target met at demo price ${money(demoPrice)}` : `Target not met · Demo ${money(demoPrice)}`}</span>}
            </div>
            <div className="button-pair"><button className="secondary-button" type="button" onClick={remove}>Remove symbol</button><button className="primary-button compact" type="button" onClick={() => selectTicker(currentSymbol)} disabled={!DEMO_QUOTES[currentSymbol]}>Trade {currentSymbol}</button></div>
          </div>}
        </div>
      </section>
    </div>
  )
}

type ChatRoom = { id: string; name: string; created_at: string }
type ChatMessage = { id: string; room_id: string; author_id: string; body: string; created_at: string; reply_to: string | null; mention_ids: string[] }
type ChatReaction = { message_id: string; user_id: string; emoji: string }
const CHAT_REACTIONS = ['👍', '❤️', '😂', '🔥'] as const
const displayChatAuthor = (id: string, myId: string, profiles: ProfileMap) => profileName(id, profiles, myId)


function Chat({ userId, unreadCounts, onRead, unreadError, profiles }: { userId: string; unreadCounts: Record<string, number>; onRead: (roomId: string) => Promise<void>; unreadError: string; profiles: ProfileMap }) {
  const [rooms, setRooms] = useState<ChatRoom[]>([])
  const [roomId, setRoomId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [reactions, setReactions] = useState<ChatReaction[]>([])
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const [viewProfile, setViewProfile] = useState<string | null>(null)
  const [reactingTo, setReactingTo] = useState<string | null>(null)

  const [message, setMessage] = useState('')
  const [roomName, setRoomName] = useState('')
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadingRooms, setLoadingRooms] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [error, setError] = useState('')
  const active = rooms.find(room => room.id === roomId)

  useEffect(() => {
    if (!supabase) return
    let mounted = true
    const client = supabase
    const refreshRooms = async () => {
      const { data, error: failure } = await client.from('chat_rooms').select('id,name,created_at').order('name', { ascending: true })
      if (!mounted) return
      setLoadingRooms(false)
      if (failure) { setError(`Rooms unavailable: ${failure.message}. Run the supplied Supabase SQL setup.`); return }
      const updated = (data ?? []) as ChatRoom[]
      setRooms(updated)
      setRoomId(previous => previous && updated.some(room => room.id === previous) ? previous : updated[0]?.id ?? null)
    }
    void refreshRooms()
    const channel = client.channel('quantible-chat-rooms')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_rooms' }, () => { void refreshRooms() })
      .subscribe()
    return () => { mounted = false; void client.removeChannel(channel) }
  }, [])

  useEffect(() => {
    if (!supabase || !roomId) { setMessages([]); setReactions([]); return }
    const client = supabase
    let mounted = true
    setLoadingMessages(true)
    setMessages([])
    setReactions([])
    setReplyTo(null)
    const refreshMessages = async () => {
      const { data, error: failure } = await client.from('chat_messages')
        .select('id,room_id,author_id,body,created_at,reply_to,mention_ids')
        .eq('room_id', roomId).order('created_at', { ascending: false }).limit(150)
      if (!mounted) return
      setLoadingMessages(false)
      if (failure) { setError(`Messages unavailable: ${failure.message}`); return }
      setMessages(((data ?? []) as ChatMessage[]).reverse())
      if (document.visibilityState === 'visible') void onRead(roomId)
    }
    const refreshReactions = async () => {
      // Filter through messages from this room to avoid showing reactions elsewhere.
      const { data, error: failure } = await client.from('chat_reactions')
        .select('message_id,user_id,emoji').eq('room_id', roomId).limit(1000)
      if (!mounted) return
      if (failure) { setError(`Reactions unavailable: ${failure.message}`); return }
      setReactions((data ?? []) as ChatReaction[])
    }
    void refreshMessages()
    void refreshReactions()
    const reactionChannel = client.channel(`quantible-reactions-${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_reactions', filter: `room_id=eq.${roomId}` }, () => { void refreshReactions() })
      .subscribe()
    const channel = client.channel(`quantible-chat-${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages', filter: `room_id=eq.${roomId}` }, () => { void refreshMessages() })
      .subscribe()
    return () => { mounted = false; void client.removeChannel(channel); void client.removeChannel(reactionChannel) }
  }, [roomId, onRead])

  // Read status only advances while the current conversation is visible.
  useEffect(() => {
    if (!roomId) return
    const markVisible = () => { if (document.visibilityState === 'visible') void onRead(roomId) }
    window.addEventListener('focus', markVisible)
    document.addEventListener('visibilitychange', markVisible)
    return () => { window.removeEventListener('focus', markVisible); document.removeEventListener('visibilitychange', markVisible) }
  }, [roomId, onRead])

  const createRoom = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || busy) return
    const name = roomName.trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, '-')
    if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(name)) { setError('Room names must be 3–40 characters: letters, numbers and hyphens.'); return }
    setBusy(true); setError('')
    const { data, error: failure } = await supabase.from('chat_rooms').insert({ name, created_by: userId }).select('id,name,created_at').single()
    setBusy(false)
    if (failure) { setError(failure.code === '23505' ? 'That room already exists.' : failure.message); return }
    if (data) {
      setRooms(previous => [...previous.filter(room => room.id !== data.id), data as ChatRoom].sort((x,y) => x.name.localeCompare(y.name)))
      setRoomId(data.id); setRoomName(''); setCreating(false)
    }
  }

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || !roomId || busy || !message.trim()) return
    const text = message.trim()
    if (text.length > 1000) { setError('Messages must be 1,000 characters or fewer.'); return }
    setBusy(true); setError('')
    // Mention choices are limited to authors visible in this room (no user directory or email exposure).
    const possibleAuthors = [...new Set(messages.map(item => item.author_id))].filter(id => id !== userId)
    const mentionIds = possibleAuthors.filter(id => text.includes(`@Trader-${id.slice(0, 8)}`)).slice(0, 10)
    const { data, error: failure } = await supabase.from('chat_messages')
      .insert({ room_id: roomId, author_id: userId, body: text, reply_to: replyTo?.id ?? null, mention_ids: mentionIds })
      .select('id,room_id,author_id,body,created_at,reply_to,mention_ids').single()
    setBusy(false)
    if (failure) { setError(`Could not send: ${failure.message}`); return }
    setMessage('')
    setReplyTo(null)
    if (data) setMessages(previous => previous.some(item => item.id === data.id) ? previous : [...previous, data as ChatMessage])
  }

  const toggleReaction = async (item: ChatMessage, emoji: string) => {
    if (!supabase || reactingTo) return
    setReactingTo(item.id); setError('')
    const existing = reactions.some(reaction => reaction.message_id === item.id && reaction.user_id === userId && reaction.emoji === emoji)
    const result = existing
      ? await supabase.from('chat_reactions').delete().eq('message_id', item.id).eq('user_id', userId).eq('emoji', emoji)
      : await supabase.from('chat_reactions').insert({ message_id: item.id, room_id: item.room_id, user_id: userId, emoji })
    setReactingTo(null)
    if (result.error) { setError(`Reaction unavailable: ${result.error.message}`); return }
    setReactions(previous => existing
      ? previous.filter(reaction => !(reaction.message_id === item.id && reaction.user_id === userId && reaction.emoji === emoji))
      : [...previous, { message_id: item.id, user_id: userId, emoji }])
  }
  const insertMention = (authorId: string) => {
    const mention = `@Trader-${authorId.slice(0, 8)}`
    setMessage(previous => `${previous}${previous && !/\s$/.test(previous) ? ' ' : ''}${mention} `)
  }
  return (
    <div className="page chat-page">
      <PageIntro eyebrow={`Chat rooms / ${active ? `#${active.name}` : 'community'}`} title="Community trading floor" />
      {viewProfile && <div className="chat-profile-overlay" role="presentation" onClick={() => setViewProfile(null)}>
        <section className="chat-profile-card" role="dialog" aria-modal="true" aria-label="Trader profile" onClick={(event) => event.stopPropagation()}>
          <button className="chat-profile-close" type="button" onClick={() => setViewProfile(null)} aria-label="Close profile">✕</button>
          <div className="profile-avatar">{profileName(viewProfile, profiles, userId).slice(0, 2).toUpperCase()}</div>
          <h2>{profileName(viewProfile, profiles, userId)}</h2>
          <span className="card-label">Quantible member · {fallbackName(viewProfile)}</span>
          <p>{profiles[viewProfile]?.bio || 'This trader has not added a bio yet.'}</p>
          {viewProfile === userId && <p className="chat-note">Edit your profile from Settings.</p>}
        </section>
      </div>}
      <section className="chat-layout">
        <aside className="panel room-sidebar">
          <input className="room-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Find a room" aria-label="Find a room" />
          <span className="card-label">Room directory</span>
          {loadingRooms && <p className="chat-note">Loading rooms…</p>}
          {unreadError && <p className="chat-error" role="status">{unreadError}</p>}
          {rooms.filter(room => room.name.includes(search.trim().toLowerCase().replace(/^#/, ''))).map(room =>
            <button type="button" className={room.id === roomId ? 'active' : ''} key={room.id} onClick={() => { setRoomId(room.id); setReplyTo(null); setError('') }}># {room.name}{(unreadCounts[room.id] ?? 0) > 0 && <span className="room-unread" aria-label={`${unreadCounts[room.id]} unread messages`}>{unreadCounts[room.id] > 99 ? '99+' : unreadCounts[room.id]}</span>}</button>
          )}
          <button className="create-room" type="button" onClick={() => setCreating(value => !value)}>＋ Create room</button>
          {creating && <form className="chat-create-form" onSubmit={createRoom}>
            <label htmlFor="new-chat-room">Room name</label>
            <input id="new-chat-room" value={roomName} onChange={event => setRoomName(event.target.value)} maxLength={40} placeholder="e.g. swing-trades" required />
            <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create'}</button>
          </form>}
          <p className="chat-note">Shared rooms · Signed-in members</p>
        </aside>
        <div className="panel conversation">
          <div className="conversation-head"><div><h2>{active ? `#${active.name}` : 'Select a chat room'}</h2><span>Messages are shared with authenticated Quantible users</span></div></div>
          {error && <div className="chat-error" role="alert">{error}</div>}
          <div className="messages" aria-live="polite">
            {loadingMessages && <p className="chat-empty">Loading conversation…</p>}
            {!loadingMessages && roomId && messages.length === 0 && <p className="chat-empty">No messages yet. Start the conversation.</p>}
            {!loadingMessages && !roomId && <p className="chat-empty">Create a room or choose one from the directory.</p>}
            {messages.map((item, index) => {
              const mine = item.author_id === userId
              const author = displayChatAuthor(item.author_id, userId, profiles)
              const parent = item.reply_to ? messages.find(candidate => candidate.id === item.reply_to) : undefined
              const itemReactions = reactions.filter(reaction => reaction.message_id === item.id)
              return <article className={mine ? 'own-message' : ''} key={item.id}>
                <span className={`avatar avatar-${index % 3}`}>{mine ? 'YO' : 'TR'}</span>
                <div className="chat-message-content">
                  <p><button className="chat-profile-link" type="button" onClick={() => setViewProfile(item.author_id)} title="View user profile">{author}</button><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time></p>
                  {item.reply_to && <div className="chat-reply-preview"><strong>Reply to {parent ? displayChatAuthor(parent.author_id, userId, profiles) : 'earlier message'}</strong><span>{parent?.body ?? 'Message outside the loaded history'}</span></div>}
                  <span className="chat-message-text">{item.body.split(/(@Trader-[a-f0-9]{8})/g).map((part, i) => part.startsWith('@Trader-') ? <strong className={item.mention_ids.includes(userId) ? 'chat-mention chat-mentioned-me' : 'chat-mention'} key={i}>{part}</strong> : part)}</span>
                  <div className="chat-reactions">
                    {CHAT_REACTIONS.map(emoji => {
                      const count = itemReactions.filter(reaction => reaction.emoji === emoji).length
                      const selected = itemReactions.some(reaction => reaction.emoji === emoji && reaction.user_id === userId)
                      return <button key={emoji} type="button" className={selected ? 'selected' : ''} aria-label={`${emoji}: ${count} reactions; click to toggle`} disabled={!!reactingTo} onClick={() => void toggleReaction(item, emoji)}>{emoji}{count > 0 ? ` ${count}` : ''}</button>
                    })}
                    <button type="button" onClick={() => { setReplyTo(item); setError('') }}>↩ Reply</button>
                    {!mine && <button type="button" onClick={() => insertMention(item.author_id)}>@ Mention</button>}
                  </div>
                </div>
              </article>
            })}
          </div>
          <form className="composer" onSubmit={send}>
            {replyTo && <div className="chat-composing-reply"><span>Replying to {displayChatAuthor(replyTo.author_id, userId, profiles)}: {replyTo.body.slice(0, 85)}</span><button type="button" onClick={() => setReplyTo(null)} aria-label="Cancel reply">✕</button></div>}
            <textarea value={message} onChange={event => setMessage(event.target.value)} disabled={!roomId || busy} maxLength={1000} placeholder={active ? `Message #${active.name}` : 'Choose a room first'} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }} />
            <div><span>Enter to send · Shift + Enter for a new line · {message.length}/1000</span><button className="primary-button compact" type="submit" disabled={!roomId || busy || !message.trim()}>{busy ? 'Sending…' : 'Send message'}</button></div>
          </form>
        </div>
      </section>
    </div>
  )
}

function Settings({ apiConnected, setApiConnected, resetAccount, userId, profiles, onProfileSaved }: { apiConnected: boolean; setApiConnected: (connected: boolean) => void; resetAccount: () => void; userId: string; profiles: ProfileMap; onProfileSaved: (profile: PublicProfile) => void }) {
  const [provider, setProvider] = useState('Alpaca')
  const [saved, setSaved] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileNotice, setProfileNotice] = useState('')
  useEffect(() => { setDisplayName(profiles[userId]?.display_name ?? ''); setBio(profiles[userId]?.bio ?? '') }, [userId, profiles[userId]?.display_name, profiles[userId]?.bio])
  const saveProfile = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || profileSaving) return
    const name = displayName.trim().replace(/\s+/g, ' ')
    const description = bio.trim()
    if (name.length < 3 || name.length > 24 || !/^[\p{L}\p{N} _.-]+$/u.test(name)) { setProfileNotice('Display name must be 3–24 letters, numbers, spaces, dots, underscores, or hyphens.'); return }
    if (description.length > 160) { setProfileNotice('Bio must be 160 characters or less.'); return }
    setProfileSaving(true); setProfileNotice('')
    const { data, error } = await supabase.from('quantible_profiles').upsert({ id: userId, display_name: name, bio: description }, { onConflict: 'id' }).select('id,display_name,bio,updated_at').single()
    setProfileSaving(false)
    if (error) { setProfileNotice(`Could not save profile: ${error.message}. Check Feature 13 SQL setup.`); return }
    if (data) onProfileSaved(data as PublicProfile)
    setProfileNotice('Profile saved! Your display name will appear in chat.')
  }
  return (
    <div className="page settings-page">
      <PageIntro eyebrow="Account / Settings" title="Settings" />
      {saved && <div className="success-banner"><span>✓</span><div><strong>Market data key verified</strong><p>Demo scanner enabled. Quotes remain fixed simulated prices.</p></div></div>}
      <section className="panel settings-section profile-editor">
        <div className="settings-title"><span className="settings-index">01</span><div><h2>Public trader profile</h2><p>Other signed-in members can see your display name and bio when they click your name in chat. Your email remains private.</p></div></div>
        <form onSubmit={saveProfile} className="profile-form">
          <label>Display name <input value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={24} minLength={3} placeholder="e.g. MarketJordan" required /></label>
          <label>Bio <textarea value={bio} onChange={event => setBio(event.target.value)} maxLength={160} rows={3} placeholder="Tell other traders about yourself (optional)" /></label>
          <div className="profile-form-footer"><span>{bio.length}/160 characters</span><button className="primary-button compact" type="submit" disabled={profileSaving}>{profileSaving ? 'Saving…' : 'Save profile'}</button></div>
          {profileNotice && <p role="status" className="profile-notice">{profileNotice}</p>}
        </form>
      </section>
      <section className="panel settings-section">
        <div className="settings-title"><span className="settings-index">02</span><div><h2>Demo market data controls</h2><p>This is a visual-only prototype. No actual API verification is implemented.</p></div><span className={apiConnected ? 'status-pill verified' : 'status-pill'}>{apiConnected ? 'Verified' : 'Not connected'}</span></div>
        <div className="settings-form">
          <label>Provider<select value={provider} onChange={(event) => setProvider(event.target.value)}><option>Alpaca</option><option>Massive</option><option>Finnhub</option><option>Webull</option></select></label>
          <label>Key ID<input defaultValue="" placeholder="Enter key ID" /></label>
          <label>Secret<input type="password" defaultValue="" placeholder="Enter secret" /></label>
        </div>
        {provider === 'Webull' && <label className="warning-check"><input type="checkbox" /> <span><strong>Demo safety notice</strong> No real brokerage account is connected. Do not enter real brokerage keys.</span></label>}
        <div className="settings-actions"><p>{apiConnected ? 'Demo indicator only · Do not enter real credentials' : 'Do not enter real credentials in this prototype.'}</p><div className="button-pair">{apiConnected && <button className="danger-button" type="button" onClick={() => setApiConnected(false)}>Remove key</button>}<button className="primary-button compact" type="button" onClick={() => { setApiConnected(true); setSaved(true); window.setTimeout(() => setSaved(false), 4000) }}>{apiConnected ? 'Toggle demo key' : 'Enable demo scanner'}</button></div></div>
      </section>
      <section className="panel settings-row"><span className="settings-index">03</span><div><h2>Chart data</h2><p>TradingView’s free chart widget uses its own data. No provider key needed.</p></div><span className="status-pill verified">Always available</span></section>
      <section className="panel settings-row danger-row"><span className="settings-index">04</span><div><h2>Reset my account</h2><p>Start over with $100,000 virtual cash. This permanently clears your local demo transactions.</p></div><button className="danger-button" type="button" onClick={resetAccount}>Reset my account</button></section>
      <section className="panel settings-row"><span className="settings-index">05</span><div><h2>Help & feedback</h2><p>Send a support ticket to the Quantible admin team.</p></div><button className="secondary-button" type="button">Open a ticket →</button></section>
    </div>
  )
}

type LoginMode = 'login' | 'signup' | 'reset'

function Login() {
  const [mode, setMode] = useState<LoginMode>('login')
  const [showPassword, setShowPassword] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const chooseMode = (next: LoginMode) => { setMode(next); setMessage(''); setError(''); setPassword('') }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setMessage(''); setError('')
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } })
        if (authError) throw authError
        if (!data.session) setMessage('Check your email for a confirmation link, then log in. If the email is already registered, use the password reset option.')
        else setMessage('Account created successfully.')
      } else if (mode === 'reset') {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin })
        if (authError) throw authError
        setMessage('If an account exists for this email, a recovery link will be sent.')
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to complete authentication.')
    } finally { setBusy(false) }
  }
  return (
    <main className="login-page">
      <header className="login-header"><div className="brand"><Mark /><span>Quantible</span></div><span>Practice markets. Build confidence.</span></header>
      <div className="login-ambient" aria-hidden="true"><span>NVDA</span><i>+6.42%</i><span>AAPL</span><i>+1.20%</i><span>TSLA</span><i>−2.40%</i></div>
      <section className="login-card">
        <div className="login-card-heading">
          <span className="card-label">Secure account access</span>
          <h1>{mode === 'signup' ? 'Create account.' : mode === 'reset' ? 'Reset password.' : 'Welcome back.'}</h1>
          <p>{mode === 'signup' ? 'Register for a Quantible simulation account.' : mode === 'reset' ? 'Receive a recovery link by email.' : 'Log in to access your simulation.'}</p>
        </div>
        {!authConfigured && <p className="auth-error" role="alert">Authentication is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your local .env file and restart Vite. See SUPABASE_AUTH_SETUP.md.</p>}
        <form onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
          {mode !== 'reset' && <label>Password<div className="password-field"><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} minLength={6} required placeholder="Enter your password" /><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button></div></label>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-success" role="status">{message}</p>}
          <button disabled={!authConfigured || busy} className="primary-button login-button" type="submit">{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset email' : 'Log in to Quantible'} <span>→</span></button>
        </form>
        <div className="login-links">
          <button type="button" onClick={() => chooseMode(mode === 'reset' ? 'login' : 'reset')}>{mode === 'reset' ? 'Back to log in' : 'Forgot password?'}</button>
          <button type="button" onClick={() => chooseMode(mode === 'signup' ? 'login' : 'signup')}>{mode === 'signup' ? 'Log in' : 'Create account'}</button>
        </div>
        <div className="simulation-notice"><Mark /><p><strong>Simulation environment</strong>Quantible uses virtual money only. No real funds are deposited or traded.</p></div>
      </section>
      <footer className="login-footer"><span>© 2026 Quantible</span><span>Educational trading simulator</span></footer>
    </main>
  )
}

function RecoverPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const update = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setMessage(error.message)
    else { setMessage('Password changed successfully.'); setPassword(''); onDone() }
  }
  return <main className="login-page"><section className="login-card"><h1>Choose a new password</h1><form onSubmit={update}><label>New password<input type="password" value={password} onChange={event => setPassword(event.target.value)} minLength={6} autoComplete="new-password" required /></label><button className="primary-button login-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button></form>{message && <p role="status">{message}</p>}</section></main>
}

function QuantibleWorkspace({ userId, userEmail, onSignOut }: { userId: string; userEmail: string; onSignOut: () => void }) {
  const [page, setPage] = useState<Page>('dashboard')
  const [ticker, setTicker] = useState('AAPL')
  const [apiConnected, setApiConnected] = useState(true)
  const accountCloud = useCloudSnapshot<Account>('account', userId, loadAccount, saveAccount)
  const listCloud = useCloudSnapshot<WatchlistState>('watchlists', userId, loadWatchlists, saveWatchlists)
  const account = accountCloud.value
  const watchlists = listCloud.value
  const ready = accountCloud.ready && listCloud.ready
  const saving = accountCloud.saving || listCloud.saving
  const storageError = accountCloud.error || listCloud.error
  const [priceMode, setPriceMode] = useState<PriceMode>('demo')
  const market = useMarketQuotes(priceMode === 'iex')
  // A missing IEX quote has a clearly identified demo fallback for portfolio display only.
  const prices: Record<string, number> = Object.fromEntries(
    Object.entries(market.quotes).filter(([, quote]) => isFreshMarketQuote(quote)).map(([symbol, quote]) => [symbol, quote.price]),
  )
  const chatUnread = useChatUnread(userId)
  const [profiles, setProfiles] = useState<ProfileMap>({})
  const [profileError, setProfileError] = useState('')
  useEffect(() => {
    if (!supabase) return
    const client = supabase
    let active = true
    const refreshProfiles = async () => {
      const { data, error } = await client.from('quantible_profiles').select('id,display_name,bio,updated_at').limit(500)
      if (!active) return
      if (error) { setProfileError('Profiles unavailable. Run the Feature 13 Supabase SQL setup.'); return }
      setProfileError('')
      setProfiles(Object.fromEntries(((data ?? []) as PublicProfile[]).map(profile => [profile.id, profile])))
    }
    void refreshProfiles()
    const channel = client.channel('quantible-public-profiles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quantible_profiles' }, () => { void refreshProfiles() })
      .subscribe()
    // Backstop when Realtime is unavailable.
    const timer = window.setInterval(() => { void refreshProfiles() }, 60000)
    return () => { active = false; window.clearInterval(timer); void client.removeChannel(channel) }
  }, [userId])

  // Settle due demo proceeds when the window gains focus.
  useEffect(() => {
    const update = () => {
      if (!accountCloud.ready || accountCloud.saving) return
      const next = settleDue(accountCloud.value)
      if (next !== accountCloud.value) void accountCloud.apply(next)
    }
    window.addEventListener('focus', update)
    return () => window.removeEventListener('focus', update)
  }, [accountCloud.ready, accountCloud.saving, accountCloud.value, accountCloud.apply])
  const selectTicker = (next: string) => {
    if (DEMO_QUOTES[next]) setTicker(next)
    setPage('stock')
  }
  const addToWatchlist = (symbol: string) => {
    const list = watchlists.lists.find(item => item.id === watchlists.activeId) ?? watchlists.lists[0]
    const result = addSymbol(watchlists, list.id, symbol)
    if (result.next) { void listCloud.apply(result.next); return `${symbol} added to ${list.name}. (Saving to cloud…)` }
    return result.error ?? 'Unable to add symbol.'
  }
  const trade = async (side: 'buy' | 'sell', symbol: string, shares: number): Promise<string> => {
    if (priceMode === 'iex' && !isFreshMarketQuote(market.quotes[symbol])) return 'IEX quote missing/stale. Switch to Demo prices or retry when the market is trading.'
    const result = submitTrade(account, side, symbol, shares, new Date(), priceMode === 'iex' ? market.quotes[symbol].price : undefined)
    if (result.error) return result.error
    if (!result.account) return 'Unable to complete order.'
    if (!await accountCloud.apply(withPerformanceEvent(account, result.account, side, new Date(), prices))) return 'Trade was not saved. Please reload your cloud account and retry.'
    return `${side === 'buy' ? 'Bought' : 'Sold'} ${shares} ${symbol} shares for ${money(shares * (priceMode === 'iex' ? market.quotes[symbol].price : DEMO_QUOTES[symbol].price))}. ${side === 'sell' ? 'Proceeds are unsettled until the next business day (weekends excluded).' : 'Your portfolio has been updated.'}`
  }
  const content = (() => {
    if (page === 'dashboard') return <Dashboard setPage={setPage} apiConnected={apiConnected} account={account} selectTicker={selectTicker} watchlists={watchlists} prices={prices} priceMode={priceMode} />
    if (page === 'stock') return <StockDetail setPage={setPage} ticker={ticker} account={account} onTrade={trade} onAddToWatchlist={addToWatchlist} prices={prices} priceMode={priceMode} liveQuote={market.quotes[ticker]} />
    if (page === 'portfolio') return <Portfolio account={account} prices={prices} priceMode={priceMode} />
    if (page === 'watchlists') return <Watchlists watchlists={watchlists} setWatchlists={(next) => { void listCloud.apply(next) }} selectTicker={selectTicker} prices={prices} priceMode={priceMode} />
    if (page === 'chat') return <Chat userId={userId} unreadCounts={chatUnread.counts} onRead={chatUnread.markRead} unreadError={chatUnread.error} profiles={profiles} />
    return <Settings userId={userId} profiles={profiles} onProfileSaved={(profile) => setProfiles(previous => ({ ...previous, [profile.id]: profile }))} apiConnected={apiConnected} setApiConnected={setApiConnected} resetAccount={() => { if (window.confirm('Reset all simulated holdings and transaction history to $100,000? This cannot be undone.')) void accountCloud.apply(withPerformanceEvent(account, initialAccount(), 'reset')) }} />
  })()
  if (!ready) return <main className="login-page"><section className="login-card"><h1>Loading your saved Quantible account</h1><p>{storageError || 'Connecting to your private Supabase portfolio and watchlists…'}</p>{storageError && <button className="primary-button" onClick={() => { void accountCloud.reload(); void listCloud.reload() }}>Retry loading cloud data</button>}</section></main>
  return <><div className="market-mode-banner" role="region" aria-label="Market pricing source">
    <label htmlFor="market-mode">Price source</label>
    <select id="market-mode" value={priceMode} onChange={e => setPriceMode(e.target.value as PriceMode)}><option value="demo">Fixed demo quotes</option><option value="iex">Alpaca IEX latest trades</option></select>
    <span role="status">{priceMode === 'demo' ? 'Simulation prices · unchanged' : market.loading ? 'Checking IEX prices…' : market.error ? `IEX unavailable: ${market.error}` : `IEX latest trades · ${Object.keys(prices).length}/6 recent · ${market.lastFetchedAt ? `checked ${new Date(market.lastFetchedAt).toLocaleTimeString()}` : 'checking'}`}</span>
    {priceMode === 'iex' && <small>Only IEX exchange · missing/stale quotes use demo values for display; trading blocked for stale symbols. Requires a licensed data plan for public redistribution.</small>}
  </div><div aria-live="polite" className="cloud-status">{profileError ? `${profileError} · ` : ''}{storageError ? <><strong>Cloud save error:</strong> {storageError} <button type="button" onClick={() => { void accountCloud.reload(); void listCloud.reload() }}>Retry</button></> : saving ? 'Saving to Supabase…' : 'Portfolio & watchlists saved to Supabase'}</div><div aria-busy={saving} style={saving || !!storageError ? { pointerEvents: 'none', opacity: .8 } : undefined}><AppShell page={page} setPage={setPage} apiConnected={apiConnected} account={account} onSelectTicker={selectTicker} userEmail={userEmail} displayName={profileName(userId, profiles, userId)} unreadCount={chatUnread.total} prices={prices} priceMode={priceMode} onSignOut={onSignOut}>{content}</AppShell></div></>
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [recovering, setRecovering] = useState(false)
  const [authError, setAuthError] = useState('')
  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    let mounted = true
    const client = supabase
    const { data: { subscription } } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') setRecovering(false)
    })
    client.auth.getSession().then(({ data, error }) => {
      if (mounted) { if (error) setAuthError(error.message); setSession(data.session); setLoading(false) }
    }).catch(error => { if (mounted) { setAuthError(String(error)); setLoading(false) } })
    return () => { mounted = false; subscription.unsubscribe() }
  }, [])
  if (loading) return <main className="login-page"><p>Loading Quantible…</p></main>
  if (recovering) return <RecoverPassword onDone={() => setRecovering(false)} />
  if (!session?.user) return <><Login />{authError && <p role="alert">{authError}</p>}</>
  return <QuantibleWorkspace key={session.user.id} userId={session.user.id} userEmail={session.user.email ?? 'Signed-in user'} onSignOut={() => { void supabase?.auth.signOut() }} />
}

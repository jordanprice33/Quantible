import { FormEvent, useMemo, useState } from 'react'

type Page = 'dashboard' | 'stock' | 'portfolio' | 'watchlists' | 'chat' | 'settings'

const movers = [
  { ticker: 'NVDA', name: 'NVIDIA Corp.', price: 875.2, change: 6.42, volume: '45.2M' },
  { ticker: 'AMD', name: 'Advanced Micro Devices', price: 165.5, change: 3.85, volume: '18.9M' },
  { ticker: 'TSLA', name: 'Tesla, Inc.', price: 248.1, change: -2.4, volume: '32.1M' },
  { ticker: 'SMCI', name: 'Super Micro Computer', price: 798.32, change: 2.81, volume: '9.7M' },
]

const positions = [
  { ticker: 'AAPL', shares: 50, average: '$180.00', price: '$189.42', value: '$9,471.00', pnl: '+$471.00', percent: '+5.2%' },
  { ticker: 'MSFT', shares: 100, average: '$410.20', price: '$415.00', value: '$41,500.00', pnl: '+$480.00', percent: '+1.2%' },
]

const ledger = [
  ['Oct 21, 2026 10:14', 'AAPL', 'Buy', '50', '$180.00', '−$9,000.00', 'Oct 22'],
  ['Oct 21, 2026 09:32', 'TSLA', 'Sell', '25', '$250.00', '+$6,250.00', 'Unsettled'],
  ['Oct 15, 2026 13:05', 'MSFT', 'Buy', '100', '$410.20', '−$41,020.00', 'Settled'],
  ['Oct 14, 2026 11:20', 'TSLA', 'Buy', '25', '$200.00', '−$5,000.00', 'Settled'],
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
  children,
}: {
  page: Page
  setPage: (page: Page) => void
  apiConnected: boolean
  children: React.ReactNode
}) {
  const [cashOpen, setCashOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [query, setQuery] = useState('')

  const navigate = (next: Page) => {
    setPage(next)
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const search = (event: FormEvent) => {
    event.preventDefault()
    if (query.trim()) navigate('stock')
  }

  return (
    <div className="app-shell">
      <header className="global-header">
        <div className="header-primary">
          <button className="brand" onClick={() => navigate('dashboard')} type="button">
            <Mark />
            <span>Quantible</span>
          </button>
          <form className="global-search" onSubmit={search}>
            <span className="search-icon" aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search ticker or company"
              aria-label="Search ticker or company"
            />
            <kbd>Q</kbd>
          </form>
          <div className="market-status">
            <span />
            <div>
              <strong>Market open</strong>
              <small>Closes 4:00 PM ET</small>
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
                {item === 'chat' && <span className="nav-badge">3</span>}
              </button>
            ))}
          </nav>
          <div className="header-tools">
            <div className="connection-state">
              <span className={apiConnected ? 'connected' : ''} />
              {apiConnected ? 'Live data' : 'Data locked'}
            </div>
            <div className="cash-wrap">
              <button className="cash-button" type="button" onClick={() => setCashOpen(!cashOpen)}>
                <span>Cash <strong>$51,230.00</strong></span>
                <span className="positive">Day +$1,180.00</span>
                <span className="chevron">⌄</span>
              </button>
              {cashOpen && (
                <div className="cash-popover">
                  <div><span>Settled cash</span><strong>$44,980.00</strong></div>
                  <div><span>Unsettled cash</span><strong>$6,250.00</strong></div>
                  <div><span>Stock equity</span><strong>$50,971.00</strong></div>
                  <button type="button" onClick={() => navigate('portfolio')}>View portfolio ledger</button>
                </div>
              )}
            </div>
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

function Dashboard({ setPage, apiConnected }: { setPage: (page: Page) => void; apiConnected: boolean }) {
  const [moverType, setMoverType] = useState('Gainers')
  return (
    <div className="page">
      <PageIntro eyebrow="Dashboard / Overview" title="Market overview" action={<p className="as-of">Last updated <strong>10:42:15 AM</strong></p>} />
      <section className="summary-grid" aria-label="Portfolio summary">
        <SummaryCard label="Total portfolio value" value="$102,201.00" note="+$12,201.00 all time" variant="dark" />
        <SummaryCard label="Total cash" value="$51,230.00" note="$44,980 settled · $6,250 pending" />
        <SummaryCard label="Today’s P&L" value="+$1,180.00" note="+1.17% today" variant="positive" />
        <SummaryCard label="Buying power" value="$44,980.00" note="Settled cash available" />
      </section>

      <section className="dashboard-split">
        <div className="panel allocation-panel">
          <div className="panel-heading">
            <div><span className="card-label">Portfolio allocation</span><h2>$102,201.00</h2></div>
            <button className="text-button" type="button" onClick={() => setPage('portfolio')}>View portfolio →</button>
          </div>
          <div className="allocation-content">
            <div className="donut" aria-label="50 percent cash, 41 percent Microsoft, 9 percent Apple">
              <div><strong>50%</strong><span>Invested</span></div>
            </div>
            <div className="legend">
              <div><i className="swatch cash" /><span>Cash</span><strong>$51,230</strong><small>50.1%</small></div>
              <div><i className="swatch msft" /><span>Microsoft</span><strong>$41,500</strong><small>40.6%</small></div>
              <div><i className="swatch aapl" /><span>Apple</span><strong>$9,471</strong><small>9.3%</small></div>
            </div>
          </div>
        </div>
        <div className="panel quick-watch">
          <div className="panel-heading">
            <div><span className="card-label">Watchlist</span><h2>Morning gappers</h2></div>
            <button className="text-button" type="button" onClick={() => setPage('watchlists')}>Manage →</button>
          </div>
          {[
            ['AAPL', 'Apple Inc.', '$189.42', '+1.20%'],
            ['TSLA', 'Tesla Inc.', '$248.10', '−2.40%'],
            ['NVDA', 'NVIDIA Corp.', '$875.20', '+6.42%'],
          ].map((row) => (
            <button className="watch-row" key={row[0]} type="button" onClick={() => setPage('stock')}>
              <span className="ticker-logo">{row[0][0]}</span>
              <span><strong>{row[0]}</strong><small>{row[1]}</small></span>
              <span className="sparkline">⌁</span>
              <span><strong>{row[2]}</strong><small className={row[3].startsWith('+') ? 'positive' : 'negative'}>{row[3]}</small></span>
            </button>
          ))}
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
            <h3>Live quotes locked</h3>
            <p>Connect a provider key in Settings to unlock market data. Charts and chat keep working without a key.</p>
            <button className="primary-button" type="button" onClick={() => setPage('settings')}>Add a key in Settings</button>
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Ticker</th><th>Company name</th><th>Price</th><th>Change</th><th>Volume</th><th aria-label="Action" /></tr></thead>
              <tbody>
                {movers.map((stock) => (
                  <tr key={stock.ticker} onClick={() => setPage('stock')}>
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

function StockDetail({ setPage, apiConnected }: { setPage: (page: Page) => void; apiConnected: boolean }) {
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [shares, setShares] = useState(10)
  const [timeframe, setTimeframe] = useState('1D')
  const [notice, setNotice] = useState('')
  const total = (shares * 189.42).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
  const execute = () => {
    setNotice(`${side === 'buy' ? 'Buy' : 'Sell'} order preview ready for ${shares} AAPL shares.`)
    window.setTimeout(() => setNotice(''), 3500)
  }
  return (
    <div className="page">
      {notice && <div className="toast"><span>✓</span>{notice}</div>}
      <PageIntro
        eyebrow="Market / AAPL"
        title="Apple Inc."
        action={<button className="secondary-button" type="button">＋ Add to watchlist</button>}
      />
      <div className="quote-strip">
        <div className="quote-symbol"><span className="ticker-logo">A</span><div><strong>AAPL</strong><small>NASDAQ · USD</small></div></div>
        <strong className="quote-price">$189.42</strong>
        <span className="quote-change positive"><Trend /> +$2.24&nbsp;&nbsp;+1.20%</span>
        <span className="quote-status"><i /> Live · 10:42:15 AM</span>
      </div>
      <section className="trade-layout">
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div><span className="card-label">Interactive price chart</span><h2>AAPL price</h2></div>
            <div className="timeframes">{['1m', '5m', '1D', '1M'].map((item) => <button className={timeframe === item ? 'active' : ''} onClick={() => setTimeframe(item)} key={item} type="button">{item}</button>)}</div>
          </div>
          <PriceChart />
          <div className="key-stats">
            <div><span>Open</span><strong>$187.50</strong></div>
            <div><span>Day high</span><strong>$190.10</strong></div>
            <div><span>Day low</span><strong>$185.82</strong></div>
            <div><span>Volume</span><strong>52.4M</strong></div>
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
          <div className="number-field"><button type="button" onClick={() => setShares(Math.max(1, shares - 1))}>−</button><input id="shares" min="1" value={shares} onChange={(event) => setShares(Math.max(1, Number(event.target.value)))} type="number" /><button type="button" onClick={() => setShares(shares + 1)}>＋</button></div>
          <div className="estimate">
            <div><span>Estimated cost</span><strong>{total}</strong></div>
            <p>{shares} shares × $189.42</p>
            <div><span>Estimated fee</span><strong>$0.00</strong></div>
          </div>
          <div className="available"><span>Settled cash available</span><strong>$44,980.00</strong></div>
          <button className="primary-button execute" disabled={!apiConnected} type="button" onClick={execute}>
            {apiConnected ? `Review ${side} order` : 'Connect data key to trade'} <span>→</span>
          </button>
          <p className="ticket-note">Practice order · Virtual money only</p>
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

function Portfolio() {
  return (
    <div className="page">
      <PageIntro eyebrow="Portfolio management" title="Portfolio & asset ledger" action={<button className="secondary-button" type="button">Export statement</button>} />
      <section className="summary-grid portfolio-summary">
        <SummaryCard label="Portfolio value" value="$102,201.00" note="+1.17% today" variant="dark" />
        <SummaryCard label="Cash balance" value="$51,230.00" note="$44,980 settled" />
        <SummaryCard label="Stock equity" value="$50,971.00" note="Across 2 positions" />
        <SummaryCard label="Unrealized P&L" value="+$951.00" note="+1.90% total" variant="positive" />
      </section>
      <section className="panel data-panel">
        <div className="panel-heading"><div><span className="card-label">Current positions</span><h2>Your holdings</h2></div><span className="subtle">Live prices</span></div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Ticker</th><th>Shares</th><th>Avg. cost</th><th>Price</th><th>Market value</th><th>Unrealized P&L</th></tr></thead>
            <tbody>{positions.map((position) => <tr key={position.ticker}><td><span className="ticker-logo small">{position.ticker[0]}</span><strong>{position.ticker}</strong></td><td>{position.shares}</td><td className="mono">{position.average}</td><td className="mono">{position.price}</td><td className="mono">{position.value}</td><td className="positive"><Trend /> {position.pnl} <small>{position.percent}</small></td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section className="panel data-panel">
        <div className="panel-heading">
          <div><span className="card-label">Immutable ledger</span><h2>Transaction history</h2></div>
          <div className="button-pair"><button className="secondary-button" type="button">Filter</button><button className="secondary-button" type="button">Export CSV</button></div>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Date / time</th><th>Ticker</th><th>Action</th><th>Shares</th><th>Fill price</th><th>Net total</th><th>Settlement</th></tr></thead>
            <tbody>{ledger.map((row, index) => <tr key={index}>{row.map((cell, col) => <td className={col === 2 ? `action ${cell.toLowerCase()}` : col === 6 ? 'settlement' : 'mono'} key={col}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function Watchlists({ setPage }: { setPage: (page: Page) => void }) {
  const [activeList, setActiveList] = useState('Morning gappers')
  const [selected, setSelected] = useState('SLN')
  return (
    <div className="page">
      <PageIntro eyebrow="Watchlists" title={`${activeList} (${watchRows.length})`} action={<div className="button-pair"><button className="secondary-button" type="button">＋ Add symbol</button><button className="primary-button compact" type="button">New watchlist</button></div>} />
      <section className="watchlist-layout">
        <aside className="panel list-sidebar">
          <span className="card-label">My watchlists</span>
          {['Morning gappers', 'Small-cap momentum', 'Earnings week'].map((list, index) => (
            <button type="button" className={activeList === list ? 'active' : ''} onClick={() => setActiveList(list)} key={list}><span>{list}</span><small>{index === 0 ? 6 : index === 1 ? 8 : 4}</small></button>
          ))}
          <div className="snapshot-title"><span className="card-label">Scan snapshots</span><small>Future</small></div>
          {['8:55 AM scan', '9:29 AM scan', '9:35 AM scan'].map((scan) => <button className="snapshot" type="button" key={scan}><span>{scan}</span><small>{scan === '9:29 AM scan' ? 11 : scan === '8:55 AM scan' ? 9 : 8}</small></button>)}
        </aside>
        <div className="panel watch-table-panel">
          <div className="table-scroll">
            <table>
              <thead><tr><th>Symbol</th><th>Last</th><th>Change</th><th>Volume</th><th>Alert</th><th>Scan flags</th></tr></thead>
              <tbody>{watchRows.map((row) => <tr className={selected === row[0] ? 'selected' : ''} onClick={() => setSelected(row[0])} key={row[0]}>{row.map((cell, col) => <td className={col === 2 ? cell.startsWith('+') ? 'positive' : 'negative' : col === 0 ? 'symbol-cell' : 'mono'} key={col}>{col === 0 && <span className="ticker-logo small">{cell[0]}</span>}{cell}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <div className="selected-stock">
            <div><span className="ticker-logo">{selected[0]}</span><div><span className="card-label">Selected symbol</span><h2>{selected}</h2></div></div>
            <div className="mini-chart">⌁</div>
            <div className="button-pair"><button className="secondary-button" type="button">Add note</button><button className="primary-button compact" type="button" onClick={() => setPage('stock')}>Trade {selected}</button></div>
          </div>
        </div>
      </section>
    </div>
  )
}

function Chat() {
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState([
    { user: 'Jordan', initials: 'JO', time: '10:34 AM', text: 'Anyone watching NVDA earnings today?' },
    { user: 'Sarah', initials: 'SA', time: '10:36 AM', text: 'Volume is massive pre-market. Looks like a breakout setup.' },
    { user: 'De’Jon', initials: 'DJ', time: '10:38 AM', text: 'Agreed. Bought 10 on the dip — keeping the stop tight.' },
  ])
  const showMentions = message.includes('@')
  const send = (event: FormEvent) => {
    event.preventDefault()
    if (!message.trim()) return
    setMessages([...messages, { user: 'You', initials: 'YO', time: 'Now', text: message }])
    setMessage('')
  }
  return (
    <div className="page chat-page">
      <PageIntro eyebrow="Chat rooms / #stocks-general" title="Community trading floor" />
      <section className="chat-layout">
        <aside className="panel room-sidebar">
          <input className="room-search" placeholder="Search messages" aria-label="Search messages" />
          <span className="card-label">Room directory</span>
          {['# stocks-general', '# tech-pennies', '# crypto-discussions', '# beginner-help'].map((room, index) => <button type="button" className={index === 0 ? 'active' : ''} key={room}>{room}<small>{index === 0 ? '24' : index === 1 ? '8' : ''}</small></button>)}
          <button className="create-room" type="button">＋ Create room</button>
          <span className="card-label online-heading">Online — 14</span>
          {['Jordan (Admin)', 'Sarah', 'De’Jon', 'Aaron'].map((user) => <p className="online-user" key={user}><i />{user}</p>)}
        </aside>
        <div className="panel conversation">
          <div className="conversation-head"><div><h2>#stocks-general</h2><span>24 members · 14 online</span></div><div className="button-pair"><button className="secondary-button" type="button">Follow</button><button className="secondary-button" type="button">Mute</button></div></div>
          <div className="pinned"><strong>Pinned by Admin</strong><span>Delayed data automatically pauses practice trading.</span></div>
          <div className="messages">
            {messages.map((item, index) => (
              <article className={item.user === 'You' ? 'own-message' : ''} key={`${item.user}-${index}`}>
                <span className={`avatar avatar-${index % 3}`}>{item.initials}</span>
                <div><p><strong>{item.user}</strong><time>{item.time}</time></p><span>{item.text}</span>{index === 1 && <blockquote><strong>De’Jon replied</strong>Agreed. Bought 10 on the dip.</blockquote>}<div className="message-actions"><button type="button">Agree {index === 1 ? '3' : ''}</button><button type="button">Reply</button><button type="button">React</button></div></div>
              </article>
            ))}
          </div>
          <form className="composer" onSubmit={send}>
            {showMentions && <div className="mention-popover"><button type="button" onClick={() => setMessage('@jordan ')}><span className="avatar">JO</span><span><strong>@jordan</strong><small>Jordan · online</small></span></button><button type="button" onClick={() => setMessage('@joey ')}><span className="avatar">JY</span><span><strong>@joey</strong><small>Joey · online</small></span></button></div>}
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Message #stocks-general — type @ to mention" />
            <div><span>Enter to send · Shift + Enter for new line</span><button className="primary-button compact" type="submit">Send message</button></div>
          </form>
        </div>
      </section>
    </div>
  )
}

function Settings({ apiConnected, setApiConnected }: { apiConnected: boolean; setApiConnected: (connected: boolean) => void }) {
  const [provider, setProvider] = useState('Alpaca')
  const [saved, setSaved] = useState(false)
  return (
    <div className="page settings-page">
      <PageIntro eyebrow="Account / Settings" title="Settings" />
      {saved && <div className="success-banner"><span>✓</span><div><strong>Market data key verified</strong><p>Your scanner and practice trade prices are now live.</p></div></div>}
      <section className="panel settings-section">
        <div className="settings-title"><span className="settings-index">01</span><div><h2>Market data key</h2><p>Used for quotes, the scanner, and practice-trade prices.</p></div><span className={apiConnected ? 'status-pill verified' : 'status-pill'}>{apiConnected ? 'Verified' : 'Not connected'}</span></div>
        <div className="settings-form">
          <label>Provider<select value={provider} onChange={(event) => setProvider(event.target.value)}><option>Alpaca</option><option>Massive</option><option>Finnhub</option><option>Webull</option></select></label>
          <label>Key ID<input defaultValue={apiConnected ? '••••••••a9F2' : ''} placeholder="Enter key ID" /></label>
          <label>Secret<input type="password" defaultValue={apiConnected ? 'password' : ''} placeholder="Enter secret" /></label>
        </div>
        {provider === 'Webull' && <label className="warning-check"><input type="checkbox" /> <span><strong>Real-money account notice</strong> Quantible only reads Webull market data and never places orders.</span></label>}
        <div className="settings-actions"><p>{apiConnected ? 'Verified October 20, 2026 · Credentials encrypted' : 'Credentials are encrypted at rest.'}</p><div className="button-pair">{apiConnected && <button className="danger-button" type="button" onClick={() => setApiConnected(false)}>Remove key</button>}<button className="primary-button compact" type="button" onClick={() => { setApiConnected(true); setSaved(true); window.setTimeout(() => setSaved(false), 4000) }}>{apiConnected ? 'Replace & verify' : 'Verify key'}</button></div></div>
      </section>
      <section className="panel settings-row"><span className="settings-index">02</span><div><h2>Chart data</h2><p>TradingView’s free chart widget uses its own data. No provider key needed.</p></div><span className="status-pill verified">Always available</span></section>
      <section className="panel settings-row danger-row"><span className="settings-index">03</span><div><h2>Reset my account</h2><p>Start over with $100,000 virtual cash. Your previous run will be archived.</p></div><button className="danger-button" type="button">Reset my account</button></section>
      <section className="panel settings-row"><span className="settings-index">04</span><div><h2>Help & feedback</h2><p>Send a support ticket to the Quantible admin team.</p></div><button className="secondary-button" type="button">Open a ticket →</button></section>
    </div>
  )
}

function Login({ onLogin }: { onLogin: () => void }) {
  const [showPassword, setShowPassword] = useState(false)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onLogin()
  }
  return (
    <main className="login-page">
      <header className="login-header">
        <div className="brand">
          <Mark />
          <span>Quantible</span>
        </div>
        <span>Practice markets. Build confidence.</span>
      </header>
      <div className="login-ambient" aria-hidden="true">
        <span>NVDA</span><i>+6.42%</i><span>AAPL</span><i>+1.20%</i><span>TSLA</span><i>−2.40%</i>
      </div>
      <section className="login-card">
        <div className="login-card-heading">
          <span className="card-label">Account access</span>
          <h1>Welcome back.</h1>
          <p>Log in to continue to your simulated portfolio.</p>
        </div>
        <form onSubmit={submit}>
          <label>
            Username or email
            <input type="email" defaultValue="trader@quantible.dev" required />
          </label>
          <label>
            Password
            <div className="password-field">
              <input type={showPassword ? 'text' : 'password'} defaultValue="practice123" required />
              <button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button>
            </div>
          </label>
          <button className="primary-button login-button" type="submit">Log in to Quantible <span>→</span></button>
        </form>
        <div className="login-links">
          <button type="button">Forgot password?</button>
          <button type="button">Create account</button>
        </div>
        <div className="simulation-notice">
          <Mark />
          <p><strong>Simulation environment</strong>Quantible uses virtual money only. No real funds are deposited or traded.</p>
        </div>
      </section>
      <footer className="login-footer">
        <span>© 2026 Quantible</span>
        <span>Educational trading simulator</span>
      </footer>
    </main>
  )
}

export default function App() {
  const [signedIn, setSignedIn] = useState(false)
  const [page, setPage] = useState<Page>('dashboard')
  const [apiConnected, setApiConnected] = useState(true)
  const content = useMemo(() => {
    if (page === 'dashboard') return <Dashboard setPage={setPage} apiConnected={apiConnected} />
    if (page === 'stock') return <StockDetail setPage={setPage} apiConnected={apiConnected} />
    if (page === 'portfolio') return <Portfolio />
    if (page === 'watchlists') return <Watchlists setPage={setPage} />
    if (page === 'chat') return <Chat />
    return <Settings apiConnected={apiConnected} setApiConnected={setApiConnected} />
  }, [page, apiConnected])

  if (!signedIn) return <Login onLogin={() => setSignedIn(true)} />
  return <AppShell page={page} setPage={setPage} apiConnected={apiConnected}>{content}</AppShell>
}

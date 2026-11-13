/** Browser-local watchlists; no backend or real-time quote service. */
export type Watchlist = { id: string; name: string; symbols: string[] }
export type WatchlistState = { lists: Watchlist[]; activeId: string }
const KEY = 'quantible-demo-watchlists-v1'
export const initialWatchlists = (): WatchlistState => ({
  activeId: 'morning',
  lists: [
    { id: 'morning', name: 'Morning gappers', symbols: ['SLN', 'YMAT', 'MASK', 'AAME', 'NVDA', 'TSLA'] },
    { id: 'smallcap', name: 'Small-cap momentum', symbols: ['SLN', 'YMAT', 'MASK'] },
    { id: 'earnings', name: 'Earnings week', symbols: ['AAPL', 'MSFT', 'AMD'] },
  ],
})
export const cleanSymbol = (input: string) => input.trim().toUpperCase()
export function loadWatchlists(userId: string): WatchlistState {
  try {
    const raw = localStorage.getItem(`${KEY}:${userId}`)
    if (!raw) return initialWatchlists()
    const parsed = JSON.parse(raw) as WatchlistState
    if (!Array.isArray(parsed.lists) || !parsed.lists.length || !parsed.lists.every(list =>
      typeof list.id === 'string' && typeof list.name === 'string' && Array.isArray(list.symbols) &&
      list.symbols.every(symbol => typeof symbol === 'string' && /^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol))
    )) return initialWatchlists()
    const activeId = parsed.lists.some(list => list.id === parsed.activeId) ? parsed.activeId : parsed.lists[0].id
    return { lists: parsed.lists, activeId }
  } catch { return initialWatchlists() }
}
export function saveWatchlists(state: WatchlistState, userId: string): void {
  try { localStorage.setItem(`${KEY}:${userId}`, JSON.stringify(state)) } catch { /* App still works without local storage. */ }
}
export function addSymbol(state: WatchlistState, id: string, input: string): { next?: WatchlistState; error?: string } {
  const symbol = cleanSymbol(input)
  if (!/^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol)) return { error: 'Enter a valid ticker (1–10 characters, e.g. AAPL).' }
  const target = state.lists.find(list => list.id === id)
  if (!target) return { error: 'Select a watchlist first.' }
  if (target.symbols.includes(symbol)) return { error: `${symbol} is already on ${target.name}.` }
  return { next: { ...state, lists: state.lists.map(list => list.id === id ? { ...list, symbols: [...list.symbols, symbol] } : list) } }
}
export function removeSymbol(state: WatchlistState, id: string, symbol: string): WatchlistState {
  return { ...state, lists: state.lists.map(list => list.id === id ? { ...list, symbols: list.symbols.filter(s => s !== symbol) } : list) }
}
export function createList(state: WatchlistState, input: string): { next?: WatchlistState; error?: string } {
  const name = input.trim()
  if (!name || name.length > 40) return { error: 'Choose a watchlist name between 1 and 40 characters.' }
  if (state.lists.some(list => list.name.toLowerCase() === name.toLowerCase())) return { error: 'A watchlist already has that name.' }
  const id = `list-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  return { next: { activeId: id, lists: [...state.lists, { id, name, symbols: [] }] } }
}
export function renameList(state: WatchlistState, id: string, input: string): { next?: WatchlistState; error?: string } {
  const name = input.trim()
  if (!name || name.length > 40) return { error: 'Choose a watchlist name between 1 and 40 characters.' }
  if (state.lists.some(list => list.id !== id && list.name.toLowerCase() === name.toLowerCase())) return { error: 'A watchlist already has that name.' }
  return { next: { ...state, lists: state.lists.map(list => list.id === id ? { ...list, name } : list) } }
}

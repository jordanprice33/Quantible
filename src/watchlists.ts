/** Browser-local watchlists; no backend or real-time quote service. */
export type Watchlist = { id: string; name: string; symbols: string[] }
export type PriceAlert = { direction: 'above' | 'below'; target: number }
export type WatchlistState = { lists: Watchlist[]; activeId: string; alerts?: Record<string, PriceAlert> }
export const alertKey = (listId: string, symbol: string) => `${listId}:${symbol}`
const KEY = 'quantible-demo-watchlists-v1'
export const initialWatchlists = (): WatchlistState => ({
  activeId: 'morning',
  alerts: {},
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
    const alerts: Record<string, PriceAlert> = {}
    if (parsed.alerts && typeof parsed.alerts === 'object') {
      for (const [key, alert] of Object.entries(parsed.alerts)) {
        const item = alert as PriceAlert
        if (item && (item.direction === 'above' || item.direction === 'below') &&
          typeof item.target === 'number' && Number.isFinite(item.target) && item.target > 0 &&
          parsed.lists.some(list => list.symbols.some(symbol => key === alertKey(list.id, symbol)))) {
          alerts[key] = item
        }
      }
    }
    return { lists: parsed.lists, activeId, alerts }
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
  const alerts = { ...state.alerts }
  delete alerts[alertKey(id, symbol)]
  return { ...state, alerts, lists: state.lists.map(list => list.id === id ? { ...list, symbols: list.symbols.filter(s => s !== symbol) } : list) }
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

/** Delete a list and its alerts. Keep at least one list for the existing UI. */
export function deleteList(state: WatchlistState, id: string): { next?: WatchlistState; error?: string } {
  if (!state.lists.some(list => list.id === id)) return { error: 'Watchlist not found.' }
  if (state.lists.length < 2) return { error: 'Create another watchlist before deleting your last one.' }
  const lists = state.lists.filter(list => list.id !== id)
  const alerts = Object.fromEntries(Object.entries(state.alerts ?? {}).filter(([key]) => !key.startsWith(`${id}:`)))
  return { next: { lists, activeId: state.activeId === id ? lists[0].id : state.activeId, alerts } }
}

export function setPriceAlert(state: WatchlistState, listId: string, symbol: string, direction: 'above' | 'below', target: number): { next?: WatchlistState; error?: string } {
  if (!state.lists.some(list => list.id === listId && list.symbols.includes(symbol))) return { error: 'Select a stock in your watchlist first.' }
  if (!Number.isFinite(target) || target <= 0 || target > 1_000_000_000) return { error: 'Enter a target price greater than $0.' }
  return { next: { ...state, alerts: { ...state.alerts, [alertKey(listId, symbol)]: { direction, target } } } }
}

export function clearPriceAlert(state: WatchlistState, listId: string, symbol: string): WatchlistState {
  const alerts = { ...state.alerts }
  delete alerts[alertKey(listId, symbol)]
  return { ...state, alerts }
}

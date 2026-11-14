/** Per-user Supabase snapshots for the educational simulation.
 * Client-side demo balances are NOT tamper-proof; there is no real brokerage integration.
 * Optimistic revisions prevent silently overwriting another tab/device's newer edit.
 */
import { supabase } from './supabase'
import { Account, initialAccount, settleDue } from './trading'
import { WatchlistState, initialWatchlists } from './watchlists'

export type StorageKind = 'account' | 'watchlists'
const TABLES: Record<StorageKind, string> = {
  account: 'quantible_account_state',
  watchlists: 'quantible_watchlist_state',
}
export type CloudSnapshot<T> = { data: T; version: number }

export function validAccount(input: unknown): input is Account {
  if (!input || typeof input !== 'object') return false
  const a = input as Account
  return Number.isFinite(a.settledCash) && a.settledCash >= 0 && Number.isFinite(a.unsettledCash) && a.unsettledCash >= 0 &&
    Array.isArray(a.positions) && a.positions.every(p => typeof p.ticker === 'string' && Number.isSafeInteger(p.shares) && p.shares > 0 && Number.isFinite(p.averageCost) && p.averageCost >= 0) &&
    Array.isArray(a.transactions) && a.transactions.every(t => typeof t.id === 'string' && typeof t.timestamp === 'string' && typeof t.ticker === 'string' && (t.side === 'buy' || t.side === 'sell') && Number.isSafeInteger(t.shares) && t.shares > 0 && Number.isFinite(t.price) && Number.isFinite(t.total) && typeof t.settlementDate === 'string')
}
export function validWatchlists(input: unknown): input is WatchlistState {
  if (!input || typeof input !== 'object') return false
  const a = input as WatchlistState
  return Array.isArray(a.lists) && a.lists.length > 0 && a.lists.every(l => typeof l.id === 'string' && typeof l.name === 'string' && Array.isArray(l.symbols) && l.symbols.every(s => typeof s === 'string')) &&
    typeof a.activeId === 'string' && a.lists.some(l => l.id === a.activeId) && (!a.alerts || (typeof a.alerts === 'object' && Object.values(a.alerts).every(x => x && (x.direction === 'above' || x.direction === 'below') && Number.isFinite(x.target))))
}
export function validate<T>(kind: StorageKind, value: unknown): T {
  if (kind === 'account' && validAccount(value)) return settleDue(value) as T
  if (kind === 'watchlists' && validWatchlists(value)) return value as T
  throw new Error(`Invalid ${kind} data returned by Supabase. No data was overwritten.`)
}

/** The first login imports existing per-user browser data if no cloud row exists. */
export async function loadOrImport<T>(kind: StorageKind, userId: string, local: T): Promise<CloudSnapshot<T>> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const table = TABLES[kind]
  const { data, error } = await supabase.from(table).select('payload,version').eq('user_id', userId).maybeSingle()
  if (error) throw error
  if (data) return { data: validate<T>(kind, data.payload), version: data.version as number }
  // New account: use local browser data only if it passes validation; otherwise defaults.
  const chosen = (kind === 'account' ? (validAccount(local) ? local : initialAccount()) : (validWatchlists(local) ? local : initialWatchlists())) as T
  const { data: inserted, error: insertError } = await supabase.from(table)
    .insert({ user_id: userId, payload: chosen, version: 1 }).select('payload,version').single()
  if (insertError) {
    // Another tab might have initialized the same row first. Never overwrite it.
    const { data: existing, error: readError } = await supabase.from(table).select('payload,version').eq('user_id', userId).maybeSingle()
    if (readError || !existing) throw insertError
    return { data: validate<T>(kind, existing.payload), version: existing.version as number }
  }
  return { data: validate<T>(kind, inserted.payload), version: inserted.version as number }
}

/** Returns null on revision conflict, never overwrites a newer server version. */
export async function saveSnapshot<T>(kind: StorageKind, userId: string, next: T, expected: number): Promise<CloudSnapshot<T> | null> {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from(TABLES[kind])
    .update({ payload: next, version: expected + 1, updated_at: new Date().toISOString() })
    .eq('user_id', userId).eq('version', expected)
    .select('payload,version').maybeSingle()
  if (error) throw error
  if (!data) return null
  return { data: validate<T>(kind, data.payload), version: data.version as number }
}

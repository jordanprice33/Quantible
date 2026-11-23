import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

type UnreadRow = { room_id: string; unread_count: number }

/** Unread counts belong to the signed-in account and live in Supabase, not localStorage. */
export function useChatUnread(userId: string) {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [error, setError] = useState('')
  const request = useRef(0)

  const refresh = useCallback(async () => {
    if (!supabase || !userId) return
    const id = ++request.current
    const { data, error: failure } = await supabase.rpc('quantible_chat_unread_counts')
    if (id !== request.current) return
    if (failure) {
      setError('Unread message counts unavailable. Run FEATURE_11_SUPABASE.sql in Supabase.')
      return
    }
    const next: Record<string, number> = {}
    for (const row of (data ?? []) as UnreadRow[]) {
      next[row.room_id] = Math.max(0, Number(row.unread_count) || 0)
    }
    setCounts(next)
    setError('')
  }, [userId])

  const markRead = useCallback(async (roomId: string) => {
    if (!supabase || !userId || !roomId || document.visibilityState !== 'visible') return
    const { error: failure } = await supabase.rpc('quantible_chat_mark_read', { p_room_id: roomId })
    if (failure) {
      setError('Could not save read status. Check the Feature 11 Supabase setup.')
      return
    }
    // Invalidate any older in-flight count requests.
    request.current += 1
    setCounts(previous => ({ ...previous, [roomId]: 0 }))
    void refresh()
  }, [userId, refresh])

  useEffect(() => {
    if (!supabase || !userId) return
    const client = supabase
    let active = true
    void refresh()
    const check = () => { if (active && document.visibilityState === 'visible') void refresh() }
    const channel = client.channel(`quantible-unread-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, check)
      .subscribe()
    const timer = window.setInterval(check, 20000) // fallback if realtime is disconnected
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      active = false
      request.current += 1
      window.clearInterval(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
      void client.removeChannel(channel)
    }
  }, [userId, refresh])

  return {
    counts,
    total: Object.values(counts).reduce((sum, number) => sum + number, 0),
    error,
    markRead,
    refresh,
  }
}

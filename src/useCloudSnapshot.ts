import { useCallback, useEffect, useRef, useState } from 'react'
import { loadOrImport, saveSnapshot, StorageKind } from './cloudStorage'

/** One in-flight save per dataset. Uncommitted changes are never silently reported as saved. */
export function useCloudSnapshot<T>(kind: StorageKind, userId: string, localRead: (id: string) => T, localWrite: (value: T, id: string) => void) {
  const [value, setValue] = useState<T>(() => localRead(userId))
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const version = useRef(0)
  const inFlight = useRef(false)
  const current = useRef(value)

  const reload = useCallback(async () => {
    if (inFlight.current) return
    setReady(false)
    setError('')
    try {
      const loaded = await loadOrImport<T>(kind, userId, localRead(userId))
      version.current = loaded.version
      current.current = loaded.data
      setValue(loaded.data)
      localWrite(loaded.data, userId)
      setReady(true)
    } catch (err) {
      setError(`Could not load your ${kind} from Supabase: ${err instanceof Error ? err.message : String(err)}. No local data has been deleted.`)
    }
  }, [kind, userId, localRead, localWrite])

  useEffect(() => { void reload() }, [reload])

  const apply = useCallback(async (next: T): Promise<boolean> => {
    if (!ready || inFlight.current || error) return false
    inFlight.current = true
    setSaving(true)
    // Optimistic UI, but no "saved" confirmation until database accepts the revision.
    setValue(next)
    try {
      const saved = await saveSnapshot(kind, userId, next, version.current)
      if (!saved) throw new Error('Another tab or device saved newer data. Your change was not applied. Reload the cloud version before editing again.')
      version.current = saved.version
      current.current = saved.data
      setValue(saved.data)
      localWrite(saved.data, userId)
      return true
    } catch (err) {
      // Roll back the optimistic edit instead of leaving unsaved values on screen.
      setValue(current.current)
      setError(`Unable to save ${kind}: ${err instanceof Error ? err.message : String(err)}. Your last cloud-saved version is preserved. Press Retry to reload.`)
      return false
    } finally {
      inFlight.current = false
      setSaving(false)
    }
  }, [ready, error, kind, userId, localWrite])

  return { value, apply, ready, saving, error, reload }
}

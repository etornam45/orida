import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { errorMessage } from './api'

/** Loads data on mount and whenever `key` changes; `reload` refetches. */
export function useLoad<T>(load: () => Promise<T>, key = '') {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // Only the latest request may write state, and nothing writes after unmount.
  const latest = useRef(0)

  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for everything `load` reads.
  const reload = useCallback(async () => {
    const id = ++latest.current
    setLoading(true)
    try {
      const result = await load()
      if (id !== latest.current) return
      setData(result)
      setError(null)
    } catch (caught) {
      if (id !== latest.current) return
      setError(errorMessage(caught))
    } finally {
      if (id === latest.current) setLoading(false)
    }
  }, [key])

  useEffect(() => {
    void reload()
    return () => {
      latest.current++
    }
  }, [reload])

  return { data, error, loading, reload }
}

/** What a dialog is about. Closing keeps the target so the exit animation still shows its text. */
export function useDialogTarget<T>() {
  const [target, setTarget] = useState<T | null>(null)
  const [open, setOpen] = useState(false)

  const show = useCallback((next: T) => {
    setTarget(next)
    setOpen(true)
  }, [])
  const close = useCallback(() => setOpen(false), [])

  return { target, open, show, close, setOpen }
}

/** Runs a mutation, toasts the outcome, then reloads the list. Resolves to whether it worked. */
export function useAction(reload: () => Promise<void>) {
  const [busy, setBusy] = useState(false)

  const run = useCallback(
    async (action: () => Promise<unknown>, success?: string) => {
      setBusy(true)
      try {
        await action()
        if (success) toast.success(success)
        await reload()
        return true
      } catch (caught) {
        toast.error(errorMessage(caught))
        return false
      } finally {
        setBusy(false)
      }
    },
    [reload],
  )

  return { run, busy }
}

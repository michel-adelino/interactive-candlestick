import { useEffect, useState } from 'react'
import { loadSession, saveSession } from '../lib/storage'
import type { Session } from '../types'

export function useSession() {
  const [session, setSession] = useState<Session>(() => loadSession())

  useEffect(() => {
    saveSession(session)
  }, [session])

  const patch = (partial: Partial<Session>) => {
    setSession((current) => ({ ...current, ...partial }))
  }

  return { session, patch }
}

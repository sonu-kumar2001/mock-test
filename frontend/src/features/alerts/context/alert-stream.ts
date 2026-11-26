import { createContext, useContext } from 'react'
import type { StreamState } from './stream-state'
export const AlertStreamContext = createContext<
  (StreamState & { reconnect: () => void }) | null
>(null)
export function useAlertStream() {
  const stream = useContext(AlertStreamContext)
  if (!stream) throw new Error('AlertStreamProvider is missing')
  return stream
}

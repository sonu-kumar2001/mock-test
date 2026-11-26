import { useContext, useEffect, useRef } from 'react'
import { ToastContext } from './toast-context'

// Persistent fallback surfaces retain their own recovery UI. Announce an
// incident once rather than on every render, including Strict Mode remounts.
export function useErrorToast(message: string | null) {
  const notify = useContext(ToastContext)
  const previous = useRef<string | null>(null)
  useEffect(() => {
    if (message && message !== previous.current)
      notify?.({ tone: 'danger', message })
    previous.current = message
  }, [message, notify])
}

import { createContext, useContext } from 'react'
export type ToastMessage = {
  title?: string
  message: string
  tone?: 'info' | 'success' | 'danger'
  durationMs?: number
}
export const ToastContext = createContext<
  ((toast: ToastMessage) => void) | null
>(null)
export const ToastHostContext = createContext<
  ((host: HTMLElement) => () => void) | null
>(null)
export function useToast() {
  const notify = useContext(ToastContext)
  if (!notify) throw new Error('useToast requires ToastProvider')
  return notify
}

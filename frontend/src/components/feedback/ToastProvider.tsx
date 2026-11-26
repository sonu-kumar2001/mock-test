import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react'
import { IconButton } from '../actions/Button'
import {
  ToastContext,
  ToastHostContext,
  type ToastMessage,
} from './toast-context'
import { useToastLifecycle } from './useToastLifecycle'
import './toast.scss'
type ToastItem = ToastMessage & { id: number }
const presentation = {
  success: { title: 'Success', Icon: CheckCircle2 },
  danger: { title: 'Attention needed', Icon: CircleAlert },
  info: { title: 'Notification', Icon: Info },
}
function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastItem
  onDismiss: (id: number) => void
}) {
  const tone = toast.tone ?? 'info'
  const { title, Icon } = presentation[tone]
  const durationMs = Math.max(
    5000,
    toast.durationMs ?? (tone === 'danger' ? 7000 : 5000),
  )
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const remove = useCallback(() => onDismiss(toast.id), [toast.id, onDismiss])
  const { phase, progressRef, dismiss } = useToastLifecycle({
    durationMs,
    paused: hovered || focused,
    onRemove: remove,
  })
  return (
    <li
      className={`toast toast--${tone}`}
      data-phase={phase}
      aria-hidden={phase === 'exiting' ? true : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false)
      }}
    >
      <span className="toast__icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <div className="toast__copy">
        <strong>{toast.title ?? title}</strong>
        <p>{toast.message}</p>
      </div>
      <IconButton
        className="toast__close"
        label="Dismiss notification"
        variant="ghost"
        onClick={dismiss}
        disabled={phase === 'exiting'}
      >
        <X aria-hidden="true" />
      </IconButton>
      <span className="toast__progress" aria-hidden="true">
        <span className="toast__progress-fill" ref={progressRef} />
      </span>
    </li>
  )
}
export function ToastProvider({ children }: PropsWithChildren) {
  const sequence = useRef(0)
  const [viewport] = useState(() => document.createElement('div'))
  const hosts = useRef<HTMLElement[]>([])
  const mounted = useRef(true)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [announcement, setAnnouncement] = useState({ id: 0, message: '' })
  // Move one portal container into the modal top layer without remounting
  // notifications or restarting their dismissal timers.
  const registerHost = useCallback(
    (host: HTMLElement) => {
      hosts.current.push(host)
      host.appendChild(viewport)
      return () => {
        hosts.current = hosts.current.filter((item) => item !== host)
        if (!mounted.current) {
          viewport.remove()
          return
        }
        const activeHost = hosts.current.at(-1) ?? document.body
        activeHost.appendChild(viewport)
      }
    },
    [viewport],
  )
  useLayoutEffect(() => {
    mounted.current = true
    const activeHost = hosts.current.at(-1) ?? document.body
    activeHost.appendChild(viewport)
    return () => {
      mounted.current = false
      viewport.remove()
    }
  }, [viewport])
  const dismiss = useCallback(
    (id: number) =>
      setToasts((items) => items.filter((item) => item.id !== id)),
    [],
  )
  const notify = useCallback((message: ToastMessage) => {
    const id = ++sequence.current
    setToasts((items) => [...items.slice(-3), { ...message, id }])
    const title = message.title ?? presentation[message.tone ?? 'info'].title
    setAnnouncement({ id, message: `${title}: ${message.message}` })
  }, [])
  return (
    <ToastContext value={notify}>
      <ToastHostContext value={registerHost}>
        {children}
        {createPortal(
          <>
            <div
              className="visually-hidden"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <span key={announcement.id}>{announcement.message}</span>
            </div>
            <ol
              className="toast-stack"
              aria-label="Notifications"
              data-selection-preserve
            >
              {toasts.map((toast) => (
                <Toast key={toast.id} toast={toast} onDismiss={dismiss} />
              ))}
            </ol>
          </>,
          viewport,
        )}
      </ToastHostContext>
    </ToastContext>
  )
}

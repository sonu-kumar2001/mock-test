import {
  useContext,
  useLayoutEffect,
  useId,
  useRef,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'
import { IconButton } from '../actions/Button'
import { ToastHostContext } from '../feedback/toast-context'
import './dialog.scss'

export function Dialog({
  open,
  title,
  onClose,
  children,
  footer,
  placement = 'center',
  size = 'default',
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  placement?: 'center' | 'end' | 'start'
  size?: 'default' | 'wide'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const registerToastHost = useContext(ToastHostContext)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog || !open) return
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    dialog.showModal()
    const releaseToastHost = registerToastHost?.(dialog)
    document.body.style.overflow = 'hidden'
    return () => {
      // Let the native dialog release focus before moving its toast controls.
      dialog.close()
      releaseToastHost?.()
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected)
        previousFocus.focus()
    }
  }, [open, registerToastHost])
  return (
    <dialog
      ref={ref}
      className={`dialog dialog--${placement}${size === 'wide' ? ' dialog--wide' : ''}`}
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button, a[href], input, select, textarea, [tabindex]',
          ),
        ).filter(
          (element) =>
            element.tabIndex >= 0 &&
            !element.matches(':disabled') &&
            element.getClientRects().length > 0,
        )
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (!first || !last) {
          event.preventDefault()
          event.currentTarget.focus()
          return
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (
          !event.shiftKey &&
          (document.activeElement === last ||
            document.activeElement === event.currentTarget)
        ) {
          event.preventDefault()
          first.focus()
        }
      }}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={(event) => {
        if (open && !event.currentTarget.open) onClose()
      }}
    >
      <div className="dialog__header">
        <h2 id={titleId}>{title}</h2>
        <IconButton label="Close dialog" variant="ghost" onClick={onClose}>
          <X aria-hidden="true" />
        </IconButton>
      </div>
      <div className="dialog__body">{children}</div>
      {footer && <div className="dialog__footer">{footer}</div>}
    </dialog>
  )
}

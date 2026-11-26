import { useEffect } from 'react'

export function useOutsideSelection(active: boolean, onDismiss: () => void) {
  useEffect(() => {
    if (!active) return
    const handleClick = (event: MouseEvent) => {
      if (event.button !== 0) return
      const insideSelection = event
        .composedPath()
        .some(
          (target) =>
            target instanceof Element &&
            target.matches('[data-selection-preserve], dialog[open]'),
        )
      if (!insideSelection) onDismiss()
    }
    // Capture also sees clicks stopped by unrelated controls. Maps protect
    // their subtree and use Leaflet background clicks to distinguish dragging.
    document.addEventListener('click', handleClick, true)
    return () => document.removeEventListener('click', handleClick, true)
  }, [active, onDismiss])
}

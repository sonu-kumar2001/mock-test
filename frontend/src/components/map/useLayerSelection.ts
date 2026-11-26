import { useEffect, type RefObject } from 'react'
type LayerElement = { getElement: () => Element | undefined }
export function useLayerSelection(
  ref: RefObject<LayerElement | null>,
  label: string,
  onSelect?: () => void,
  selected = false,
) {
  useEffect(() => {
    const element = ref.current?.getElement()
    if (!element || !onSelect) return
    element.setAttribute('role', 'button')
    element.setAttribute('tabindex', '0')
    element.setAttribute('aria-label', label)
    element.setAttribute('aria-pressed', String(selected))
    const handleKey = (event: Event) => {
      if (
        event instanceof KeyboardEvent &&
        (event.key === 'Enter' || event.key === ' ')
      ) {
        event.preventDefault()
        onSelect()
      }
    }
    element.addEventListener('keydown', handleKey)
    return () => {
      element.removeEventListener('keydown', handleKey)
      element.removeAttribute('role')
      element.removeAttribute('tabindex')
      element.removeAttribute('aria-label')
      element.removeAttribute('aria-pressed')
    }
  }, [ref, label, onSelect, selected])
}

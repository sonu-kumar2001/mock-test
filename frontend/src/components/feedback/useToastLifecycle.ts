import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

type ToastPhase = 'entering' | 'visible' | 'exiting'
const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia?.(reducedMotionQuery)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}
function prefersReducedMotion() {
  return window.matchMedia?.(reducedMotionQuery).matches ?? false
}

export function useToastLifecycle({
  durationMs,
  paused,
  onRemove,
}: {
  durationMs: number
  paused: boolean
  onRemove: () => void
}) {
  const reducedMotion = useSyncExternalStore(
    subscribeToMotion,
    prefersReducedMotion,
    () => false,
  )
  const [phase, setPhase] = useState<ToastPhase>(
    reducedMotion ? 'visible' : 'entering',
  )
  const remaining = useRef(durationMs)
  const progressRef = useRef<HTMLSpanElement>(null)
  const progressAnimation = useRef<Animation | null>(null)
  const dismiss = useCallback(() => setPhase('exiting'), [])

  useLayoutEffect(() => {
    const progress = progressRef.current
    if (reducedMotion || !progress?.animate) return
    // The browser animates the transform without React updates. Unlike a CSS
    // animation tied to insertion, this animation survives moving the portal.
    const animation = progress.animate(
      [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
      { duration: durationMs, easing: 'linear', fill: 'both' },
    )
    animation.pause()
    animation.currentTime = durationMs - remaining.current
    progressAnimation.current = animation
    return () => {
      animation.cancel()
      progressAnimation.current = null
    }
  }, [durationMs, reducedMotion])

  useLayoutEffect(() => {
    if (phase === 'visible') return
    // These timers also finish transitions when animation events are absent.
    const transitionMs = phase === 'entering' ? 240 : 180
    const timer = setTimeout(
      () => {
        if (phase === 'entering') setPhase('visible')
        else onRemove()
      },
      reducedMotion ? 0 : transitionMs,
    )
    return () => clearTimeout(timer)
  }, [phase, reducedMotion, onRemove])

  useLayoutEffect(() => {
    if (phase !== 'visible') return
    const animation = progressAnimation.current
    if (animation) {
      animation.currentTime = durationMs - remaining.current
      if (paused) animation.pause()
      else animation.play()
    }
    if (paused) return
    const startedAt = Date.now()
    const timer = setTimeout(dismiss, remaining.current)
    return () => {
      clearTimeout(timer)
      remaining.current = Math.max(
        0,
        remaining.current - (Date.now() - startedAt),
      )
      if (animation && animation === progressAnimation.current) {
        animation.pause()
        animation.currentTime = durationMs - remaining.current
      }
    }
  }, [phase, paused, durationMs, reducedMotion, dismiss])

  return { phase, progressRef, dismiss }
}

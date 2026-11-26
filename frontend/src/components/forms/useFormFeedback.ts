import { useCallback } from 'react'
import { useToast } from '../feedback/toast-context'

export function useFormFeedback() {
  const notify = useToast()
  const onInvalid = useCallback(() => {
    notify({
      tone: 'danger',
      message: 'Check the highlighted fields and try again.',
    })
  }, [notify])
  return { notify, onInvalid }
}

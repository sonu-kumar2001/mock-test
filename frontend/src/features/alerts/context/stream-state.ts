import type { ConnectionStatus } from '../../../lib/realtime/socket-client'
import type { LiveAlert } from '../schemas/live-alert'
export type StreamState = {
  items: LiveAlert[]
  status: ConnectionStatus
  protocolError: boolean
}
export const initialStreamState: StreamState = {
  items: [],
  status: 'connecting',
  protocolError: false,
}
type Action =
  | { type: 'status'; status: ConnectionStatus }
  | { type: 'alert'; alert: LiveAlert }
  | { type: 'protocol-error' }
export function streamReducer(state: StreamState, action: Action): StreamState {
  if (action.type === 'status') return { ...state, status: action.status }
  if (action.type === 'protocol-error') return { ...state, protocolError: true }
  return {
    ...state,
    items: [action.alert, ...state.items].slice(0, 200),
    protocolError: false,
  }
}
export function createAlertLedger() {
  const ids = new Set<string>(),
    ordered: string[] = []
  return {
    accept: (id: string) => {
      if (ids.has(id)) return false
      ids.add(id)
      ordered.push(id)
      if (ordered.length > 2000) {
        const expired = ordered.shift()
        if (expired) ids.delete(expired)
      }
      return true
    },
  }
}

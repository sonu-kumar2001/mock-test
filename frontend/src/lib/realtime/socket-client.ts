export type ConnectionStatus =
  'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'stopped'
export type SocketPort = Pick<
  WebSocket,
  'addEventListener' | 'removeEventListener' | 'close'
>
type Options = {
  url: string
  onStatus: (status: ConnectionStatus) => void
  onMessage: (data: unknown) => void
  onReconnect: () => void
  factory?: (url: string) => SocketPort
  isOnline?: () => boolean
  events?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>
  random?: () => number
}
export function startSocketClient(options: Options) {
  const factory = options.factory ?? ((url: string) => new WebSocket(url)),
    isOnline = options.isOnline ?? (() => navigator.onLine),
    events = options.events ?? window,
    random = options.random ?? Math.random
  let stopped = false,
    generation = 0,
    attempts = 0,
    hasOpened = false
  let retryTimer: ReturnType<typeof setTimeout> | undefined,
    connectTimer: ReturnType<typeof setTimeout> | undefined
  let release: (() => void) | undefined
  const clearTimers = () => {
    clearTimeout(retryTimer)
    clearTimeout(connectTimer)
    retryTimer = undefined
    connectTimer = undefined
  }
  const disconnect = () => {
    generation += 1
    const cleanup = release
    release = undefined
    cleanup?.()
    clearTimeout(connectTimer)
  }
  const schedule = () => {
    if (stopped) return
    if (!isOnline()) {
      options.onStatus('disconnected')
      return
    }
    options.onStatus('reconnecting')
    const delay =
      Math.min(30_000, 1000 * 2 ** Math.min(attempts++, 5)) *
      (1 + random() * 0.2)
    retryTimer = setTimeout(() => {
      retryTimer = undefined
      connect()
    }, delay)
  }
  const connect = () => {
    if (stopped || release) return
    if (!isOnline()) {
      options.onStatus('disconnected')
      return
    }
    options.onStatus('connecting')
    const token = ++generation
    let socket: SocketPort
    try {
      socket = factory(options.url)
    } catch {
      schedule()
      return
    }
    const current = () => !stopped && token === generation
    const failure = () => {
      if (!current()) return
      disconnect()
      schedule()
    }
    const open = () => {
      if (!current()) return
      clearTimeout(connectTimer)
      attempts = 0
      options.onStatus('connected')
      if (hasOpened) options.onReconnect()
      hasOpened = true
    }
    const message = (event: Event) => {
      if (current() && event instanceof MessageEvent)
        options.onMessage(event.data as unknown)
    }
    socket.addEventListener('open', open)
    socket.addEventListener('message', message)
    socket.addEventListener('close', failure)
    socket.addEventListener('error', failure)
    release = () => {
      socket.removeEventListener('open', open)
      socket.removeEventListener('message', message)
      socket.removeEventListener('close', failure)
      socket.removeEventListener('error', failure)
      socket.close()
    }
    connectTimer = setTimeout(failure, 10_000)
  }
  const offline = () => {
    clearTimers()
    disconnect()
    if (!stopped) options.onStatus('disconnected')
  }
  const online = () => {
    if (stopped || release) return
    clearTimers()
    connect()
  }
  events.addEventListener('offline', offline)
  events.addEventListener('online', online)
  connect()
  return {
    reconnect: () => {
      if (stopped) return
      clearTimers()
      disconnect()
      attempts = 0
      connect()
    },
    stop: () => {
      if (stopped) return
      stopped = true
      clearTimers()
      disconnect()
      events.removeEventListener('offline', offline)
      events.removeEventListener('online', online)
      options.onStatus('stopped')
    },
  }
}

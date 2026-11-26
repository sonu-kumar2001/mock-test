export type FailureKind =
  'http' | 'network' | 'timeout' | 'protocol' | 'cancelled'
export class RequestError extends Error {
  readonly kind: FailureKind
  readonly status: number | undefined
  readonly code: string | undefined
  readonly timeNs: string | undefined
  constructor(
    kind: FailureKind,
    message: string,
    status?: number,
    code?: string,
    timeNs?: string,
  ) {
    super(message)
    this.name = 'RequestError'
    this.kind = kind
    this.status = status
    this.code = code
    this.timeNs = timeNs
  }
}
export function shouldRetryRead(failureCount: number, error: unknown) {
  return (
    failureCount < 1 &&
    error instanceof RequestError &&
    (error.kind === 'network' ||
      error.kind === 'timeout' ||
      (error.kind === 'http' &&
        error.status !== undefined &&
        error.status >= 500))
  )
}

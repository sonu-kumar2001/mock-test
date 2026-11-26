type Job = { start: () => void }
// Query-key deduplication prevents duplicate samples entering this bounded worker queue.
export function createReadScheduler(concurrency: number) {
  if (!Number.isInteger(concurrency) || concurrency < 1)
    throw new Error('Concurrency must be positive')
  let running = 0
  const queue: Job[] = []
  const pump = () => {
    while (running < concurrency && queue.length) queue.shift()?.start()
  }
  return function schedule<T>(
    task: () => Promise<T>,
    signal: AbortSignal,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const abortError = (): Error => {
        const reason: unknown = signal.reason
        return reason instanceof Error
          ? reason
          : new DOMException('Read cancelled', 'AbortError')
      }
      if (signal.aborted) {
        reject(abortError())
        return
      }
      const cancel = () => {
        const index = queue.indexOf(job)
        if (index !== -1) queue.splice(index, 1)
        signal.removeEventListener('abort', cancel)
        reject(abortError())
      }
      const job: Job = {
        start: () => {
          signal.removeEventListener('abort', cancel)
          if (signal.aborted) {
            reject(abortError())
            pump()
            return
          }
          running += 1
          Promise.resolve()
            .then(task)
            .then(resolve, reject)
            .finally(() => {
              running -= 1
              pump()
            })
            .catch(reject)
        },
      }
      signal.addEventListener('abort', cancel, { once: true })
      queue.push(job)
      pump()
    })
  }
}

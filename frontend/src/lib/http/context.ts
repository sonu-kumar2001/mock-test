import { createContext, useContext } from 'react'
import type { createHttpClient } from './client'
import type { createReadScheduler } from '../query/read-scheduler'
export type ApiDependencies = {
  request: ReturnType<typeof createHttpClient>
  scheduleRead: ReturnType<typeof createReadScheduler>
}
export const ApiContext = createContext<ApiDependencies | null>(null)
export function useApi() {
  const dependencies = useContext(ApiContext)
  if (!dependencies) throw new Error('API dependencies are missing')
  return dependencies
}

import type { ApiDependencies } from '../../../lib/http/context'
import { historyResponseSchema } from '../schemas/history'
import {
  defaultHistoryParameters,
  historySearchParameters,
} from '../data/history-parameters'
import type { HistoryParameters, HistoryPageResult } from '../types/history'
export const historyCountParameters: HistoryParameters = {
  ...defaultHistoryParameters,
  limit: 1,
}
const historyPageKey = (parameters: HistoryParameters) =>
  ['history', parameters] as const
export const historyKeys = {
  all: ['history'] as const,
  page: historyPageKey,
  count: historyPageKey(historyCountParameters),
}
export async function readHistory(
  request: ApiDependencies['request'],
  signal: AbortSignal,
  parameters: HistoryParameters,
): Promise<HistoryPageResult> {
  const response = await request(
    `/violations/history?${historySearchParameters(parameters).toString()}`,
    historyResponseSchema,
    { signal },
  )
  return {
    events: response.violations.map((event) => ({
      id: event.id,
      vehicleId: event.vehicle_id,
      vehicleNumber: event.vehicle_number,
      geofenceId: event.geofence_id,
      geofenceName: event.geofence_name,
      eventType: event.event_type,
      timestamp: event.timestamp,
      coordinate: { latitude: event.latitude, longitude: event.longitude },
    })),
    totalCount: response.total_count,
  }
}

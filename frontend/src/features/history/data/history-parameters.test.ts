import { expect, it } from 'vitest'
import {
  localDateTimeToTimestamp,
  toLocalDateTime,
} from '../../../lib/date-time'
import { appliedDateBound } from './history-dates'
import {
  defaultHistoryParameters,
  historySearchParameters,
  lastHistoryOffset,
  parseHistoryParameters,
  timestampMicroseconds,
} from './history-parameters'
import { historyFilterDraftSchema } from '../schemas/history-filters'
it('normalizes opaque IDs and defaults while rejecting invalid/repeated URL values', () => {
  expect(parseHistoryParameters(new URLSearchParams()).parameters).toEqual(
    defaultHistoryParameters,
  )
  expect(
    parseHistoryParameters(
      new URLSearchParams('vehicle_id=+Mixed%2FId+&limit=2&offset=4'),
    ).parameters,
  ).toMatchObject({ vehicleId: 'Mixed/Id', limit: 2, offset: 4 })
  for (const query of [
    'vehicle_id=',
    'geofence_id=bad%00id',
    'limit=0',
    'limit=501',
    'limit=1.5',
    'offset=-1',
    'offset=9007199254740993',
    'limit=1&limit=1',
    'other=x',
    'start_date=2026-11-13',
    'start_date=2026-11-13T10%3A00%3A00',
    'start_date=2026-11-13T11%3A00%3A00Z&end_date=2026-11-13T10%3A00%3A00Z',
  ])
    expect(
      parseHistoryParameters(new URLSearchParams(query)).parameters,
      query,
    ).toBeNull()
})
it('preserves exact inclusive offset-bearing bounds and serializes only supported API parameters', () => {
  const startDate = '2026-11-13T15:30:00.000123+05:30',
    endDate = '2026-11-13T10:00:00.000123Z'
  const params = {
    ...defaultHistoryParameters,
    vehicleId: 'v /+',
    geofenceId: 'g',
    startDate,
    endDate,
    limit: 1,
    offset: 1,
  }
  expect(
    parseHistoryParameters(historySearchParameters(params)).parameters,
  ).toEqual(params)
  expect(timestampMicroseconds(startDate)).toBe(timestampMicroseconds(endDate))
  expect(
    parseHistoryParameters(
      historySearchParameters({
        ...params,
        endDate: '2026-11-13T10:00:00.000122Z',
      }),
    ).parameters,
  ).toBeNull()
  expect(historySearchParameters(defaultHistoryParameters).toString()).toBe(
    'limit=50&offset=0',
  )
  expect(lastHistoryOffset(0, 50)).toBe(0)
  expect(lastHistoryOffset(101, 50)).toBe(100)
  expect(lastHistoryOffset(100, 50)).toBe(50)
})
it('converts local date-time controls to UTC without truncating unchanged precise URL bounds', () => {
  const timestamp = '2026-11-13T10:00:00.123456Z',
    local = toLocalDateTime(timestamp)
  expect(localDateTimeToTimestamp(local)).toBe('2026-11-13T10:00:00.123Z')
  expect(appliedDateBound(local, timestamp)).toBe(timestamp)
  expect(appliedDateBound('', timestamp)).toBeNull()
  expect(localDateTimeToTimestamp('2026-02-30T12:00')).toBeNull()
  expect(localDateTimeToTimestamp('not-a-date')).toBeNull()
  expect(
    historyFilterDraftSchema.safeParse({
      vehicleId: '',
      geofenceId: '',
      startLocal: '2026-11-14T12:00',
      endLocal: '2026-11-13T12:00',
    }).success,
  ).toBe(false)
})

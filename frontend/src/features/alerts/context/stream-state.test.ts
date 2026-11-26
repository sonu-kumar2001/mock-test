import { expect, it } from 'vitest'
import { parseLiveAlert } from '../schemas/live-alert'
import {
  createAlertLedger,
  initialStreamState,
  streamReducer,
} from './stream-state'
const frame = {
  event_id: 'notification-1',
  event_type: 'entry',
  timestamp: '2026-11-13T10:00:00Z',
  vehicle: {
    vehicle_id: 'vehicle-1',
    vehicle_number: 'TEST-1',
    driver_name: 'Driver',
  },
  geofence: {
    geofence_id: 'zone-1',
    geofence_name: 'Depot',
    category: 'restricted_zone',
  },
  location: { latitude: 0, longitude: 77 },
}
it('validates wire messages, maps names and preserves zero coordinates', () => {
  const alert = parseLiveAlert(JSON.stringify(frame))
  expect(alert).toMatchObject({
    eventId: 'notification-1',
    vehicleId: 'vehicle-1',
    coordinate: { latitude: 0, longitude: 77 },
  })
  for (const raw of [
    '{',
    42,
    JSON.stringify({ ...frame, event_type: 'breach' }),
    JSON.stringify({ ...frame, location: { latitude: 91, longitude: 0 } }),
    JSON.stringify({ ...frame, timestamp: 'yesterday' }),
  ])
    expect(parseLiveAlert(raw)).toBeNull()
})
it('bounds deduplication at 2000 IDs and keeps the latest 200 received alerts', () => {
  const ledger = createAlertLedger(),
    alert = parseLiveAlert(JSON.stringify(frame))!
  expect(ledger.accept('first')).toBe(true)
  expect(ledger.accept('first')).toBe(false)
  let state = initialStreamState
  for (let index = 0; index < 2001; index++) {
    ledger.accept(String(index))
    state = streamReducer(state, {
      type: 'alert',
      alert: { ...alert, eventId: String(index) },
    })
  }
  expect(ledger.accept('first')).toBe(true)
  expect(state.items).toHaveLength(200)
  expect(state.items[0]!.eventId).toBe('2000')
  expect(streamReducer(state, { type: 'protocol-error' }).protocolError).toBe(
    true,
  )
})

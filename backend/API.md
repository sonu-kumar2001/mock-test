# Backend API reference

Use `http://localhost:8080` for REST and `ws://localhost:8080/ws/alerts` for WebSocket connections. [Setup](../SETUP.md) explains Supabase and container configuration. Run only one API process against a database.

REST JSON responses include decimal-string `time_ns`. Errors contain `error.code`, `error.message` and `time_ns`. The server sends a generated `X-Request-ID` header for log correlation. Do not include secrets in request IDs; client-supplied IDs are not reused.

## Geofences

POST `/geofences`, with `Content-Type: application/json`:

```json
{
  "name": "Delivery depot",
  "description": "Main depot",
  "category": "delivery_zone",
  "coordinates": [[18,73],[18,74],[19,73],[18,73]]
}
```

Coordinates are `[latitude, longitude]`. Close the polygon explicitly. Categories are `delivery_zone`, `restricted_zone`, `toll_zone` and `customer_area`. Invalid geometry, missing fields and null characters in name/description return 400. Creation returns 201 with `id`, `name`, `status` and `time_ns`.

Same trimmed case-sensitive name, category and canonical polygon returns 409 `duplicate_geofence`; description changes, rotated/reversed rings and redundant vertices do not bypass detection. Different names, categories or polygons remain distinct.

GET `/geofences` or `/geofences?category=delivery_zone` returns `geofences` and `time_ns`. Each geofence has `id`, `name`, `description`, `coordinates`, `category` and `created_at`.

## Vehicles

POST `/vehicles`:

```json
{"vehicle_number":"KA-01-AB-1234","driver_name":"John Doe","vehicle_type":"truck","phone":"1234567890"}
```

All four fields are required strings; surrounding whitespace is trimmed. Types and phone formats are free-form. Success returns 201 with `id`, `vehicle_number`, `status` and `time_ns`. A number matching after case folding and trimming returns 409 `duplicate_vehicle`, leaving the original record unchanged.

GET `/vehicles` returns `vehicles` and `time_ns`. Records include `id`, `vehicle_number`, `driver_name`, `vehicle_type`, `phone`, `status` and `created_at`. No query filters are defined.

## Tracking

Replace example IDs with IDs returned by creation APIs. POST `/vehicles/location`:

```json
{"vehicle_id":"veh_example","latitude":18.2,"longitude":73.2,"timestamp":"2026-11-13T10:00:00Z"}
```

Success returns 200 with `vehicle_id`, `location_updated: true`, `current_geofences` and `time_ns`. Membership entries contain `geofence_id`, `geofence_name` and `status: "inside"`. Boundary points count as inside. The first sample starts with empty previous membership; unchanged membership creates no crossing.

An exact accepted retry returns its saved acceptance without another write, including after a newer location exists. New stale timestamps return 409 `stale_location`; different coordinates at an accepted time return 409 `location_conflict`. Timestamps require RFC 3339 timezone information and normalize to UTC microseconds. Unknown vehicles return 404.

GET `/vehicles/location/veh_example` returns `vehicle_id`, `vehicle_number`, `current_location`, `current_geofences` and `time_ns`. An unlocated vehicle has `current_location: null` and `current_geofences: []`. Located positions contain `latitude`, `longitude` and `timestamp`; memberships contain `geofence_id`, `geofence_name` and `category`.

## Alert rules

POST `/alerts/configure`:

```json
{"geofence_id":"geo_example","vehicle_id":"veh_example","event_type":"both"}
```

Omit `vehicle_id` for all vehicles; null or empty IDs are invalid. Directions are `entry`, `exit` and `both`. Referenced IDs must exist. Creation returns 201 with `alert_id`, `geofence_id`, optional `vehicle_id`, `event_type`, `status` and `time_ns`. An identical rule returns 409 `duplicate_alert_rule`.

GET `/alerts` accepts optional `geofence_id` and `vehicle_id` filters combined with AND. It returns `alerts` and `time_ns`. Each rule includes IDs, geofence name, direction, status, creation time and optional vehicle ID/number. Global rules omit vehicle fields; vehicle filtering selects stored vehicle-specific rules.

## Crossing history

GET `/violations/history?vehicle_id=veh_example&geofence_id=geo_example&limit=50&offset=0` accepts optional `vehicle_id`, `geofence_id`, `start_date`, `end_date`, `limit` and `offset`. Dates are inclusive RFC 3339 bounds. Limit defaults to 50 and ranges from 1 to 500; offset defaults to 0 and must be nonnegative. Filters combine with AND.

The response has `violations`, pre-pagination `total_count` and `time_ns`. Violations contain `id`, `vehicle_id`, `vehicle_number`, `geofence_id`, `geofence_name`, `event_type`, `latitude`, `longitude` and `timestamp`. Newest events come first, with descending ID ties. Every crossing is retained, including crossings without a matching notification rule. Empty collections are `[]`.

## Live alerts

Connect before posting new locations. In Postman use a WebSocket request; browsers must use an origin configured in `ALLOWED_ORIGINS`. No subscription command is required. Example message:

```json
{
  "event_id":"evt_example",
  "event_type":"entry",
  "timestamp":"2026-11-13T10:00:00Z",
  "vehicle":{"vehicle_id":"veh_example","vehicle_number":"KA-01-AB-1234","driver_name":"John Doe"},
  "geofence":{"geofence_id":"geo_example","geofence_name":"Delivery depot","category":"delivery_zone"},
  "location":{"latitude":18.2,"longitude":73.2}
}
```

Multiple matching rules produce one notification per crossing. Restricted zones also require a rule. Delivery is best effort; retries retain `event_id`, so clients deduplicate it. Dispatched messages are not replayed on reconnect. Refresh current position and history after reconnecting. Pending leases recover after crashes; hub acceptance is not proof of browser receipt.

The server handles ping/pong control traffic. Application commands close with 1008, oversized input with 1009, slow clients with best-effort 1013 and graceful shutdown with 1001. Ordinary GET without a WebSocket upgrade returns a timed JSON handshake error.

All POST requests require JSON, reject unknown/trailing fields and have a 1 MiB body limit. Invalid input is 400, unsupported methods 405 with `Allow`, missing references 404, conflicts 409, oversized requests 413, unsupported content types 415 and safe infrastructure failures 500/503. See setup instructions for startup and manual workflow verification. Automated backend tests are limited to tracking rules, atomic location recording/retries, alert dispatch/recovery and a package-boundary guard; run `go test ./...` from `backend/` when needed. Database, socket and restart acceptance is manual.

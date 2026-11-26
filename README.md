# Geofencing & Real-time Alert System

Backend for polygon geofences, vehicle tracking, configured entry/exit alerts and crossing history. Built with Go, PostgreSQL/PostGIS and WebSocket delivery. The independent React/TypeScript frontend includes a connected overview dashboard, geofence management, vehicle management, map-based location updates, alert configuration with a shared live feed, and paginated event history. Full product acceptance and delivery verification remain pending. See [frontend/README.md](frontend/README.md) for setup, structure, and checks.

Follow [SETUP.md](SETUP.md) for prerequisites, local backend/frontend setup, Docker Compose, API examples and the frontend usage guide. The tracked [API reference](backend/API.md) contains the complete request and response contracts.

[Watch the demo video and code walkthrough](https://drive.google.com/file/d/1nqr1YZfyo0PZQsuZ9MeN11QgpAKcbAZO/view?usp=sharing).

| Interface | Behavior |
|---|---|
| POST / GET `/geofences` | Create validated polygons; list with optional category filtering. |
| POST / GET `/vehicles` | Register unique vehicle numbers and list vehicles. |
| POST `/vehicles/location` | Atomically record samples, membership changes, crossings and matching alerts. |
| GET `/vehicles/location/{vehicle_id}` | Read the latest coherent position and membership. |
| POST `/alerts/configure` | Configure global or vehicle-specific entry/exit/both rules. |
| GET `/alerts` | List rules with optional geofence/vehicle filters. |
| GET `/violations/history` | Filter and paginate durable crossing history. |
| WebSocket `/ws/alerts` | Receive matching live notifications. |
| GET `/healthz`, `/readyz` | Check process liveness and database/migration readiness. |

Run **one API process per database**. Stop Air before starting Docker, even when using another port. Each API owns its own notification hub; two dispatchers sharing one database cannot broadcast every event to both hubs. The application intentionally uses a single-replica design.

The modular monolith keeps domain policies in `backend/internal/domain`, consumer-owned use cases and ports in `application`, PostgreSQL/HTTP/socket/worker infrastructure in `adapters`, and dependency construction/lifecycle in `bootstrap`. Location acceptance commits state and the outbox together; network delivery happens afterward. Clients deduplicate `event_id` and use history for missed events.

Testing is intentionally minimal: three frontend files cover coordinates, alert deduplication and history parameters/dates; three backend files cover tracking rules, atomic location recording/retries and alert dispatch/recovery. A fourth backend test file enforces package boundaries. CI runs static checks, these retained core tests, backend race checks and builds. Backend CI also verifies Docker image startup, migrations and readiness against a disposable database. Broader API, PostGIS, browser, reconnect and restart workflows are verified manually; the previous per-file and integration suites have been removed.

Every REST JSON response includes string `time_ns`. `X-Request-ID` correlates HTTP responses with logs without changing JSON contracts. Database operation timings are available at debug level; safe SQLSTATE/error categories and pending-outbox count/age support diagnosis without logging credentials, raw SQL or request values.

The local backend and Compose workflow are implemented. Remaining frontend workflows, public HTTPS/WSS deployment, a published image and deployment URLs remain future submission deliverables.



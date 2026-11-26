# Setup guide

This guide explains how to run FleetPulse, create sample data, and use the frontend.

[Prerequisites](#1-prerequisites) · [Database](#3-prepare-the-database) · [Environment](#4-create-the-environment-files) · [Backend](#5-start-the-backend) · [Frontend](#6-start-the-frontend) · [API examples](#7-test-the-api-with-curl) · [Usage](#8-frontend-usage-guide) · [Troubleshooting](#9-troubleshooting)

The application has three parts:

| Part                    | What it does                                      | Default address          |
| ----------------------- | ------------------------------------------------- | ------------------------ |
| PostgreSQL with PostGIS | Stores vehicles, geofences, locations, and events | Your database connection |
| Go backend              | Provides the REST API and live alerts             | http://localhost:8080    |
| React frontend          | Provides the dashboard, maps, and forms           | http://localhost:5173    |

**Docker Compose starts the backend and runs its database migrations. The frontend runs separately with npm. The database must be available before either backend option starts.**

## 1. Prerequisites

Install the tools needed for your chosen setup:

| Tool                      | Version or requirement                                                | Needed for                                                |
| ------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------- |
| Git                       | A working Git installation                                            | Downloading the repository                                |
| Node.js and npm           | Node.js 24.15.0 or a newer Node.js 24 release; npm comes with Node.js | Running the frontend                                      |
| Go                        | Go 1.27.4, matching the backend toolchain                             | Running the backend locally; not needed when using Docker |
| Docker and Docker Compose | Compose v2 or newer, with Docker running and Linux containers enabled | Running the backend with Docker                           |
| PostgreSQL with PostGIS   | A database you can connect to and manage                              | Both backend options                                      |
| curl                      | A working curl installation                                           | Trying the API examples                                   |

Use the official [Node.js download page](https://nodejs.org/en/download), [Go installation guide](https://go.dev/doc/install), and [Docker Compose installation guide](https://docs.docker.com/compose/install/). Select the project versions above rather than installing a different major version.

Check the tools you will use:

```sh
node --version
npm --version
```

For a local backend:

```sh
go version
```

For a Docker backend:

```sh
docker --version
docker compose version
```

The frontend dependencies are installed by `npm ci`. Backend dependencies are installed by `go mod download` or during the Docker build. You do not need to install a separate WebSocket server or background worker.

## 2. Download the project

```sh
git clone https://github.com/sonu-kumar2001/Geofencing-Real-time-Alert-System.git
cd Geofencing-Real-time-Alert-System
```

If the repository is private, your Git account needs access. If you already have a copy, open its folder instead.

The repository root is the folder containing `compose.yml`, `backend/`, and `frontend/`. Commands below start from this folder unless another folder is specified.

## 3. Prepare the database

Use either a Supabase database or an existing PostgreSQL server with PostGIS.

### Option A: Supabase

1. Create a Supabase project and wait for its database to become available.
2. In the project's database extensions settings, enable **postgis**. See the [Supabase PostGIS guide](https://supabase.com/docs/guides/database/extensions/postgis).
3. Open the project's **Connect** dialog and copy the PostgreSQL connection URI for the **Session pooler**, using port **5432**.
4. Replace the password placeholder with your database password. Use `sslmode=require`.

The connection string will look similar to:

```text
postgres://postgres.PROJECT_REFERENCE:URL_ENCODED_PASSWORD@SESSION_POOLER_HOST:5432/postgres?sslmode=require
```

Use your actual host, username, and password. This is a PostgreSQL connection string, not a Supabase project URL or API key. Percent-encode special characters in the password, such as `@` as `%40` and `#` as `%23`.

### Option B: Your own PostgreSQL server

Install PostGIS on the database server, then create a database and a user that owns it. For example, run the following as a database administrator using your SQL client:

```sql
CREATE USER fleetpulse WITH PASSWORD 'CHANGE_ME';
CREATE DATABASE fleetpulse OWNER fleetpulse;
```

Connect your SQL client to the new **fleetpulse** database as an administrator and enable PostGIS:

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
```

A local connection string would then look like:

```text
postgres://fleetpulse:CHANGE_ME@localhost:5432/fleetpulse?sslmode=disable
```

Replace `CHANGE_ME` with your chosen password. Use `sslmode=disable` only for a local database that does not use TLS. Keep the database provider's TLS settings for remote databases.

The application needs permission to create its schema and migration table. Its migrations create the application tables; you do not need to create them by hand.

**For Docker:** the database address must also be reachable from a container. `localhost` inside the API container refers to that container, not your computer. A hosted database works with the same connection URI for both backend options. For a database on your computer, use a container-reachable host address; Docker Desktop provides `host.docker.internal`. Other Docker installations may need host networking configuration.

## 4. Create the environment files

For a fresh setup, copy the templates from the repository root. If these files already exist, edit them instead of overwriting your settings.

**Bash, macOS/Linux terminal, or Git Bash:**

```sh
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
cp .env.example .env
```

**PowerShell:**

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
Copy-Item .env.example .env
```

### Backend settings

Open `backend/.env` and update these settings. Keep all other keys from the example file: backend settings are required and have no code fallbacks.

```dotenv
HTTP_ADDR=:8080
DATABASE_URL='postgres://DATABASE_USER:URL_ENCODED_PASSWORD@DATABASE_HOST:5432/DATABASE_NAME?sslmode=require'
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:4173
```

Replace the entire example `DATABASE_URL` with the connection string from step 3. Keep the surrounding single quotes so shell characters in the URI are handled correctly.

`ALLOWED_ORIGINS` lists the exact frontend addresses allowed to call the API and receive WebSocket alerts. An origin contains the protocol, host, and port, without a page path. If you use a different frontend address, add it here.

Database passwords belong only in `backend/.env`. Do not put them in frontend settings or commit environment files to Git.

### Frontend settings

The defaults in `frontend/.env.local` work with the backend on port 8080:

```dotenv
VITE_API_BASE_URL=http://localhost:8080
VITE_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
VITE_MAP_ATTRIBUTION=© OpenStreetMap contributors
VITE_PLACE_SEARCH_URL=https://photon.komoot.io/api/
DEV_SERVER_HOST=0.0.0.0
DEV_SERVER_PORT=5173
PREVIEW_SERVER_PORT=4173
```

The API URL must be an origin without `/api` or another path. The WebSocket address is derived automatically as `ws://localhost:8080/ws/alerts`.

Map tiles and place-name search need an internet connection. API, tile, attribution and search values are required in all environments. You can set `VITE_PLACE_SEARCH_URL` to another Photon-compatible endpoint. Development/preview host and ports are also read from this env file and use strict ports; these non-`VITE_` keys are not bundled into browser code.

## 5. Start the backend

Choose **one** of the following options. Run only one API process against a database, because that process also owns live-alert delivery.

### Option A: Docker Compose

You do not need Go installed for this option. Make sure Docker is running, then run these commands from the repository root:

```sh
docker compose up --build -d
docker compose ps -a
```

Compose reads required `API_PORT`, `API_BIND_HOST`, and `API_STOP_GRACE_PERIOD` from the root `.env`, and backend settings from `backend/.env`. It builds the image, runs migrations, and starts the API after migrations succeed.

Expected result:

- The `migrate` service finishes with exit code **0**.
- The `api` service stays running and becomes **healthy**.
- The backend is available at http://localhost:8080.

Inspect logs if startup does not complete:

```sh
docker compose logs migrate
docker compose logs api
```

To follow API logs:

```sh
docker compose logs -f api
```

Pressing Ctrl+C stops following logs; it does not stop the containers. To stop the backend:

```sh
docker compose down
```

The database is external to this Compose stack. Stopping the stack does not remove its saved data.

**Optional: use another API port**

Set `API_PORT=8081` in the root `.env`, then run `docker compose up --build -d` again. Set the frontend API URL to `http://localhost:8081` and restart the frontend. Use that port in curl commands too.

For Compose, `API_PORT` controls both the published and container port; Compose derives `HTTP_ADDR` from it. The health check follows that configured address. Local Go runs use `backend/.env`'s `HTTP_ADDR` directly. `API_BIND_HOST` controls the published interface. If you increase `SHUTDOWN_TIMEOUT`, set `API_STOP_GRACE_PERIOD` to at least ten seconds longer.

### Option B: Run Go locally

Open a terminal in the backend folder:

```sh
cd backend
go mod download
```

The Go commands read environment variables from the terminal. They do **not** load `.env` automatically. Use the appropriate command below in the same terminal before running migrations or the API.

**Bash, macOS/Linux terminal, or Git Bash:**

```sh
set -a
source <(tr -d '\r' < .env)
set +a
```

This Bash command also handles environment files saved with Windows line endings.

**PowerShell:**

```powershell
Get-Content .env | ForEach-Object {
    $setting = $_.Trim()
    if ($setting -and -not $setting.StartsWith('#')) {
        $settingName, $settingValue = $setting -split '=', 2
        $settingValue = $settingValue.Trim().Trim('"').Trim("'")
        [Environment]::SetEnvironmentVariable($settingName.Trim(), $settingValue, 'Process')
    }
}
```

Apply the migrations and check their version:

```sh
go run ./cmd/migrate up
go run ./cmd/migrate version
```

A successful migration prints the database migration version. Running `up` again is safe when the database is already up to date.

Start the API:

```sh
go run ./cmd/api
```

Keep this terminal open. Use Ctrl+C to stop the API. After changing `backend/.env`, stop the API, load the file again in the terminal, and restart it.

### Check that the backend is ready

In another terminal:

```sh
curl -i http://localhost:8080/healthz
curl -i http://localhost:8080/readyz
```

Both should return **HTTP 200**. `/healthz` checks the running process; `/readyz` also checks the database and migrations. In Windows PowerShell, use `curl.exe` if `curl` resolves to a PowerShell command.

## 6. Start the frontend

Open a separate terminal in the repository root:

```sh
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173** in your browser. Keep this terminal open while using the application. The backend must also remain running.

The strict port option prevents the frontend from silently switching to another port that is missing from `ALLOWED_ORIGINS`. If port 5173 is occupied, stop the other process or choose another port and update the backend origins.

After editing `frontend/.env.local`, restart the frontend.

To build and preview the frontend locally, stop the development server with Ctrl+C, or open another terminal in the frontend folder:

```sh
npm run build
npm run preview
```

Open http://127.0.0.1:4173. This address is included in the backend origins shown above. For public hosting, serve `frontend/dist`, send browser routes to `index.html`, and use HTTPS API/tile/search URLs with a WSS WebSocket connection.

## 7. Test the API with curl

These examples use **Bash syntax**. Use a macOS/Linux terminal or **Git Bash on Windows**. You can also copy the same JSON bodies into Postman.

The commands add sample records to your database. Use new zone names and vehicle numbers when repeating them; the MVP has no delete endpoints.

### Create a geofence

```sh
curl -i -X POST http://localhost:8080/geofences \
  -H 'Content-Type: application/json' \
  --data '{
    "name": "Setup Demo Zone",
    "description": "A zone for the setup walkthrough",
    "category": "delivery_zone",
    "coordinates": [
      [18.50, 73.83],
      [18.50, 73.87],
      [18.54, 73.87],
      [18.54, 73.83],
      [18.50, 73.83]
    ]
  }'
```

Expect **HTTP 201**. Copy the response's `id`; use it everywhere marked **GEOFENCE_ID_HERE** below.

Coordinates are **[latitude, longitude]**, and the last point must repeat the first. Valid categories are `delivery_zone`, `restricted_zone`, `toll_zone`, and `customer_area`.

List all zones or filter by category:

```sh
curl http://localhost:8080/geofences
curl 'http://localhost:8080/geofences?category=delivery_zone'
```

### Register a vehicle

```sh
curl -i -X POST http://localhost:8080/vehicles \
  -H 'Content-Type: application/json' \
  --data '{
    "vehicle_number": "DEMO-SETUP-001",
    "driver_name": "Demo Driver",
    "vehicle_type": "van",
    "phone": "9999999999"
  }'
```

Expect **HTTP 201**. Copy the response's `id`; use it everywhere marked **VEHICLE_ID_HERE** below.

List registered vehicles:

```sh
curl http://localhost:8080/vehicles
```

### Configure an alert rule

Replace both IDs before running this request:

```sh
curl -i -X POST http://localhost:8080/alerts/configure \
  -H 'Content-Type: application/json' \
  --data '{
    "geofence_id": "GEOFENCE_ID_HERE",
    "vehicle_id": "VEHICLE_ID_HERE",
    "event_type": "both"
  }'
```

Expect **HTTP 201**. The rule now matches entries and exits for this vehicle and zone. Use `entry` or `exit` for a single direction. Omit `vehicle_id` entirely to apply a rule to all vehicles.

List rules, optionally filtered:

```sh
curl http://localhost:8080/alerts
curl 'http://localhost:8080/alerts?geofence_id=GEOFENCE_ID_HERE&vehicle_id=VEHICLE_ID_HERE'
```

### Connect to live alerts

Before recording locations, open http://localhost:5173/alerts and wait for **Alerts connected**. Open a second browser tab at the same address to see both tabs receive notifications.

Alternatively, open a Postman WebSocket connection to:

```text
ws://localhost:8080/ws/alerts
```

No subscription message is required. Ordinary curl HTTP requests do not replace a WebSocket connection.

### Record a location inside the zone

Use the new demo vehicle ID. These fixed example timestamps work for a fresh vehicle; keep timestamps increasing if you add more samples.

```sh
curl -i -X POST http://localhost:8080/vehicles/location \
  -H 'Content-Type: application/json' \
  --data '{
    "vehicle_id": "VEHICLE_ID_HERE",
    "latitude": 18.52,
    "longitude": 73.85,
    "timestamp": "2026-11-14T10:00:00Z"
  }'
```

Expect **HTTP 200**, an inside membership for the demo zone, and an entry alert in each connected tab. A vehicle's first location inside a zone also counts as an entry.

Timestamps must include a timezone, such as `Z` for UTC or `+05:30`. The backend accepts RFC 3339 timestamps. Repeating this exact request is safe and does not create another crossing or alert.

### Move the vehicle outside

```sh
curl -i -X POST http://localhost:8080/vehicles/location \
  -H 'Content-Type: application/json' \
  --data '{
    "vehicle_id": "VEHICLE_ID_HERE",
    "latitude": 18.56,
    "longitude": 73.90,
    "timestamp": "2026-11-14T10:01:00Z"
  }'
```

Expect **HTTP 200** and an exit alert for the demo zone.

Read the current position and containing geofences:

```sh
curl http://localhost:8080/vehicles/location/VEHICLE_ID_HERE
```

### View history and pagination

```sh
curl 'http://localhost:8080/violations/history?vehicle_id=VEHICLE_ID_HERE&geofence_id=GEOFENCE_ID_HERE&start_date=2026-11-14T00:00:00Z&end_date=2026-11-14T23:59:59Z&limit=50&offset=0'
```

The response includes `violations`, `total_count`, and `time_ns`. For this zone and vehicle, the walkthrough records an entry and an exit, with the newest event first.

Filters are optional and combine with AND. Date bounds are inclusive. `limit` defaults to 50 and accepts 1–500; `offset` defaults to 0. For the next page, increase offset by the limit, such as `limit=50&offset=50`.

Every crossing is stored in history. Only crossings matched by a rule produce live alerts. Reconnecting restores live delivery but does not replay alerts missed while disconnected; use history to inspect those crossings.

For all request/response fields and error details, see [backend/API.md](backend/API.md).

## 8. Frontend usage guide

Follow this order when working through the application:

1. **Create a geofence:** Open Geofences, select Create geofence, enter its name, description, and category, then draw its boundary or enter coordinates. Search location can move the map to a city, address, or landmark. Preview and save the zone.
2. **Register a vehicle:** Open Vehicles and select Register vehicle. Enter its vehicle number, driver name, type, and phone, then save.
3. **Create an alert rule:** Open Alert rules and choose Create alert rule. Select a geofence, one vehicle or All vehicles, and Entry, Exit, or Both.
4. **Record a location:** Use Record location from the header or a vehicle row. Select the vehicle, click the map or enter latitude/longitude, and choose a timestamp using the calendar/time picker. The timezone is displayed, and the frontend converts the value to UTC before saving. Map clicks and location search do not save automatically.
5. **Monitor the dashboard:** Select a vehicle to inspect its latest position and geofence memberships. Positions refresh every five seconds while the page is active. Dashboard and geofence maps initially show India; select an item or use Fit locations to focus saved data.
6. **Watch live alerts:** Keep the dashboard or Alert rules page open. Matching entry/exit events appear in the live feed and as top-right toast notifications. The header shows connection status.
7. **Review event history:** Open Event history. Filter by vehicle, geofence, and start/end date-time, then select Apply filters. Use Previous/Next and Rows per page to navigate. Select Inspect for an event's recorded details and map.

Vehicles without a recorded position show an explicit empty state. Failed saves preserve their drafts. Use Set to now when creating a new location sample; keep the original timestamp when retrying the same sample.

## 9. Troubleshooting

| Problem                                           | What to check                                                                                                                                                                                         |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend exits with a database configuration error | Replace the placeholder DATABASE_URL and load backend/.env in the same terminal for the local Go option.                                                                                              |
| Database connection fails                         | Check the host, port, database password, password encoding, TLS setting, and database access rules. A container needs a container-reachable database address.                                         |
| PostGIS is unavailable                            | Enable PostGIS in the correct database. A local server must have the PostGIS extension installed first.                                                                                               |
| /readyz returns 503                               | Check database access and migration logs. Apply migrations before starting the API. If a migration is marked dirty, inspect the failed migration before trying to repair its version.                 |
| Port 8080 is already in use                       | Stop the other API process. For local Go, change HTTP_ADDR; for Compose, change API_PORT. Update the frontend API URL and restart. Run only one API process per database.                             |
| Frontend cannot reach the backend                 | First check /readyz. Then check VITE_API_BASE_URL and that ALLOWED_ORIGINS includes the exact frontend address. Restart the relevant process after changing settings.                                 |
| Alerts stay disconnected                          | Check the backend is running, the browser origin is allowed, and any VITE_WS_URL override points to /ws/alerts. HTTPS pages need HTTPS API/tiles/search and WSS.                                      |
| No alert appears after a location update          | Create a matching rule before recording the crossing, and connect the browser first. Repeated positions in the same zone do not produce new crossings. Restricted zones also require a matching rule. |
| A POST returns 409                                | A vehicle, geofence, or rule may already exist, or the location timestamp may conflict or be older than the current sample. Read error.message for the specific reason.                               |
| Map tiles or location search do not load          | Check internet access and provider availability. You can still enter coordinates manually.                                                                                                            |
| npm reports an unsupported Node version           | Select Node.js 24.15.0 or a newer Node.js 24 release, then run npm ci again inside frontend/.                                                                                                         |

For development checks and the minimal core tests, see [frontend/README.md](frontend/README.md) and [backend/API.md](backend/API.md). Broader API and browser acceptance is manual. Tests are not required to start the application.

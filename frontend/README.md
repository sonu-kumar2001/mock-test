# Geofencing frontend

Independent React/TypeScript/Vite foundation for the PRD. The backend remains independently runnable; no root npm workspace or frontend Compose dependency is introduced.

## Development

Use Node 24.15.0 (`nvm install && nvm use`) or a later supported Node 24 release. From this directory:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

The development and preview servers read `DEV_SERVER_HOST`, `DEV_SERVER_PORT`, and `PREVIEW_SERVER_PORT` from the environment and use strict ports. Start the backend separately using the root `SETUP.md`. API, map tile, attribution and place-search settings are required in every environment, including development; missing values show a configuration error instead of silently using localhost or a public provider. Set the backend CORS and WebSocket origin allowlists to the frontend origin.

`VITE_*` configuration is public build-time configuration. API origins must have no path or `/api` prefix. The socket defaults to the API origin with WS/WSS and `/ws/alerts`. Tiles and attribution are required; the example uses OpenStreetMap. Preserve visible attribution when adding the map and follow the provider's usage policy. Configuration errors render an actionable screen rather than starting requests.

`VITE_PLACE_SEARCH_URL` selects the required Photon-compatible search endpoint. The example env file uses the public Photon demo, which needs no API key and has no availability guarantee; configure your own service for heavier traffic. See the [Photon service terms](https://github.com/komoot/photon#demo-server) and [API documentation](https://github.com/komoot/photon/blob/master/docs/api-v1.md). Search terms are sent to this external service only on explicit submission. This setting is separate from the canonical backend API origin.

## Ownership

- `src/app`: router, providers, and future cross-feature integration.
- `src/pages`: lazy-loaded, thin page composition.
- `src/features/{dashboard,geofences,vehicles,tracking,alerts,history}`: public entry points and feature-owned sections. Add API functions, schemas, hooks, forms, and local styles as each workflow is implemented.
- `src/components`: shared navigation/layout and feedback.
- `src/lib/http`: cancellable, timed, schema-validated JSON transport and error classification.
- `src/lib/query`: query client defaults, one transient read retry, no mutation retries.
- `src/config`: validated environment; `src/types`: named shared primitives.
- `src/assets/stylesheets`: tokens, base, typography; `src/styles`: composition.
- Three colocated critical-function test files; no shared component-test setup or browser suites.

## Component contracts

- `Field` renders a label, hint, and error and supplies control props through its child function. Pass them to `TextInput`, `TextArea`, or `Select`; native refs and form registration remain supported. Numeric values remain native input values until feature validation.
- `Button` defaults to `type="button"`; opt into submit explicitly. `pending` disables repeat clicks. Use `ActionLink` for navigation.
- `Pagination` receives limit/offset/count/loading and emits a new limit/offset; the feature owns URL state and queries. A page-size change emits offset zero. Optional `countPending` replaces obsolete counts with updating feedback and disables controls; default behavior is unchanged.
- `Dialog` is controlled by `open`/`onClose`, with center/start/end placement, title, body, and optional footer. Native modality traps focus; cleanup restores body scrolling and focus. Optional `size="wide"` supports the location workspace while default drawer widths remain unchanged. Do not nest dialogs.
- `ToastProvider` is application-scoped; `useToast` emits one message at the workflow boundary. Retain at most four, with dismissal after at least five seconds, paused on hover/focus, and cleaned up on unmount. Socket event deduplication belongs to the alerts feature.

## Checks

```sh
npm run format:check
npm run typecheck
npm run lint
npm run check:boundaries
npm run test:unit
npm run build
```

`npm run format` applies formatting. Automated testing is intentionally limited to three files:

- `src/lib/coordinates.test.ts`: coordinate order and polygon ring handling.
- `src/features/alerts/context/stream-state.test.ts`: alert validation, deduplication and feed bounds.
- `src/features/history/data/history-parameters.test.ts`: filters, pagination and precise date/time conversion.

Vitest uses one worker to keep local memory use bounded. Component, form, hook, per-endpoint and browser suites have been removed, along with their unused testing helpers and dependencies. Broader workflows are verified manually; do not add a separate test for every source file.

Keep `.dependency-cruiser.cjs`: `npm run check:boundaries` uses it locally and in CI to reject cycles, unresolved imports, shared-to-feature imports, feature-to-page/app imports, and cross-feature deep imports. This development dependency is not included in the production bundle. ESLint complements it with typed async and transport restrictions.

## Manual frontend verification

Use the running backend and frontend to create a geofence, register a vehicle, configure a both-direction rule, and record outside/inside/inside/outside positions with increasing timestamps. Keep a second tab connected and verify exactly one entry and one exit notification, then check persisted history with vehicle, geofence, date and pagination filters. Also verify invalid input, duplicate records, failed submissions, stale timestamps and reconnect behavior. The root `SETUP.md` contains the frontend usage guide. Automated unit/component checks do not establish real browser or deployed HTTPS/WSS acceptance.

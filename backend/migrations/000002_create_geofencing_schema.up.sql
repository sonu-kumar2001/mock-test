BEGIN;

-- Server-only application data. Do not add this schema to Supabase's exposed schemas.
CREATE SCHEMA geofencing;
REVOKE ALL ON SCHEMA geofencing FROM PUBLIC;

-- Support Supabase's extensions schema and existing local PostGIS installations.
DO $$
DECLARE postgis_schema text;
BEGIN
    SELECT n.nspname INTO postgis_schema
    FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'postgis';
    IF postgis_schema IS NULL THEN
        RAISE EXCEPTION 'Enable PostGIS before applying the application schema';
    END IF;
    PERFORM set_config('search_path', format('geofencing,%I,pg_catalog', postgis_schema), true);
END; $$;

CREATE TABLE geofencing.geofences (
    id text PRIMARY KEY,
    name text NOT NULL CHECK (length(btrim(name)) > 0),
    description text NOT NULL DEFAULT '',
    category text NOT NULL CHECK (category IN ('delivery_zone','restricted_zone','toll_zone','customer_area')),
    status text NOT NULL DEFAULT 'active' CHECK (status = 'active'),
    boundary geometry(Polygon,4326) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (NOT ST_IsEmpty(boundary) AND ST_IsValid(boundary) AND ST_Area(boundary) > 0),
    CHECK (ST_NumInteriorRings(boundary) = 0),
    CHECK (ST_Covers(ST_MakeEnvelope(-180,-90,180,90,4326), boundary))
);
CREATE INDEX geofences_boundary_gist ON geofencing.geofences USING gist (boundary);

CREATE TABLE geofencing.vehicles (
    id text PRIMARY KEY,
    vehicle_number text NOT NULL CHECK (length(btrim(vehicle_number)) > 0),
    driver_name text NOT NULL CHECK (length(btrim(driver_name)) > 0),
    vehicle_type text NOT NULL CHECK (length(btrim(vehicle_type)) > 0),
    phone text NOT NULL CHECK (length(btrim(phone)) > 0),
    status text NOT NULL DEFAULT 'active' CHECK (status = 'active'),
    latest_sample_id bigint,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX vehicles_number_unique ON geofencing.vehicles (lower(btrim(vehicle_number)));

CREATE TABLE geofencing.location_samples (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    vehicle_id text NOT NULL REFERENCES geofencing.vehicles(id),
    latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    recorded_at timestamptz NOT NULL,
    accepted_at timestamptz NOT NULL DEFAULT now(),
    accepted_geofences jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(accepted_geofences) = 'array'),
    UNIQUE (vehicle_id, recorded_at),
    UNIQUE (vehicle_id, id)
);
ALTER TABLE geofencing.vehicles ADD CONSTRAINT vehicles_latest_sample_fk
    FOREIGN KEY (id, latest_sample_id) REFERENCES geofencing.location_samples(vehicle_id,id);

CREATE TABLE geofencing.vehicle_geofence_memberships (
    vehicle_id text NOT NULL REFERENCES geofencing.vehicles(id),
    geofence_id text NOT NULL REFERENCES geofencing.geofences(id),
    PRIMARY KEY (vehicle_id, geofence_id)
);

CREATE TABLE geofencing.alert_rules (
    id text PRIMARY KEY,
    geofence_id text NOT NULL REFERENCES geofencing.geofences(id),
    vehicle_id text REFERENCES geofencing.vehicles(id),
    event_type text NOT NULL CHECK (event_type IN ('entry','exit','both')),
    status text NOT NULL DEFAULT 'active' CHECK (status = 'active'),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE NULLS NOT DISTINCT (geofence_id, vehicle_id, event_type)
);

CREATE TABLE geofencing.crossing_events (
    id text PRIMARY KEY,
    sample_id bigint NOT NULL,
    vehicle_id text NOT NULL REFERENCES geofencing.vehicles(id),
    geofence_id text NOT NULL REFERENCES geofencing.geofences(id),
    event_type text NOT NULL CHECK (event_type IN ('entry','exit')),
    latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    occurred_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    vehicle_number text NOT NULL,
    driver_name text NOT NULL,
    geofence_name text NOT NULL,
    category text NOT NULL CHECK (category IN ('delivery_zone','restricted_zone','toll_zone','customer_area')),
    FOREIGN KEY (vehicle_id,sample_id) REFERENCES geofencing.location_samples(vehicle_id,id),
    UNIQUE (sample_id,geofence_id,event_type)
);
CREATE INDEX crossings_time_idx ON geofencing.crossing_events (occurred_at DESC,id DESC);
CREATE INDEX crossings_vehicle_time_idx ON geofencing.crossing_events (vehicle_id,occurred_at DESC,id DESC);
CREATE INDEX crossings_geofence_time_idx ON geofencing.crossing_events (geofence_id,occurred_at DESC,id DESC);

CREATE TABLE geofencing.alerts (
    event_id text PRIMARY KEY,
    crossing_event_id text NOT NULL UNIQUE REFERENCES geofencing.crossing_events(id),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE geofencing.outbox_deliveries (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id text NOT NULL UNIQUE REFERENCES geofencing.alerts(event_id),
    attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    next_attempt_at timestamptz NOT NULL DEFAULT now(),
    lease_token text,
    leased_until timestamptz,
    dispatched_at timestamptz,
    last_error_code text,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((lease_token IS NULL) = (leased_until IS NULL))
);
CREATE INDEX outbox_pending_idx ON geofencing.outbox_deliveries (next_attempt_at,id)
    WHERE dispatched_at IS NULL;

-- Direct PostgreSQL owner access is used by Go; no browser Data API policies are granted.
DO $$
DECLARE table_name text;
BEGIN
    FOREACH table_name IN ARRAY ARRAY['geofences','vehicles','location_samples',
        'vehicle_geofence_memberships','alert_rules','crossing_events','alerts','outbox_deliveries']
    LOOP
        EXECUTE format('ALTER TABLE geofencing.%I ENABLE ROW LEVEL SECURITY', table_name);
    END LOOP;
END; $$;
REVOKE ALL ON ALL TABLES IN SCHEMA geofencing FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA geofencing FROM PUBLIC;

-- The migration runner creates this table before applying versioned SQL.
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.schema_migrations FROM PUBLIC;
DO $$
DECLARE api_role text;
BEGIN
    FOREACH api_role IN ARRAY ARRAY['anon','authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
            EXECUTE format('REVOKE ALL ON TABLE public.schema_migrations FROM %I', api_role);
        END IF;
    END LOOP;
END; $$;

COMMIT;

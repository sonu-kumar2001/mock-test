BEGIN;

DO $$
DECLARE postgis_schema text;
BEGIN
    SELECT n.nspname INTO postgis_schema
    FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'postgis';
    IF postgis_schema IS NULL THEN
        RAISE EXCEPTION 'Enable PostGIS before adding geofence uniqueness';
    END IF;
    PERFORM set_config('search_path', format('geofencing,%I,pg_catalog', postgis_schema), true);
END; $$;

-- Parse the SQL body now so PostGIS references bind to the installed extension schema.
-- Fixed UTF-8 encoding makes this immutable even though convert_to is marked stable.
CREATE FUNCTION geofencing.geofence_duplicate_key(zone_name text, zone_category text, zone_boundary geometry)
RETURNS bytea
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
BEGIN ATOMIC
    SELECT pg_catalog.sha256(
        pg_catalog.sha256(pg_catalog.convert_to(zone_name, 'UTF8')) ||
        pg_catalog.sha256(pg_catalog.convert_to(zone_category, 'UTF8')) ||
        ST_AsEWKB(
            ST_Normalize(ST_SimplifyPreserveTopology(ST_Normalize(ST_Translate(zone_boundary, 0, 0)), 0)),
            'XDR'
        )
    );
END;

-- A stored, database-computed key protects every writer and keeps the unique index
-- bounded even for long names or large polygons. Description is intentionally absent.
-- Zero-tolerance simplification removes redundant vertices without rounding coordinates;
-- normalization ignores ring start/direction, and translation folds signed zero.
ALTER TABLE geofencing.geofences
    ADD COLUMN duplicate_key bytea GENERATED ALWAYS AS (
        geofencing.geofence_duplicate_key(btrim(name), category, boundary)
    ) STORED NOT NULL;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM geofencing.geofences GROUP BY duplicate_key HAVING count(*) > 1) THEN
        RAISE EXCEPTION 'Existing duplicate geofences must be resolved before migration 3; no rows were removed';
    END IF;
END; $$;

ALTER TABLE geofencing.geofences
    ADD CONSTRAINT geofences_duplicate_unique UNIQUE (duplicate_key);

REVOKE ALL ON FUNCTION geofencing.geofence_duplicate_key(text, text, geometry) FROM PUBLIC;

COMMIT;

BEGIN;

ALTER TABLE geofencing.geofences
    DROP CONSTRAINT geofences_duplicate_unique,
    DROP COLUMN duplicate_key;

-- Resolve the installed geometry type without assuming public or extensions.
DO $$
DECLARE postgis_schema text;
BEGIN
    SELECT n.nspname INTO postgis_schema
    FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'postgis';
    EXECUTE format('DROP FUNCTION geofencing.geofence_duplicate_key(text, text, %I.geometry)', postgis_schema);
END; $$;

COMMIT;

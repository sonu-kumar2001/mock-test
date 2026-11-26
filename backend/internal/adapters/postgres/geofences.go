package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"geofencing/backend/internal/application/geofences"
	"geofencing/backend/internal/domain"
	"github.com/jackc/pgx/v5"
)

// GeofenceDatabase is satisfied by the pool and by a transaction in integration tests.
type GeofenceDatabase interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}

type GeofenceRepository struct{ database GeofenceDatabase }

func NewGeofenceRepository(database GeofenceDatabase) *GeofenceRepository {
	return &GeofenceRepository{database: database}
}

func (repository *GeofenceRepository) ValidatePolygon(ctx context.Context, coordinates []domain.Coordinate) error {
	geometry, err := polygonGeoJSON(coordinates)
	if err != nil {
		return err
	}
	schema, err := postgisNamespace(ctx, repository.database)
	if err != nil {
		return geofenceDatabaseError("resolve geofence PostGIS namespace", err)
	}
	// Only the identifier quoted from pg_catalog is interpolated; all user input is bound.
	query := fmt.Sprintf(`WITH polygon AS (SELECT %s.ST_GeomFromGeoJSON($1::text) AS boundary)
		SELECT %s.ST_IsValid(boundary) AND NOT %s.ST_IsEmpty(boundary)
			AND %s.ST_Area(boundary) > 0 FROM polygon`, schema, schema, schema, schema)
	var valid bool
	if err := repository.database.QueryRow(ctx, query, geometry).Scan(&valid); err != nil {
		return geofenceDatabaseError("check polygon topology", err)
	}
	if !valid {
		return &domain.ValidationError{Message: "Coordinates must form a simple, non-self-intersecting polygon with nonzero area."}
	}
	return nil
}

func (repository *GeofenceRepository) InsertGeofence(ctx context.Context, geofence domain.Geofence) error {
	geometry, err := polygonGeoJSON(geofence.Coordinates)
	if err != nil {
		return err
	}
	schema, err := postgisNamespace(ctx, repository.database)
	if err != nil {
		return geofenceDatabaseError("resolve geofence PostGIS namespace", err)
	}
	// Target only the geofence identity constraint. Concurrent duplicate submissions
	// compete at the unique index; primary-key and other failures remain internal errors.
	query := fmt.Sprintf(`INSERT INTO geofencing.geofences (id, name, description, category, boundary)
		VALUES ($1, $2, $3, $4, %s.ST_GeomFromGeoJSON($5::text))
		ON CONFLICT ON CONSTRAINT geofences_duplicate_unique DO NOTHING RETURNING id`, schema)
	var savedID string
	err = repository.database.QueryRow(ctx, query, geofence.ID, geofence.Name, geofence.Description, geofence.Category, geometry).Scan(&savedID)
	if errors.Is(err, pgx.ErrNoRows) {
		return geofences.ErrDuplicateGeofence
	}
	if err != nil {
		return geofenceDatabaseError("insert geofence", err)
	}
	return nil
}

func polygonGeoJSON(coordinates []domain.Coordinate) (string, error) {
	// REST/domain use latitude first. GeoJSON and PostGIS require longitude first.
	ring := make([][2]float64, len(coordinates))
	for index, coordinate := range coordinates {
		ring[index] = [2]float64{coordinate.Longitude, coordinate.Latitude}
	}
	geometry, err := json.Marshal(struct {
		Type        string         `json:"type"`
		Coordinates [][][2]float64 `json:"coordinates"`
	}{Type: "Polygon", Coordinates: [][][2]float64{ring}})
	if err != nil {
		return "", fmt.Errorf("encode polygon: %w", err)
	}
	return string(geometry), nil
}

func postgisNamespace(ctx context.Context, database GeofenceDatabase) (string, error) {
	// Supabase installs PostGIS in extensions; local databases may use public.
	var schema string
	if err := database.QueryRow(ctx, `SELECT n.nspname FROM pg_catalog.pg_extension e
		JOIN pg_catalog.pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='postgis'`).Scan(&schema); err != nil {
		return "", fmt.Errorf("resolve PostGIS namespace: %w", err)
	}
	return pgx.Identifier{schema}.Sanitize(), nil
}

func geofenceDatabaseError(operation string, err error) error {
	if isDatabaseUnavailable(err) {
		err = errors.Join(geofences.ErrDatabaseUnavailable, err)
	}
	return fmt.Errorf("%s: %w", operation, err)
}

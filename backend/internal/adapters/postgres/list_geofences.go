package postgres

import (
	"context"
	"fmt"

	"geofencing/backend/internal/application/geofences"
	"geofencing/backend/internal/domain"
	"github.com/jackc/pgx/v5"
)

type GeofenceReadDatabase interface {
	GeofenceDatabase
	Query(context.Context, string, ...any) (pgx.Rows, error)
}

type GeofenceReader struct{ database GeofenceReadDatabase }

func NewGeofenceReader(database GeofenceReadDatabase) *GeofenceReader {
	return &GeofenceReader{database: database}
}

func (reader *GeofenceReader) ListGeofences(ctx context.Context, filter geofences.ListFilter) ([]domain.Geofence, error) {
	schema, err := postgisNamespace(ctx, reader.database)
	if err != nil {
		return nil, geofenceDatabaseError("resolve geofence PostGIS namespace", err)
	}
	// Read typed float8 arrays instead of rounded GeoJSON text. Order by each
	// vertex's path to preserve the submitted ring, including its closing point.
	query := fmt.Sprintf(`SELECT zone.id, zone.name, zone.description, zone.category, zone.created_at,
		vertices.latitudes, vertices.longitudes
		FROM geofencing.geofences AS zone
		CROSS JOIN LATERAL (
			SELECT array_agg(%[1]s.ST_Y(point.geom) ORDER BY point.path) AS latitudes,
				array_agg(%[1]s.ST_X(point.geom) ORDER BY point.path) AS longitudes
			FROM %[1]s.ST_DumpPoints(zone.boundary) AS point
		) AS vertices
		WHERE ($1::text IS NULL OR zone.category = $1::text)
		ORDER BY zone.created_at DESC, zone.id DESC`, schema)
	var category any
	if filter.Category != nil {
		category = *filter.Category
	}
	rows, err := reader.database.Query(ctx, query, category)
	if err != nil {
		return nil, geofenceDatabaseError("query geofences", err)
	}
	defer rows.Close()
	results := make([]domain.Geofence, 0)
	for rows.Next() {
		var geofence domain.Geofence
		var latitudes, longitudes []float64
		if err := rows.Scan(&geofence.ID, &geofence.Name, &geofence.Description, &geofence.Category, &geofence.CreatedAt, &latitudes, &longitudes); err != nil {
			return nil, geofenceDatabaseError("read geofence", err)
		}
		if len(latitudes) != len(longitudes) {
			return nil, fmt.Errorf("stored geofence coordinate arrays have different lengths")
		}
		geofence.Coordinates = make([]domain.Coordinate, len(latitudes))
		for index := range latitudes {
			geofence.Coordinates[index] = domain.Coordinate{Latitude: latitudes[index], Longitude: longitudes[index]}
		}
		results = append(results, geofence)
	}
	if err := rows.Err(); err != nil {
		return nil, geofenceDatabaseError("iterate geofences", err)
	}
	return results, nil
}

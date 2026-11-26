package geofences

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"geofencing/backend/internal/domain"
)

var ErrDatabaseUnavailable = errors.New("geofence database is unavailable")

var ErrDuplicateGeofence = errors.New("a geofence with the same name, category, and polygon already exists")

// PolygonValidator supplies PostGIS's authoritative topology and area checks.
type PolygonValidator interface {
	ValidatePolygon(context.Context, []domain.Coordinate) error
}

type GeofenceStore interface {
	// InsertGeofence returns ErrDuplicateGeofence without modifying existing data
	// when the trimmed name, category, and canonical polygon match an existing zone.
	InsertGeofence(context.Context, domain.Geofence) error
}

type CreateCommand struct {
	Name        string
	Description string
	Category    string
	Coordinates []domain.Coordinate
}

type CreateResult struct {
	ID     string
	Name   string
	Status string
}

type Creator struct {
	store     GeofenceStore
	validator PolygonValidator
	newID     func() (string, error)
}

func NewCreator(store GeofenceStore, validator PolygonValidator, newID func() (string, error)) *Creator {
	return &Creator{store: store, validator: validator, newID: newID}
}

func (creator *Creator) Create(ctx context.Context, command CreateCommand) (CreateResult, error) {
	geofence := domain.Geofence{
		Name: strings.TrimSpace(command.Name), Description: command.Description,
		Category: command.Category, Coordinates: command.Coordinates,
	}
	if err := domain.ValidateGeofence(geofence); err != nil {
		return CreateResult{}, err
	}
	if err := creator.validator.ValidatePolygon(ctx, geofence.Coordinates); err != nil {
		return CreateResult{}, fmt.Errorf("validate geofence polygon: %w", err)
	}
	id, err := creator.newID()
	if err != nil {
		return CreateResult{}, fmt.Errorf("generate geofence ID: %w", err)
	}
	geofence.ID = id
	if err := creator.store.InsertGeofence(ctx, geofence); err != nil {
		return CreateResult{}, fmt.Errorf("save geofence: %w", err)
	}
	return CreateResult{ID: id, Name: geofence.Name, Status: "active"}, nil
}

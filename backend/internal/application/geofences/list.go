package geofences

import (
	"context"
	"fmt"

	"geofencing/backend/internal/domain"
)

type ListFilter struct {
	// Nil means all categories. A provided empty string is invalid.
	Category *string
}

type GeofenceReader interface {
	// ListGeofences returns matching zones, newest first with descending ID ties.
	ListGeofences(context.Context, ListFilter) ([]domain.Geofence, error)
}

type Lister struct{ reader GeofenceReader }

func NewLister(reader GeofenceReader) *Lister { return &Lister{reader: reader} }

func (lister *Lister) List(ctx context.Context, filter ListFilter) ([]domain.Geofence, error) {
	if filter.Category != nil {
		if err := domain.ValidateCategory(*filter.Category); err != nil {
			return nil, err
		}
	}
	geofences, err := lister.reader.ListGeofences(ctx, filter)
	if err != nil {
		return nil, fmt.Errorf("list geofences: %w", err)
	}
	return geofences, nil
}

package vehicles

import (
	"context"
	"fmt"

	"geofencing/backend/internal/domain"
)

type VehicleReader interface {
	// ListVehicles returns all registered vehicles, newest first with descending ID ties.
	ListVehicles(context.Context) ([]domain.Vehicle, error)
}

type Lister struct{ reader VehicleReader }

func NewLister(reader VehicleReader) *Lister { return &Lister{reader: reader} }

func (lister *Lister) List(ctx context.Context) ([]domain.Vehicle, error) {
	vehicles, err := lister.reader.ListVehicles(ctx)
	if err != nil {
		return nil, fmt.Errorf("list vehicles: %w", err)
	}
	return vehicles, nil
}

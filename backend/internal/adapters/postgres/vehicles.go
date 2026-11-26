package postgres

import (
	"context"
	"errors"
	"fmt"

	"geofencing/backend/internal/application/vehicles"
	"geofencing/backend/internal/domain"
	"github.com/jackc/pgx/v5"
)

type VehicleDatabase interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}

type VehicleRepository struct{ database VehicleDatabase }

func NewVehicleRepository(database VehicleDatabase) *VehicleRepository {
	return &VehicleRepository{database: database}
}

func (repository *VehicleRepository) InsertVehicle(ctx context.Context, vehicle domain.Vehicle) error {
	// Infer the existing expression index. It is not a named UNIQUE constraint.
	// Only a vehicle-number collision is ignored; a primary-key collision still fails.
	const query = `INSERT INTO geofencing.vehicles (id, vehicle_number, driver_name, vehicle_type, phone)
		VALUES ($1, $2, $3, $4, $5)
		ON CONFLICT ((lower(btrim(vehicle_number)))) DO NOTHING RETURNING id`
	var savedID string
	err := repository.database.QueryRow(ctx, query, vehicle.ID, vehicle.VehicleNumber, vehicle.DriverName, vehicle.VehicleType, vehicle.Phone).Scan(&savedID)
	if errors.Is(err, pgx.ErrNoRows) {
		return vehicles.ErrDuplicateVehicle
	}
	if err != nil {
		return vehicleDatabaseError("insert vehicle", err)
	}
	return nil
}

func vehicleDatabaseError(operation string, err error) error {
	if isDatabaseUnavailable(err) {
		err = errors.Join(vehicles.ErrDatabaseUnavailable, err)
	}
	return fmt.Errorf("%s: %w", operation, err)
}

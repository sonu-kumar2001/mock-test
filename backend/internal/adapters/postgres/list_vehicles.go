package postgres

import (
	"context"

	"geofencing/backend/internal/domain"
	"github.com/jackc/pgx/v5"
)

type VehicleReadDatabase interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
}

type VehicleReader struct{ database VehicleReadDatabase }

func NewVehicleReader(database VehicleReadDatabase) *VehicleReader {
	return &VehicleReader{database: database}
}

func (reader *VehicleReader) ListVehicles(ctx context.Context) ([]domain.Vehicle, error) {
	const query = `SELECT id, vehicle_number, driver_name, vehicle_type, phone, status, created_at
		FROM geofencing.vehicles ORDER BY created_at DESC, id DESC`
	rows, err := reader.database.Query(ctx, query)
	if err != nil {
		return nil, vehicleDatabaseError("query vehicles", err)
	}
	defer rows.Close()
	results := make([]domain.Vehicle, 0)
	for rows.Next() {
		var vehicle domain.Vehicle
		if err := rows.Scan(&vehicle.ID, &vehicle.VehicleNumber, &vehicle.DriverName, &vehicle.VehicleType, &vehicle.Phone, &vehicle.Status, &vehicle.CreatedAt); err != nil {
			return nil, vehicleDatabaseError("read vehicle", err)
		}
		results = append(results, vehicle)
	}
	if err := rows.Err(); err != nil {
		return nil, vehicleDatabaseError("iterate vehicles", err)
	}
	return results, nil
}

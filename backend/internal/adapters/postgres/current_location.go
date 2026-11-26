package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"geofencing/backend/internal/application/tracking"
	"geofencing/backend/internal/domain"
	"github.com/jackc/pgx/v5"
)

type CurrentLocationReader struct{ database TrackingDatabase }

func NewCurrentLocationReader(database TrackingDatabase) *CurrentLocationReader {
	return &CurrentLocationReader{database: database}
}

func (reader *CurrentLocationReader) ReadCurrentLocation(ctx context.Context, vehicleID string) (result tracking.CurrentLocationResult, resultErr error) {
	tx, err := reader.database.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		return tracking.CurrentLocationResult{}, trackingDatabaseError("begin current location read", err)
	}
	defer func() {
		resultErr = errors.Join(resultErr, rollbackTrackingTransaction(tx))
		if resultErr != nil {
			result = tracking.CurrentLocationResult{}
		}
	}()
	result, err = readCurrentLocation(ctx, tx, vehicleID)
	if err != nil {
		return tracking.CurrentLocationResult{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return tracking.CurrentLocationResult{}, trackingDatabaseError("finish current location read", err)
	}
	return result, nil
}

func readCurrentLocation(ctx context.Context, tx pgx.Tx, vehicleID string) (tracking.CurrentLocationResult, error) {
	var result tracking.CurrentLocationResult
	var sampleID *int64
	var latitude, longitude *float64
	var recordedAt *time.Time
	err := tx.QueryRow(ctx, `SELECT vehicle.id, vehicle.vehicle_number, vehicle.latest_sample_id,
		sample.latitude, sample.longitude, sample.recorded_at
		FROM geofencing.vehicles vehicle
		LEFT JOIN geofencing.location_samples sample
			ON sample.vehicle_id=vehicle.id AND sample.id=vehicle.latest_sample_id
		WHERE vehicle.id=$1`, vehicleID).
		Scan(&result.VehicleID, &result.VehicleNumber, &sampleID, &latitude, &longitude, &recordedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return result, tracking.ErrVehicleNotFound
	}
	if err != nil {
		return result, trackingDatabaseError("read current vehicle location", err)
	}
	result.Memberships = make([]domain.Membership, 0)
	if sampleID == nil {
		return result, nil
	}
	if latitude == nil || longitude == nil || recordedAt == nil {
		return tracking.CurrentLocationResult{}, fmt.Errorf("latest vehicle sample is missing its location")
	}
	result.Location = &tracking.CurrentLocation{
		Position: domain.Coordinate{Latitude: *latitude, Longitude: *longitude}, RecordedAt: *recordedAt,
	}
	// REPEATABLE READ keeps these memberships consistent with the earlier latest pointer.
	result.Memberships, err = (&trackingTransaction{tx: tx}).CurrentMemberships(ctx, vehicleID)
	if err != nil {
		return tracking.CurrentLocationResult{}, err
	}
	return result, nil
}

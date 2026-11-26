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

func (transaction *trackingTransaction) LockVehicle(ctx context.Context, vehicleID string) (tracking.TrackedVehicle, error) {
	var vehicle tracking.TrackedVehicle
	err := transaction.tx.QueryRow(ctx, `SELECT id, vehicle_number, driver_name, latest_sample_id
		FROM geofencing.vehicles WHERE id=$1 FOR UPDATE`, vehicleID).
		Scan(&vehicle.ID, &vehicle.VehicleNumber, &vehicle.DriverName, &vehicle.LatestSampleID)
	if errors.Is(err, pgx.ErrNoRows) {
		return vehicle, tracking.ErrVehicleNotFound
	}
	if err != nil {
		return vehicle, trackingDatabaseError("lock vehicle", err)
	}
	return vehicle, nil
}

func (transaction *trackingTransaction) FindSample(ctx context.Context, vehicleID string, recordedAt time.Time) (tracking.AcceptedSample, bool, error) {
	var sample tracking.AcceptedSample
	var snapshot []byte
	err := transaction.tx.QueryRow(ctx, `SELECT id, latitude, longitude, accepted_geofences
		FROM geofencing.location_samples WHERE vehicle_id=$1 AND recorded_at=$2`, vehicleID, recordedAt).
		Scan(&sample.ID, &sample.Position.Latitude, &sample.Position.Longitude, &snapshot)
	if errors.Is(err, pgx.ErrNoRows) {
		return sample, false, nil
	}
	if err != nil {
		return sample, false, trackingDatabaseError("find accepted location", err)
	}
	memberships, err := decodeAcceptedMemberships(snapshot)
	if err != nil {
		return sample, false, err
	}
	sample.Memberships = memberships
	return sample, true, nil
}

func (transaction *trackingTransaction) LatestRecordedAt(ctx context.Context, vehicleID string, sampleID int64) (time.Time, error) {
	var recordedAt time.Time
	if err := transaction.tx.QueryRow(ctx, `SELECT recorded_at FROM geofencing.location_samples
		WHERE vehicle_id=$1 AND id=$2`, vehicleID, sampleID).Scan(&recordedAt); err != nil {
		return time.Time{}, trackingDatabaseError("read latest location time", err)
	}
	return recordedAt, nil
}

func (transaction *trackingTransaction) CurrentMemberships(ctx context.Context, vehicleID string) ([]domain.Membership, error) {
	rows, err := transaction.tx.Query(ctx, `SELECT zone.id, zone.name, zone.category
		FROM geofencing.vehicle_geofence_memberships membership
		JOIN geofencing.geofences zone ON zone.id=membership.geofence_id
		WHERE membership.vehicle_id=$1 ORDER BY zone.id`, vehicleID)
	if err != nil {
		return nil, trackingDatabaseError("read current memberships", err)
	}
	return readMemberships(rows)
}

func (transaction *trackingTransaction) ContainingGeofences(ctx context.Context, position domain.Coordinate) ([]domain.Membership, error) {
	schema, err := postgisNamespace(ctx, transaction.tx)
	if err != nil {
		// Preserve tracking's availability contract without borrowing a geofence error.
		return nil, trackingDatabaseError("resolve tracking PostGIS namespace", err)
	}
	query := fmt.Sprintf(`SELECT id, name, category FROM geofencing.geofences
		WHERE status='active' AND %[1]s.ST_Covers(boundary,
			%[1]s.ST_SetSRID(%[1]s.ST_MakePoint($1,$2),4326)) ORDER BY id`, schema)
	// PostGIS points use longitude first; the domain/REST use latitude first.
	rows, err := transaction.tx.Query(ctx, query, position.Longitude, position.Latitude)
	if err != nil {
		return nil, trackingDatabaseError("find containing geofences", err)
	}
	return readMemberships(rows)
}

func readMemberships(rows pgx.Rows) ([]domain.Membership, error) {
	defer rows.Close()
	memberships := make([]domain.Membership, 0)
	for rows.Next() {
		var membership domain.Membership
		if err := rows.Scan(&membership.GeofenceID, &membership.GeofenceName, &membership.Category); err != nil {
			return nil, trackingDatabaseError("read membership", err)
		}
		memberships = append(memberships, membership)
	}
	if err := rows.Err(); err != nil {
		return nil, trackingDatabaseError("iterate memberships", err)
	}
	return memberships, nil
}

func (transaction *trackingTransaction) ActiveRules(ctx context.Context, vehicleID string) ([]domain.AlertRule, error) {
	rows, err := transaction.tx.Query(ctx, `SELECT geofence_id, vehicle_id, event_type
		FROM geofencing.alert_rules WHERE status='active' AND (vehicle_id IS NULL OR vehicle_id=$1)
		ORDER BY id`, vehicleID)
	if err != nil {
		return nil, trackingDatabaseError("read applicable alert rules", err)
	}
	defer rows.Close()
	rules := make([]domain.AlertRule, 0)
	for rows.Next() {
		var rule domain.AlertRule
		var specificVehicle *string
		if err := rows.Scan(&rule.GeofenceID, &specificVehicle, &rule.EventType); err != nil {
			return nil, trackingDatabaseError("read alert rule", err)
		}
		if specificVehicle != nil {
			rule.VehicleID = *specificVehicle
		}
		rules = append(rules, rule)
	}
	if err := rows.Err(); err != nil {
		return nil, trackingDatabaseError("iterate alert rules", err)
	}
	return rules, nil
}

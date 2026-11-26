package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"geofencing/backend/internal/application/tracking"
	"geofencing/backend/internal/domain"
)

type acceptedMembershipSnapshot struct {
	Version      int    `json:"version"`
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Category     string `json:"category"`
}

func encodeAcceptedMemberships(memberships []domain.Membership) ([]byte, error) {
	snapshot := make([]acceptedMembershipSnapshot, len(memberships))
	for index, membership := range memberships {
		snapshot[index] = acceptedMembershipSnapshot{Version: 1, GeofenceID: membership.GeofenceID, GeofenceName: membership.GeofenceName, Category: membership.Category}
	}
	encoded, err := json.Marshal(snapshot)
	if err != nil {
		return nil, fmt.Errorf("encode acceptance snapshot: %w", err)
	}
	return encoded, nil
}

func decodeAcceptedMemberships(encoded []byte) ([]domain.Membership, error) {
	var snapshot []acceptedMembershipSnapshot
	if err := json.Unmarshal(encoded, &snapshot); err != nil {
		return nil, fmt.Errorf("decode acceptance snapshot: %w", err)
	}
	if snapshot == nil {
		return nil, fmt.Errorf("stored acceptance snapshot is not an array")
	}
	memberships := make([]domain.Membership, len(snapshot))
	for index, item := range snapshot {
		if item.Version != 1 || item.GeofenceID == "" || item.GeofenceName == "" || domain.ValidateCategory(item.Category) != nil {
			return nil, fmt.Errorf("stored acceptance snapshot has an unsupported version or invalid membership")
		}
		memberships[index] = domain.Membership{GeofenceID: item.GeofenceID, GeofenceName: item.GeofenceName, Category: item.Category}
	}
	return memberships, nil
}

func (transaction *trackingTransaction) InsertSample(ctx context.Context, sample tracking.NewSample) (int64, error) {
	snapshot, err := encodeAcceptedMemberships(sample.Memberships)
	if err != nil {
		return 0, err
	}
	var id int64
	err = transaction.tx.QueryRow(ctx, `INSERT INTO geofencing.location_samples
		(vehicle_id,latitude,longitude,recorded_at,accepted_at,accepted_geofences)
		VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, sample.VehicleID, sample.Position.Latitude, sample.Position.Longitude,
		sample.RecordedAt, sample.AcceptedAt, snapshot).Scan(&id)
	if err != nil {
		return 0, trackingDatabaseError("insert accepted location", err)
	}
	return id, nil
}

func (transaction *trackingTransaction) SetCurrentState(ctx context.Context, state tracking.CurrentState) error {
	if _, err := transaction.tx.Exec(ctx, `DELETE FROM geofencing.vehicle_geofence_memberships WHERE vehicle_id=$1`, state.VehicleID); err != nil {
		return trackingDatabaseError("replace previous memberships", err)
	}
	ids := make([]string, len(state.Memberships))
	for index, membership := range state.Memberships {
		ids[index] = membership.GeofenceID
	}
	if _, err := transaction.tx.Exec(ctx, `INSERT INTO geofencing.vehicle_geofence_memberships(vehicle_id,geofence_id)
		SELECT $1,unnest($2::text[])`, state.VehicleID, ids); err != nil {
		return trackingDatabaseError("save current memberships", err)
	}
	updated, err := transaction.tx.Exec(ctx, `UPDATE geofencing.vehicles SET latest_sample_id=$2 WHERE id=$1`, state.VehicleID, state.SampleID)
	if err != nil {
		return trackingDatabaseError("advance latest location", err)
	}
	if updated.RowsAffected() != 1 {
		return fmt.Errorf("locked vehicle disappeared while advancing its latest location")
	}
	return nil
}

func (transaction *trackingTransaction) InsertCrossing(ctx context.Context, record tracking.CrossingRecord) error {
	crossing := record.Crossing
	_, err := transaction.tx.Exec(ctx, `INSERT INTO geofencing.crossing_events
		(id,sample_id,vehicle_id,geofence_id,event_type,latitude,longitude,occurred_at,created_at,vehicle_number,driver_name,geofence_name,category)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`, crossing.ID, record.SampleID, crossing.VehicleID,
		crossing.GeofenceID, crossing.EventType, crossing.Position.Latitude, crossing.Position.Longitude,
		crossing.OccurredAt, crossing.CreatedAt, crossing.VehicleNumber, crossing.DriverName, crossing.GeofenceName, crossing.Category)
	if err != nil {
		return trackingDatabaseError("insert crossing history", err)
	}
	return nil
}

func (transaction *trackingTransaction) EnqueueNotification(ctx context.Context, notification tracking.Notification) error {
	if _, err := transaction.tx.Exec(ctx, `INSERT INTO geofencing.alerts(event_id,crossing_event_id,created_at)
		VALUES ($1,$2,$3)`, notification.EventID, notification.CrossingID, notification.CreatedAt); err != nil {
		return trackingDatabaseError("insert matched alert", err)
	}
	if _, err := transaction.tx.Exec(ctx, `INSERT INTO geofencing.outbox_deliveries(event_id,next_attempt_at,created_at)
		VALUES ($1,$2,$2)`, notification.EventID, notification.CreatedAt); err != nil {
		return trackingDatabaseError("enqueue matched alert", err)
	}
	return nil
}

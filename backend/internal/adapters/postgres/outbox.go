package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"geofencing/backend/internal/application/alerts"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type OutboxDatabase interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
	Exec(context.Context, string, ...any) (pgconn.CommandTag, error)
}

type OutboxStore struct{ database OutboxDatabase }

func NewOutboxStore(database OutboxDatabase) *OutboxStore { return &OutboxStore{database: database} }

func (store *OutboxStore) ReadBacklog(ctx context.Context) (alerts.PendingBacklog, error) {
	rows, err := store.database.Query(ctx, `SELECT count(*),min(created_at)
		FROM geofencing.outbox_deliveries WHERE dispatched_at IS NULL`)
	if err != nil {
		return alerts.PendingBacklog{}, fmt.Errorf("query pending alert backlog: %w", err)
	}
	defer rows.Close()
	var backlog alerts.PendingBacklog
	if !rows.Next() {
		return backlog, fmt.Errorf("read pending alert backlog: %w", errors.Join(pgx.ErrNoRows, rows.Err()))
	}
	if err := rows.Scan(&backlog.Count, &backlog.OldestCreatedAt); err != nil {
		return alerts.PendingBacklog{}, fmt.Errorf("scan pending alert backlog: %w", err)
	}
	for rows.Next() {
	} // Exhaust the result so protocol/iteration errors are observed.
	if err := rows.Err(); err != nil {
		return alerts.PendingBacklog{}, fmt.Errorf("iterate pending alert backlog: %w", err)
	}
	return backlog, nil
}

func (store *OutboxStore) Claim(ctx context.Context, claim alerts.Claim) ([]alerts.PendingDelivery, error) {
	const query = `WITH due AS (
		SELECT id FROM geofencing.outbox_deliveries
		WHERE dispatched_at IS NULL AND next_attempt_at <= $1
			AND (leased_until IS NULL OR leased_until <= $1)
		ORDER BY next_attempt_at,id FOR UPDATE SKIP LOCKED LIMIT $2
	), claimed AS (
		UPDATE geofencing.outbox_deliveries delivery
		SET lease_token=$3,leased_until=$4,attempt_count=attempt_count+1
		FROM due WHERE delivery.id=due.id
		RETURNING delivery.id,delivery.event_id,delivery.lease_token,delivery.attempt_count,delivery.created_at
	)
	SELECT claimed.id,claimed.lease_token,claimed.attempt_count,claimed.created_at,claimed.event_id,
		crossing.id,crossing.vehicle_id,crossing.geofence_id,crossing.event_type,
		crossing.latitude,crossing.longitude,crossing.occurred_at,crossing.created_at,
		crossing.vehicle_number,crossing.driver_name,crossing.geofence_name,crossing.category
	FROM claimed JOIN geofencing.alerts alert ON alert.event_id=claimed.event_id
	JOIN geofencing.crossing_events crossing ON crossing.id=alert.crossing_event_id ORDER BY claimed.id`
	rows, err := store.database.Query(ctx, query, claim.Now, claim.Limit, claim.LeaseToken, claim.LeasedUntil)
	if err != nil {
		return nil, fmt.Errorf("claim outbox rows: %w", err)
	}
	defer rows.Close()
	deliveries := make([]alerts.PendingDelivery, 0)
	for rows.Next() {
		var delivery alerts.PendingDelivery
		crossing := &delivery.Notification.Crossing
		if err := rows.Scan(&delivery.ID, &delivery.LeaseToken, &delivery.AttemptCount, &delivery.CreatedAt, &delivery.Notification.EventID,
			&crossing.ID, &crossing.VehicleID, &crossing.GeofenceID, &crossing.EventType,
			&crossing.Position.Latitude, &crossing.Position.Longitude, &crossing.OccurredAt, &crossing.CreatedAt,
			&crossing.VehicleNumber, &crossing.DriverName, &crossing.GeofenceName, &crossing.Category); err != nil {
			return nil, fmt.Errorf("read claimed alert: %w", err)
		}
		deliveries = append(deliveries, delivery)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate claimed alerts: %w", err)
	}
	return deliveries, nil
}

func (store *OutboxStore) Acknowledge(ctx context.Context, id int64, token string, now time.Time) error {
	updated, err := store.database.Exec(ctx, `UPDATE geofencing.outbox_deliveries
		SET dispatched_at=$3,lease_token=NULL,leased_until=NULL,last_error_code=NULL
		WHERE id=$1 AND lease_token=$2 AND dispatched_at IS NULL`, id, token, now)
	return deliveryUpdateResult(updated, err)
}

func (store *OutboxStore) Reschedule(ctx context.Context, id int64, token string, next time.Time, code string) error {
	updated, err := store.database.Exec(ctx, `UPDATE geofencing.outbox_deliveries
		SET next_attempt_at=$3,last_error_code=$4,lease_token=NULL,leased_until=NULL
		WHERE id=$1 AND lease_token=$2 AND dispatched_at IS NULL`, id, token, next, code)
	return deliveryUpdateResult(updated, err)
}

func deliveryUpdateResult(updated pgconn.CommandTag, err error) error {
	if err != nil {
		return fmt.Errorf("update outbox lease: %w", err)
	}
	if updated.RowsAffected() != 1 {
		return alerts.ErrLeaseLost
	}
	return nil
}

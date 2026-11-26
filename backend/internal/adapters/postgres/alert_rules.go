package postgres

import (
	"context"
	"errors"
	"fmt"

	"geofencing/backend/internal/application/alerts"
	"geofencing/backend/internal/domain"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type AlertRuleDatabase interface {
	QueryRow(context.Context, string, ...any) pgx.Row
}

type AlertRuleRepository struct{ database AlertRuleDatabase }

func NewAlertRuleRepository(database AlertRuleDatabase) *AlertRuleRepository {
	return &AlertRuleRepository{database: database}
}

func (repository *AlertRuleRepository) InsertRule(ctx context.Context, rule domain.AlertRule) error {
	var vehicleID *string
	if rule.VehicleID != "" {
		vehicleID = &rule.VehicleID
	}
	// The existing NULLS NOT DISTINCT index arbitrates global and vehicle-specific
	// duplicates. Foreign keys validate references within the same atomic statement.
	const query = `INSERT INTO geofencing.alert_rules (id,geofence_id,vehicle_id,event_type)
		VALUES ($1,$2,$3,$4)
		ON CONFLICT (geofence_id,vehicle_id,event_type) DO NOTHING RETURNING id`
	var savedID string
	err := repository.database.QueryRow(ctx, query, rule.ID, rule.GeofenceID, vehicleID, rule.EventType).Scan(&savedID)
	if errors.Is(err, pgx.ErrNoRows) {
		return alerts.ErrDuplicateRule
	}
	var constraintError *pgconn.PgError
	if errors.As(err, &constraintError) && constraintError.Code == "23503" &&
		constraintError.SchemaName == "geofencing" && constraintError.TableName == "alert_rules" {
		switch constraintError.ConstraintName {
		case "alert_rules_geofence_id_fkey":
			return errors.Join(alerts.ErrGeofenceNotFound, err)
		case "alert_rules_vehicle_id_fkey":
			return errors.Join(alerts.ErrVehicleNotFound, err)
		}
	}
	if err != nil {
		return alertRuleDatabaseError("insert alert rule", err)
	}
	return nil
}

func alertRuleDatabaseError(operation string, err error) error {
	if isDatabaseUnavailable(err) {
		err = errors.Join(alerts.ErrDatabaseUnavailable, err)
	}
	return fmt.Errorf("%s: %w", operation, err)
}

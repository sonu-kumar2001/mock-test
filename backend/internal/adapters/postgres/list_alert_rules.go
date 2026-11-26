package postgres

import (
	"context"

	"geofencing/backend/internal/application/alerts"
	"github.com/jackc/pgx/v5"
)

type AlertRuleReadDatabase interface {
	Query(context.Context, string, ...any) (pgx.Rows, error)
}

type AlertRuleReader struct{ database AlertRuleReadDatabase }

func NewAlertRuleReader(database AlertRuleReadDatabase) *AlertRuleReader {
	return &AlertRuleReader{database: database}
}

func (reader *AlertRuleReader) ListRules(ctx context.Context, filter alerts.ListFilter) ([]alerts.RuleSummary, error) {
	// A single statement supplies one snapshot for rules and their reference names.
	// Equality on vehicle_id intentionally excludes global NULL scopes when filtered.
	const query = `SELECT rule.id, rule.geofence_id, zone.name,
		COALESCE(rule.vehicle_id,''), COALESCE(vehicle.vehicle_number,''),
		rule.event_type, rule.status, rule.created_at
		FROM geofencing.alert_rules rule
		JOIN geofencing.geofences zone ON zone.id=rule.geofence_id
		LEFT JOIN geofencing.vehicles vehicle ON vehicle.id=rule.vehicle_id
		WHERE ($1::text IS NULL OR rule.geofence_id=$1)
			AND ($2::text IS NULL OR rule.vehicle_id=$2)
		ORDER BY rule.created_at DESC, rule.id DESC`
	rows, err := reader.database.Query(ctx, query, filter.GeofenceID, filter.VehicleID)
	if err != nil {
		return nil, alertRuleDatabaseError("query alert rules", err)
	}
	defer rows.Close()
	rules := make([]alerts.RuleSummary, 0)
	for rows.Next() {
		var rule alerts.RuleSummary
		if err := rows.Scan(&rule.ID, &rule.GeofenceID, &rule.GeofenceName, &rule.VehicleID, &rule.VehicleNumber,
			&rule.EventType, &rule.Status, &rule.CreatedAt); err != nil {
			return nil, alertRuleDatabaseError("read alert rule", err)
		}
		rules = append(rules, rule)
	}
	if err := rows.Err(); err != nil {
		return nil, alertRuleDatabaseError("iterate alert rules", err)
	}
	return rules, nil
}

package alerts

import (
	"context"
	"fmt"
	"time"

	"geofencing/backend/internal/domain"
)

type ListFilter struct {
	GeofenceID *string
	VehicleID  *string
}

// RuleSummary is the configuration read model, including current reference names.
type RuleSummary struct {
	ID            string
	GeofenceID    string
	GeofenceName  string
	VehicleID     string // Empty means a global rule; both vehicle fields are absent.
	VehicleNumber string
	EventType     string
	Status        string
	CreatedAt     time.Time
}

type RuleReader interface {
	// ListRules combines filters with AND and orders by created_at DESC, id DESC.
	// VehicleID selects stored specific rules, excluding global rules.
	ListRules(context.Context, ListFilter) ([]RuleSummary, error)
}

type Lister struct{ reader RuleReader }

func NewLister(reader RuleReader) *Lister { return &Lister{reader: reader} }

func (lister *Lister) List(ctx context.Context, filter ListFilter) ([]RuleSummary, error) {
	geofenceID, err := domain.NormalizeFilterID(filter.GeofenceID, "Geofence ID")
	if err != nil {
		return nil, err
	}
	vehicleID, err := domain.NormalizeFilterID(filter.VehicleID, "Vehicle ID")
	if err != nil {
		return nil, err
	}
	rules, err := lister.reader.ListRules(ctx, ListFilter{GeofenceID: geofenceID, VehicleID: vehicleID})
	if err != nil {
		return nil, fmt.Errorf("list alert rules: %w", err)
	}
	return rules, nil
}

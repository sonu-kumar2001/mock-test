package alerts

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"geofencing/backend/internal/domain"
)

var (
	ErrDuplicateRule       = errors.New("an identical alert rule already exists")
	ErrGeofenceNotFound    = errors.New("geofence does not exist")
	ErrVehicleNotFound     = errors.New("vehicle does not exist")
	ErrDatabaseUnavailable = errors.New("alert rule database is unavailable")
)

type RuleStore interface {
	// InsertRule atomically checks references and identity (geofence, vehicle scope,
	// event type). Duplicates leave the original rule unchanged, including global rules.
	InsertRule(context.Context, domain.AlertRule) error
}

type ConfigureCommand struct {
	GeofenceID string
	VehicleID  *string // Nil means the vehicle field was omitted, applying to all vehicles.
	EventType  string
}

type ConfigureResult struct {
	ID         string
	GeofenceID string
	VehicleID  string
	EventType  string
	Status     string
}

type Configurer struct {
	store RuleStore
	newID func() (string, error)
}

func NewConfigurer(store RuleStore, newID func() (string, error)) *Configurer {
	return &Configurer{store: store, newID: newID}
}

func (configurer *Configurer) Configure(ctx context.Context, command ConfigureCommand) (ConfigureResult, error) {
	rule := domain.AlertRule{GeofenceID: strings.TrimSpace(command.GeofenceID), EventType: command.EventType}
	if command.VehicleID != nil {
		rule.VehicleID = strings.TrimSpace(*command.VehicleID)
		if rule.VehicleID == "" {
			return ConfigureResult{}, &domain.ValidationError{Message: "Vehicle ID must be a nonempty string when provided; omit it for all vehicles."}
		}
	}
	if err := domain.ValidateAlertRule(rule); err != nil {
		return ConfigureResult{}, err
	}
	id, err := configurer.newID()
	if err != nil {
		return ConfigureResult{}, fmt.Errorf("generate alert rule ID: %w", err)
	}
	rule.ID = id
	if err := configurer.store.InsertRule(ctx, rule); err != nil {
		return ConfigureResult{}, fmt.Errorf("configure alert rule: %w", err)
	}
	return ConfigureResult{ID: id, GeofenceID: rule.GeofenceID, VehicleID: rule.VehicleID, EventType: rule.EventType, Status: "active"}, nil
}

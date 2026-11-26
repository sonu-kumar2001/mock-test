package domain

import "strings"

type AlertRule struct {
	ID         string
	GeofenceID string
	VehicleID  string // Empty means every vehicle.
	EventType  string
}

func ValidateAlertRule(rule AlertRule) error {
	if strings.TrimSpace(rule.GeofenceID) == "" || strings.ContainsRune(rule.GeofenceID, '\x00') {
		return &ValidationError{Message: "Geofence ID must be a nonempty string without null characters."}
	}
	if (rule.VehicleID != "" && strings.TrimSpace(rule.VehicleID) == "") || strings.ContainsRune(rule.VehicleID, '\x00') {
		return &ValidationError{Message: "Vehicle ID must be nonempty when provided and must not contain null characters."}
	}
	switch rule.EventType {
	case Entry, Exit, "both":
		return nil
	default:
		return &ValidationError{Message: "Event type must be entry, exit, or both."}
	}
}

package domain

import (
	"strings"
	"time"
)

type Vehicle struct {
	ID            string
	VehicleNumber string
	DriverName    string
	VehicleType   string
	Phone         string
	Status        string
	CreatedAt     time.Time
}

func ValidateVehicle(vehicle Vehicle) error {
	for _, field := range []struct{ name, value string }{
		{"Vehicle number", vehicle.VehicleNumber},
		{"Driver name", vehicle.DriverName},
		{"Vehicle type", vehicle.VehicleType},
		{"Phone", vehicle.Phone},
	} {
		if strings.TrimSpace(field.value) == "" {
			return &ValidationError{Message: field.name + " is required."}
		}
		// PostgreSQL text cannot store NUL, even though JSON can represent it.
		if strings.ContainsRune(field.value, '\x00') {
			return &ValidationError{Message: field.name + " must not contain null characters."}
		}
	}
	return nil
}

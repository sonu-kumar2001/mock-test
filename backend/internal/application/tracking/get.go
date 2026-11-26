package tracking

import (
	"context"
	"fmt"
	"strings"
	"time"

	"geofencing/backend/internal/domain"
)

type CurrentLocation struct {
	Position   domain.Coordinate
	RecordedAt time.Time
}

type CurrentLocationResult struct {
	VehicleID     string
	VehicleNumber string
	Location      *CurrentLocation
	Memberships   []domain.Membership
}

type CurrentLocationReader interface {
	// ReadCurrentLocation returns position and memberships from one database snapshot.
	ReadCurrentLocation(context.Context, string) (CurrentLocationResult, error)
}

type Getter struct{ reader CurrentLocationReader }

func NewGetter(reader CurrentLocationReader) *Getter { return &Getter{reader: reader} }

func (getter *Getter) Get(ctx context.Context, vehicleID string) (CurrentLocationResult, error) {
	vehicleID, err := normalizeVehicleID(vehicleID)
	if err != nil {
		return CurrentLocationResult{}, err
	}
	result, err := getter.reader.ReadCurrentLocation(ctx, vehicleID)
	if err != nil {
		return CurrentLocationResult{}, fmt.Errorf("get current vehicle location: %w", err)
	}
	return result, nil
}

func normalizeVehicleID(vehicleID string) (string, error) {
	vehicleID = strings.TrimSpace(vehicleID)
	if vehicleID == "" || strings.ContainsRune(vehicleID, '\x00') {
		return "", &domain.ValidationError{Message: "Vehicle ID must be a nonempty string without null characters."}
	}
	return vehicleID, nil
}

package vehicles

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"geofencing/backend/internal/domain"
)

var ErrDuplicateVehicle = errors.New("a vehicle with this number already exists")
var ErrDatabaseUnavailable = errors.New("vehicle database is unavailable")

type VehicleStore interface {
	// InsertVehicle atomically inserts or returns ErrDuplicateVehicle for a number
	// matching after trimming and case folding. Existing records stay unchanged.
	InsertVehicle(context.Context, domain.Vehicle) error
}

type RegisterCommand struct {
	VehicleNumber string
	DriverName    string
	VehicleType   string
	Phone         string
}

type RegisterResult struct {
	ID            string
	VehicleNumber string
	Status        string
}

type Registrar struct {
	store VehicleStore
	newID func() (string, error)
}

func NewRegistrar(store VehicleStore, newID func() (string, error)) *Registrar {
	return &Registrar{store: store, newID: newID}
}

func (registrar *Registrar) Register(ctx context.Context, command RegisterCommand) (RegisterResult, error) {
	vehicle := domain.Vehicle{
		VehicleNumber: strings.TrimSpace(command.VehicleNumber),
		DriverName:    strings.TrimSpace(command.DriverName),
		VehicleType:   strings.TrimSpace(command.VehicleType),
		Phone:         strings.TrimSpace(command.Phone),
	}
	if err := domain.ValidateVehicle(vehicle); err != nil {
		return RegisterResult{}, err
	}
	id, err := registrar.newID()
	if err != nil {
		return RegisterResult{}, fmt.Errorf("generate vehicle ID: %w", err)
	}
	vehicle.ID = id
	if err := registrar.store.InsertVehicle(ctx, vehicle); err != nil {
		return RegisterResult{}, fmt.Errorf("register vehicle: %w", err)
	}
	return RegisterResult{ID: id, VehicleNumber: vehicle.VehicleNumber, Status: "active"}, nil
}

package tracking

import (
	"context"
	"errors"
	"time"

	"geofencing/backend/internal/domain"
)

var (
	ErrVehicleNotFound     = errors.New("vehicle not found")
	ErrLocationConflict    = errors.New("different coordinates already accepted for this timestamp")
	ErrStaleLocation       = errors.New("location timestamp is older than the latest accepted sample")
	ErrDatabaseUnavailable = errors.New("tracking database is unavailable")
)

type TrackedVehicle struct {
	ID             string
	VehicleNumber  string
	DriverName     string
	LatestSampleID *int64
}

type AcceptedSample struct {
	ID          int64
	Position    domain.Coordinate
	Memberships []domain.Membership
}

type NewSample struct {
	VehicleID   string
	Position    domain.Coordinate
	RecordedAt  time.Time
	AcceptedAt  time.Time
	Memberships []domain.Membership
}

type CurrentState struct {
	VehicleID   string
	SampleID    int64
	Memberships []domain.Membership
}

type CrossingRecord struct {
	SampleID int64
	Crossing domain.Crossing
}

type Notification struct {
	EventID    string
	CrossingID string
	CreatedAt  time.Time
}

type VehicleLocker interface {
	LockVehicle(context.Context, string) (TrackedVehicle, error)
}

type SampleReader interface {
	FindSample(context.Context, string, time.Time) (AcceptedSample, bool, error)
	LatestRecordedAt(context.Context, string, int64) (time.Time, error)
}

type MembershipReader interface {
	CurrentMemberships(context.Context, string) ([]domain.Membership, error)
}

type SpatialLookup interface {
	ContainingGeofences(context.Context, domain.Coordinate) ([]domain.Membership, error)
}

type RuleReader interface {
	ActiveRules(context.Context, string) ([]domain.AlertRule, error)
}

type SampleWriter interface {
	InsertSample(context.Context, NewSample) (int64, error)
}

type CurrentStateWriter interface {
	SetCurrentState(context.Context, CurrentState) error
}

type EventWriter interface {
	InsertCrossing(context.Context, CrossingRecord) error
	EnqueueNotification(context.Context, Notification) error
}

// Every capability refers to the same transaction and its vehicle row lock.
type Transaction interface {
	VehicleLocker
	SampleReader
	MembershipReader
	SpatialLookup
	RuleReader
	SampleWriter
	CurrentStateWriter
	EventWriter
}

type UnitOfWork interface {
	WithinTransaction(context.Context, func(Transaction) error) error
}

package tracking

import (
	"context"
	"errors"
	"math"
	"reflect"
	"strconv"
	"testing"
	"time"

	"geofencing/backend/internal/domain"
)

type transactionStub struct {
	vehicle              TrackedVehicle
	accepted             AcceptedSample
	found                bool
	latest               time.Time
	previous, containing []domain.Membership
	rules                []domain.AlertRule
	failAt               string
	calls                []string
	savedSample          *NewSample
	savedState           *CurrentState
	crossings            []CrossingRecord
	notifications        []Notification
}

var errForcedFailure = errors.New("forced transaction failure")

func (tx *transactionStub) operation(name string) error {
	tx.calls = append(tx.calls, name)
	if tx.failAt == name {
		return errForcedFailure
	}
	return nil
}
func (tx *transactionStub) LockVehicle(context.Context, string) (TrackedVehicle, error) {
	return tx.vehicle, tx.operation("lock")
}
func (tx *transactionStub) FindSample(context.Context, string, time.Time) (AcceptedSample, bool, error) {
	return tx.accepted, tx.found, tx.operation("find")
}
func (tx *transactionStub) LatestRecordedAt(context.Context, string, int64) (time.Time, error) {
	return tx.latest, tx.operation("latest")
}
func (tx *transactionStub) CurrentMemberships(context.Context, string) ([]domain.Membership, error) {
	return tx.previous, tx.operation("memberships")
}
func (tx *transactionStub) ContainingGeofences(context.Context, domain.Coordinate) ([]domain.Membership, error) {
	return tx.containing, tx.operation("containing")
}
func (tx *transactionStub) ActiveRules(context.Context, string) ([]domain.AlertRule, error) {
	return tx.rules, tx.operation("rules")
}
func (tx *transactionStub) InsertSample(_ context.Context, sample NewSample) (int64, error) {
	tx.savedSample = &sample
	return 42, tx.operation("sample")
}
func (tx *transactionStub) SetCurrentState(_ context.Context, state CurrentState) error {
	tx.savedState = &state
	return tx.operation("state")
}
func (tx *transactionStub) InsertCrossing(_ context.Context, crossing CrossingRecord) error {
	tx.crossings = append(tx.crossings, crossing)
	return tx.operation("crossing")
}
func (tx *transactionStub) EnqueueNotification(_ context.Context, notification Notification) error {
	tx.notifications = append(tx.notifications, notification)
	return tx.operation("notification")
}

type unitOfWorkStub struct {
	input       transactionStub
	committed   *transactionStub
	attempted   bool
	commitError error
}

func (unit *unitOfWorkStub) WithinTransaction(ctx context.Context, work func(Transaction) error) error {
	unit.attempted = true
	if err := ctx.Err(); err != nil {
		return err
	}
	// Writes belong to this attempt; failed attempts never publish committed state.
	staged := unit.input
	if err := work(&staged); err != nil {
		return err
	}
	if unit.commitError != nil {
		return unit.commitError
	}
	unit.committed = &staged
	return nil
}

func recorderForTest(unit UnitOfWork) *Recorder {
	crossingID, notificationID := 0, 0
	return NewRecorder(unit, IDGenerators{
		Crossing: func() (string, error) {
			crossingID++
			return "viol_test_" + strconv.Itoa(crossingID), nil
		},
		Notification: func() (string, error) {
			notificationID++
			return "evt_test_" + strconv.Itoa(notificationID), nil
		},
	}, func() time.Time { return time.Date(2026, 11, 13, 11, 0, 0, 0, time.UTC) })
}

func trackingCommand() RecordCommand {
	return RecordCommand{VehicleID: "veh_test", Position: domain.Coordinate{Latitude: 0, Longitude: 0}, Timestamp: "2026-11-13T10:00:00.123456789Z"}
}

func TestFirstFixRetainsAllCrossingsAndDeduplicatesMatchingRules(t *testing.T) {
	a := domain.Membership{GeofenceID: "a", GeofenceName: "Restricted", Category: "restricted_zone"}
	b := domain.Membership{GeofenceID: "b", GeofenceName: "Unconfigured restricted", Category: "restricted_zone"}
	unit := &unitOfWorkStub{input: transactionStub{
		vehicle:    TrackedVehicle{ID: "veh_test", VehicleNumber: "Display number", DriverName: "Driver"},
		containing: []domain.Membership{b, a},
		rules:      []domain.AlertRule{{GeofenceID: "a", EventType: "entry"}, {GeofenceID: "a", VehicleID: "veh_test", EventType: "both"}},
	}}
	result, err := recorderForTest(unit).Record(context.Background(), trackingCommand())
	if err != nil {
		t.Fatal(err)
	}
	committed := unit.committed
	if !reflect.DeepEqual(result.Memberships, []domain.Membership{a, b}) || committed == nil || len(committed.crossings) != 2 || len(committed.notifications) != 1 {
		t.Fatal("first fix must enter both zones, retain both crossings, and notify once for the matching zone")
	}
	if committed.calls[0] != "lock" || committed.calls[1] != "find" || committed.savedSample.RecordedAt.Nanosecond() != 123456000 || committed.savedState.SampleID != 42 {
		t.Fatal("locking, normalization, or sample linkage is incorrect")
	}
	for _, record := range committed.crossings {
		if record.SampleID != 42 || record.Crossing.VehicleNumber != "Display number" || record.Crossing.DriverName != "Driver" || record.Crossing.EventType != domain.Entry {
			t.Fatal("crossing snapshots are incomplete")
		}
	}
}

func TestAcceptedOldRetryDoesNotReadCurrentStateOrGenerateWrites(t *testing.T) {
	latestID := int64(8)
	original := []domain.Membership{{GeofenceID: "original", GeofenceName: "Original name", Category: "toll_zone"}}
	unit := &unitOfWorkStub{input: transactionStub{vehicle: TrackedVehicle{ID: "veh_test", LatestSampleID: &latestID}, found: true, accepted: AcceptedSample{Position: domain.Coordinate{}, Memberships: original}}}
	result, err := recorderForTest(unit).Record(context.Background(), trackingCommand())
	if err != nil || !reflect.DeepEqual(result.Memberships, original) || !reflect.DeepEqual(unit.committed.calls, []string{"lock", "find"}) {
		t.Fatalf("old exact retry must replay its snapshot without freshness/rule/state evaluation: %v", err)
	}
}

func TestConflictsStaleSamplesAndCommitFailuresDoNotReportSuccess(t *testing.T) {
	latestID := int64(1)
	for _, scenario := range []struct {
		name               string
		tx                 transactionStub
		commitError, cause error
	}{
		{"conflicting accepted sample", transactionStub{vehicle: TrackedVehicle{ID: "veh_test"}, found: true, accepted: AcceptedSample{Position: domain.Coordinate{Latitude: 1}}}, nil, ErrLocationConflict},
		{"new stale sample", transactionStub{vehicle: TrackedVehicle{ID: "veh_test", LatestSampleID: &latestID}, latest: time.Date(2026, 11, 13, 12, 0, 0, 0, time.UTC)}, nil, ErrStaleLocation},
		{"commit failure", transactionStub{vehicle: TrackedVehicle{ID: "veh_test"}}, ErrDatabaseUnavailable, ErrDatabaseUnavailable},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			unit := &unitOfWorkStub{input: scenario.tx, commitError: scenario.commitError}
			result, err := recorderForTest(unit).Record(context.Background(), trackingCommand())
			if !errors.Is(err, scenario.cause) || result.VehicleID != "" || unit.committed != nil {
				t.Fatalf("failed sample committed or reported success: %v", err)
			}
		})
	}
}

func TestFailuresAtEveryAtomicWriteDiscardTheAttempt(t *testing.T) {
	for _, operation := range []string{"lock", "find", "containing", "rules", "sample", "crossing", "notification", "state"} {
		t.Run(operation, func(t *testing.T) {
			unit := &unitOfWorkStub{input: transactionStub{vehicle: TrackedVehicle{ID: "veh_test"}, failAt: operation,
				containing: []domain.Membership{{GeofenceID: "zone", GeofenceName: "Zone", Category: "toll_zone"}}, rules: []domain.AlertRule{{GeofenceID: "zone", EventType: "both"}}}}
			result, err := recorderForTest(unit).Record(context.Background(), trackingCommand())
			if !errors.Is(err, errForcedFailure) || unit.committed != nil || result.VehicleID != "" {
				t.Fatalf("failed operation escaped its transaction: %v", err)
			}
		})
	}
}

func TestInvalidLocationDoesNotOpenATransaction(t *testing.T) {
	for _, command := range []RecordCommand{
		{Position: domain.Coordinate{}, Timestamp: "2026-11-13T10:00:00Z"},
		{VehicleID: " \t", Timestamp: "2026-11-13T10:00:00Z"},
		{VehicleID: "veh_\x00test", Timestamp: "2026-11-13T10:00:00Z"},
		{VehicleID: "veh_test", Position: domain.Coordinate{Latitude: 91}, Timestamp: "2026-11-13T10:00:00Z"},
		{VehicleID: "veh_test", Position: domain.Coordinate{Latitude: -91}, Timestamp: "2026-11-13T10:00:00Z"},
		{VehicleID: "veh_test", Position: domain.Coordinate{Longitude: 181}, Timestamp: "2026-11-13T10:00:00Z"},
		{VehicleID: "veh_test", Position: domain.Coordinate{Latitude: math.NaN()}, Timestamp: "2026-11-13T10:00:00Z"},
		{VehicleID: "veh_test", Position: domain.Coordinate{Longitude: math.Inf(1)}, Timestamp: "2026-11-13T10:00:00Z"},
		{VehicleID: "veh_test", Timestamp: "2026-11-13T10:00:00"},
		{VehicleID: "veh_test", Timestamp: "2026-11-13T10:00:00+24:00"},
		{VehicleID: "veh_test", Timestamp: "2026-11-13T10:00:00,123Z"},
		{VehicleID: "veh_test"},
	} {
		unit := &unitOfWorkStub{}
		if _, err := recorderForTest(unit).Record(context.Background(), command); err == nil || unit.attempted {
			t.Fatal("invalid input reached the transaction")
		}
	}
}

func TestExistingStateReadFailuresDoNotAcceptASample(t *testing.T) {
	latestID := int64(1)
	for _, operation := range []string{"latest", "memberships"} {
		t.Run(operation, func(t *testing.T) {
			unit := &unitOfWorkStub{input: transactionStub{
				vehicle: TrackedVehicle{ID: "veh_test", LatestSampleID: &latestID}, failAt: operation,
			}}
			result, err := recorderForTest(unit).Record(context.Background(), trackingCommand())
			if !errors.Is(err, errForcedFailure) || result.VehicleID != "" || unit.committed != nil {
				t.Fatalf("failed state read accepted a sample: %v", err)
			}
		})
	}
}

func TestIDGenerationFailuresRollBackTheAttempt(t *testing.T) {
	for _, failingGenerator := range []string{"crossing", "notification"} {
		t.Run(failingGenerator, func(t *testing.T) {
			unit := &unitOfWorkStub{input: transactionStub{
				vehicle:    TrackedVehicle{ID: "veh_test"},
				containing: []domain.Membership{{GeofenceID: "zone", GeofenceName: "Zone", Category: "toll_zone"}},
				rules:      []domain.AlertRule{{GeofenceID: "zone", EventType: "entry"}},
			}}
			recorder := recorderForTest(unit)
			fail := func() (string, error) { return "", errForcedFailure }
			if failingGenerator == "crossing" {
				recorder.ids.Crossing = fail
			} else {
				recorder.ids.Notification = fail
			}
			result, err := recorder.Record(context.Background(), trackingCommand())
			if !errors.Is(err, errForcedFailure) || result.VehicleID != "" || unit.committed != nil {
				t.Fatalf("failed ID generation accepted a sample: %v", err)
			}
		})
	}
}

func TestCancelledLocationDoesNotReportSuccess(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	unit := &unitOfWorkStub{}
	result, err := recorderForTest(unit).Record(ctx, trackingCommand())
	if !errors.Is(err, context.Canceled) || result.VehicleID != "" || unit.committed != nil {
		t.Fatalf("cancelled location reported success: %v", err)
	}
}

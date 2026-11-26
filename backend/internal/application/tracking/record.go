package tracking

import (
	"context"
	"fmt"
	"sort"
	"time"

	"geofencing/backend/internal/domain"
)

type RecordCommand struct {
	VehicleID string
	Position  domain.Coordinate
	Timestamp string
}

type RecordResult struct {
	VehicleID   string
	Memberships []domain.Membership
}

type IDGenerators struct {
	Crossing     func() (string, error)
	Notification func() (string, error)
}

type Recorder struct {
	unitOfWork UnitOfWork
	ids        IDGenerators
	now        func() time.Time
}

func NewRecorder(unitOfWork UnitOfWork, ids IDGenerators, now func() time.Time) *Recorder {
	return &Recorder{unitOfWork: unitOfWork, ids: ids, now: now}
}

func (recorder *Recorder) Record(ctx context.Context, command RecordCommand) (RecordResult, error) {
	vehicleID, err := normalizeVehicleID(command.VehicleID)
	if err != nil {
		return RecordResult{}, err
	}
	command.VehicleID = vehicleID
	if err := domain.ValidateCoordinate(command.Position); err != nil {
		return RecordResult{}, err
	}
	recordedAt, err := domain.NormalizeRecordedAt(command.Timestamp)
	if err != nil {
		return RecordResult{}, err
	}
	var result RecordResult
	err = recorder.unitOfWork.WithinTransaction(ctx, func(transaction Transaction) error {
		vehicle, err := transaction.LockVehicle(ctx, command.VehicleID)
		if err != nil {
			return err
		}
		// Accepted identity is checked before freshness, including old exact retries.
		sample, found, err := transaction.FindSample(ctx, vehicle.ID, recordedAt)
		if err != nil {
			return err
		}
		if found {
			if sample.Position != command.Position {
				return ErrLocationConflict
			}
			result = RecordResult{VehicleID: vehicle.ID, Memberships: sample.Memberships}
			return nil
		}
		if vehicle.LatestSampleID != nil {
			latestAt, err := transaction.LatestRecordedAt(ctx, vehicle.ID, *vehicle.LatestSampleID)
			if err != nil {
				return err
			}
			if recordedAt.Before(latestAt) {
				return ErrStaleLocation
			}
		}
		memberships, err := recorder.acceptNewSample(ctx, transaction, vehicle, command.Position, recordedAt)
		if err != nil {
			return err
		}
		result = RecordResult{VehicleID: vehicle.ID, Memberships: memberships}
		return nil
	})
	if err != nil {
		return RecordResult{}, fmt.Errorf("record vehicle location: %w", err)
	}
	return result, nil
}

func (recorder *Recorder) acceptNewSample(ctx context.Context, transaction Transaction, vehicle TrackedVehicle, position domain.Coordinate, recordedAt time.Time) ([]domain.Membership, error) {
	var previous []domain.Membership
	if vehicle.LatestSampleID != nil {
		var err error
		previous, err = transaction.CurrentMemberships(ctx, vehicle.ID)
		if err != nil {
			return nil, err
		}
	}
	current, err := transaction.ContainingGeofences(ctx, position)
	if err != nil {
		return nil, err
	}
	current = append([]domain.Membership{}, current...)
	sort.Slice(current, func(left, right int) bool { return current[left].GeofenceID < current[right].GeofenceID })
	rules, err := transaction.ActiveRules(ctx, vehicle.ID)
	if err != nil {
		return nil, err
	}
	acceptedAt := recorder.now().UTC().Truncate(time.Microsecond)
	sampleID, err := transaction.InsertSample(ctx, NewSample{
		VehicleID: vehicle.ID, Position: position, RecordedAt: recordedAt, AcceptedAt: acceptedAt, Memberships: current,
	})
	if err != nil {
		return nil, err
	}
	previousIDs, previousZones := membershipIndex(previous)
	currentIDs, currentZones := membershipIndex(current)
	for _, transition := range domain.DetectTransitions(previousIDs, currentIDs) {
		zone := currentZones[transition.GeofenceID]
		if transition.EventType == domain.Exit {
			zone = previousZones[transition.GeofenceID]
		}
		id, err := recorder.ids.Crossing()
		if err != nil {
			return nil, fmt.Errorf("generate crossing ID: %w", err)
		}
		crossing := domain.Crossing{
			ID: id, VehicleID: vehicle.ID, GeofenceID: zone.GeofenceID, EventType: transition.EventType,
			Position: position, OccurredAt: recordedAt, CreatedAt: acceptedAt,
			VehicleNumber: vehicle.VehicleNumber, DriverName: vehicle.DriverName, GeofenceName: zone.GeofenceName, Category: zone.Category,
		}
		if err := transaction.InsertCrossing(ctx, CrossingRecord{SampleID: sampleID, Crossing: crossing}); err != nil {
			return nil, err
		}
		if err := recorder.enqueueMatchingNotification(ctx, transaction, crossing, rules); err != nil {
			return nil, err
		}
	}
	if err := transaction.SetCurrentState(ctx, CurrentState{VehicleID: vehicle.ID, SampleID: sampleID, Memberships: current}); err != nil {
		return nil, err
	}
	return current, nil
}

func (recorder *Recorder) enqueueMatchingNotification(ctx context.Context, transaction Transaction, crossing domain.Crossing, rules []domain.AlertRule) error {
	for _, rule := range rules {
		if !domain.MatchesAlertRule(rule, crossing) {
			continue
		}
		eventID, err := recorder.ids.Notification()
		if err != nil {
			return fmt.Errorf("generate notification ID: %w", err)
		}
		// One notification per crossing, regardless of how many rules match.
		return transaction.EnqueueNotification(ctx, Notification{EventID: eventID, CrossingID: crossing.ID, CreatedAt: crossing.CreatedAt})
	}
	return nil
}

func membershipIndex(memberships []domain.Membership) ([]string, map[string]domain.Membership) {
	ids := make([]string, 0, len(memberships))
	zones := make(map[string]domain.Membership, len(memberships))
	for _, membership := range memberships {
		ids = append(ids, membership.GeofenceID)
		zones[membership.GeofenceID] = membership
	}
	return ids, zones
}

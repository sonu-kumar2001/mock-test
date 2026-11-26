package history

import (
	"context"
	"errors"
	"fmt"
	"time"

	"geofencing/backend/internal/domain"
)

var ErrDatabaseUnavailable = errors.New("history database is unavailable")

type ListQuery struct {
	VehicleID  *string
	GeofenceID *string
	StartDate  *string
	EndDate    *string
	Limit      *int64
	Offset     *int64
}

// Filter contains normalized, validated values ready for a history reader.
type Filter struct {
	VehicleID  *string
	GeofenceID *string
	StartDate  *time.Time
	EndDate    *time.Time
	Limit      int64
	Offset     int64
}

type Violation struct {
	ID            string
	VehicleID     string
	VehicleNumber string
	GeofenceID    string
	GeofenceName  string
	EventType     string
	Position      domain.Coordinate
	OccurredAt    time.Time
}

type Page struct {
	Violations []Violation
	TotalCount int64
}

type Reader interface {
	// ReadHistory returns rows and the pre-pagination count from one snapshot.
	// Unknown IDs and offsets past the last row produce an empty page, retaining its count.
	ReadHistory(context.Context, Filter) (Page, error)
}

type Lister struct{ reader Reader }

func NewLister(reader Reader) *Lister { return &Lister{reader: reader} }

func (lister *Lister) List(ctx context.Context, query ListQuery) (Page, error) {
	filter, err := normalizeQuery(query)
	if err != nil {
		return Page{}, err
	}
	page, err := lister.reader.ReadHistory(ctx, filter)
	if err != nil {
		return Page{}, fmt.Errorf("list crossing history: %w", err)
	}
	return page, nil
}

func normalizeQuery(query ListQuery) (Filter, error) {
	filter := Filter{Limit: 50}
	var err error
	filter.VehicleID, err = domain.NormalizeFilterID(query.VehicleID, "Vehicle ID")
	if err != nil {
		return Filter{}, err
	}
	filter.GeofenceID, err = domain.NormalizeFilterID(query.GeofenceID, "Geofence ID")
	if err != nil {
		return Filter{}, err
	}
	filter.StartDate, err = normalizeDate(query.StartDate, "start_date")
	if err != nil {
		return Filter{}, err
	}
	filter.EndDate, err = normalizeDate(query.EndDate, "end_date")
	if err != nil {
		return Filter{}, err
	}
	if filter.StartDate != nil && filter.EndDate != nil && filter.StartDate.After(*filter.EndDate) {
		return Filter{}, &domain.ValidationError{Message: "start_date must not be after end_date."}
	}
	if query.Limit != nil {
		filter.Limit = *query.Limit
	}
	if filter.Limit < 1 || filter.Limit > 500 {
		return Filter{}, &domain.ValidationError{Message: "limit must be an integer from 1 to 500."}
	}
	if query.Offset != nil {
		filter.Offset = *query.Offset
	}
	if filter.Offset < 0 {
		return Filter{}, &domain.ValidationError{Message: "offset must be a nonnegative integer."}
	}
	return filter, nil
}

func normalizeDate(value *string, label string) (*time.Time, error) {
	if value == nil {
		return nil, nil
	}
	normalized, err := domain.NormalizeRecordedAt(*value)
	if err != nil {
		return nil, &domain.ValidationError{Message: label + " must be an RFC 3339 timestamp with a timezone offset or Z."}
	}
	return &normalized, nil
}

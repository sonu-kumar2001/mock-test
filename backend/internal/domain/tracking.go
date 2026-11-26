package domain

import (
	"regexp"
	"sort"
	"time"
)

const (
	Entry = "entry"
	Exit  = "exit"
)

type Membership struct {
	GeofenceID   string
	GeofenceName string
	Category     string
}

type Transition struct {
	GeofenceID string
	EventType  string
}

type Crossing struct {
	ID            string
	VehicleID     string
	GeofenceID    string
	EventType     string
	Position      Coordinate
	OccurredAt    time.Time
	CreatedAt     time.Time
	VehicleNumber string
	DriverName    string
	GeofenceName  string
	Category      string
}

// Go's layout parser accepts some non-RFC-3339 forms; validate the lexical shape first.
var recordedTimestampPattern = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$`)

func NormalizeRecordedAt(value string) (time.Time, error) {
	if !recordedTimestampPattern.MatchString(value) {
		return time.Time{}, &ValidationError{Message: "Timestamp must be an RFC 3339 timestamp with a timezone offset or Z."}
	}
	recordedAt, err := time.Parse(time.RFC3339Nano, value)
	if err != nil {
		return time.Time{}, &ValidationError{Message: "Timestamp must be an RFC 3339 timestamp with a timezone offset or Z."}
	}
	return recordedAt.UTC().Truncate(time.Microsecond), nil
}

func DetectTransitions(previousIDs, nextIDs []string) []Transition {
	previous := make(map[string]bool, len(previousIDs))
	next := make(map[string]bool, len(nextIDs))
	for _, id := range previousIDs {
		previous[id] = true
	}
	for _, id := range nextIDs {
		next[id] = true
	}
	transitions := make([]Transition, 0)
	for id := range previous {
		if !next[id] {
			transitions = append(transitions, Transition{GeofenceID: id, EventType: Exit})
		}
	}
	for id := range next {
		if !previous[id] {
			transitions = append(transitions, Transition{GeofenceID: id, EventType: Entry})
		}
	}
	sort.Slice(transitions, func(left, right int) bool { return transitions[left].GeofenceID < transitions[right].GeofenceID })
	return transitions
}

func MatchesAlertRule(rule AlertRule, crossing Crossing) bool {
	if rule.GeofenceID != crossing.GeofenceID || (rule.VehicleID != "" && rule.VehicleID != crossing.VehicleID) {
		return false
	}
	return rule.EventType == "both" || rule.EventType == crossing.EventType
}

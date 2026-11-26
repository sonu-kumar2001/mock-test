package domain

import (
	"reflect"
	"testing"
	"time"
)

func TestNormalizeRecordedAtUsesUTCTruncatedMicroseconds(t *testing.T) {
	expected := time.Date(2026, 11, 13, 10, 0, 0, 123456000, time.UTC)
	for _, input := range []string{"2026-11-13T10:00:00.123456789Z", "2026-11-13T15:30:00.123456999+05:30"} {
		actual, err := NormalizeRecordedAt(input)
		if err != nil || actual != expected {
			t.Fatalf("incorrect normalized time: %v error=%v", actual, err)
		}
	}
	for _, input := range []string{"", "2026-11-13", "2026-11-13T10:00:00", "2026-02-30T10:00:00Z", "not a timestamp",
		"2026-11-13T1:00:00Z", "2026-11-13T10:00:00,123Z", "2026-11-13T10:00:00+24:00", "2026-11-13T10:00:00+23:60"} {
		if _, err := NormalizeRecordedAt(input); err == nil {
			t.Fatalf("invalid timestamp accepted: %s", input)
		}
	}
}

func TestDetectTransitionsAreMembershipChanges(t *testing.T) {
	for _, scenario := range []struct {
		previous, next []string
		expected       []Transition
	}{
		{nil, []string{"b", "a", "a"}, []Transition{{GeofenceID: "a", EventType: Entry}, {GeofenceID: "b", EventType: Entry}}},
		{[]string{"a"}, []string{"a"}, []Transition{}},
		{[]string{"b", "a"}, []string{"c", "b"}, []Transition{{GeofenceID: "a", EventType: Exit}, {GeofenceID: "c", EventType: Entry}}},
		{[]string{"a"}, nil, []Transition{{GeofenceID: "a", EventType: Exit}}},
	} {
		if actual := DetectTransitions(scenario.previous, scenario.next); !reflect.DeepEqual(actual, scenario.expected) {
			t.Fatalf("incorrect transitions: %v", actual)
		}
	}
}

func TestAlertRuleScopeAndDirection(t *testing.T) {
	for _, vehicleScope := range []string{"", "veh_match", "veh_other"} {
		for _, direction := range []string{Entry, Exit, "both"} {
			for _, event := range []string{Entry, Exit} {
				rule := AlertRule{GeofenceID: "geo_zone", VehicleID: vehicleScope, EventType: direction}
				crossing := Crossing{VehicleID: "veh_match", GeofenceID: "geo_zone", EventType: event}
				expected := vehicleScope != "veh_other" && (direction == "both" || direction == event)
				if actual := MatchesAlertRule(rule, crossing); actual != expected {
					t.Fatalf("incorrect scope/direction match: scope=%s direction=%s event=%s", vehicleScope, direction, event)
				}
				crossing.GeofenceID = "geo_other"
				if MatchesAlertRule(rule, crossing) {
					t.Fatal("rule matched another geofence")
				}
			}
		}
	}
}

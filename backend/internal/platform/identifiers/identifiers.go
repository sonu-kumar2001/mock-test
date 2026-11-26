package identifiers

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
)

func NewGeofenceID() (string, error) { return newID("geo_") }

func NewVehicleID() (string, error) { return newID("veh_") }

func NewAlertRuleID() (string, error) { return newID("alert_") }

func NewCrossingID() (string, error) { return newID("viol_") }

func NewNotificationID() (string, error) { return newID("evt_") }

func NewLeaseToken() (string, error) { return newID("lease_") }

func NewRequestID() (string, error) { return newID("req_") }

func newID(prefix string) (string, error) {
	var bytes [16]byte
	if _, err := rand.Read(bytes[:]); err != nil {
		return "", fmt.Errorf("read random identifier: %w", err)
	}
	return prefix + hex.EncodeToString(bytes[:]), nil
}

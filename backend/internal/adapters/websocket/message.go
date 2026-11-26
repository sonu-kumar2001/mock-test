package websocket

import (
	"encoding/json"
	"time"

	"geofencing/backend/internal/application/alerts"
)

type alertMessage struct {
	EventID   string `json:"event_id"`
	EventType string `json:"event_type"`
	Timestamp string `json:"timestamp"`
	Vehicle   struct {
		ID         string `json:"vehicle_id"`
		Number     string `json:"vehicle_number"`
		DriverName string `json:"driver_name"`
	} `json:"vehicle"`
	Geofence struct {
		ID       string `json:"geofence_id"`
		Name     string `json:"geofence_name"`
		Category string `json:"category"`
	} `json:"geofence"`
	Location struct {
		Latitude  float64 `json:"latitude"`
		Longitude float64 `json:"longitude"`
	} `json:"location"`
}

func encodeAlert(notification alerts.Notification) ([]byte, error) {
	crossing := notification.Crossing
	message := alertMessage{
		EventID:   notification.EventID,
		EventType: crossing.EventType,
		Timestamp: crossing.OccurredAt.UTC().Format(time.RFC3339Nano),
	}
	message.Vehicle.ID = crossing.VehicleID
	message.Vehicle.Number = crossing.VehicleNumber
	message.Vehicle.DriverName = crossing.DriverName
	message.Geofence.ID = crossing.GeofenceID
	message.Geofence.Name = crossing.GeofenceName
	message.Geofence.Category = crossing.Category
	message.Location.Latitude = crossing.Position.Latitude
	message.Location.Longitude = crossing.Position.Longitude
	return json.Marshal(message)
}

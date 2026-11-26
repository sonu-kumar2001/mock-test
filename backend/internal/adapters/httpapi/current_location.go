package httpapi

import (
	"context"
	"net/http"
	"net/url"
	"time"

	"geofencing/backend/internal/application/tracking"
)

type VehicleLocationGetter interface {
	Get(context.Context, string) (tracking.CurrentLocationResult, error)
}

type currentLocationResponse struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
	Timestamp string  `json:"timestamp"`
}

type currentMembershipResponse struct {
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Category     string `json:"category"`
}

type vehicleLocationResponse struct {
	VehicleID        string                      `json:"vehicle_id"`
	VehicleNumber    string                      `json:"vehicle_number"`
	CurrentLocation  *currentLocationResponse    `json:"current_location"`
	CurrentGeofences []currentMembershipResponse `json:"current_geofences"`
	TimeNS           string                      `json:"time_ns"`
}

func (handler *Handler) getVehicleLocation(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	if !handler.requireGet(writer, request, started) {
		return
	}
	query, err := url.ParseQuery(request.URL.RawQuery)
	if err != nil || len(query) != 0 {
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", "This endpoint does not accept query parameters; provide the vehicle ID in the path.")
		return
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	result, err := handler.locationGetter.Get(ctx, request.PathValue("vehicle_id"))
	if err != nil {
		handler.writeLocationError(writer, started, ctx, err, "Current vehicle location retrieval failed.")
		return
	}
	response := vehicleLocationResponse{
		VehicleID: result.VehicleID, VehicleNumber: result.VehicleNumber,
		CurrentGeofences: make([]currentMembershipResponse, len(result.Memberships)),
	}
	if result.Location != nil {
		response.CurrentLocation = &currentLocationResponse{
			Latitude: result.Location.Position.Latitude, Longitude: result.Location.Position.Longitude,
			Timestamp: result.Location.RecordedAt.UTC().Format(time.RFC3339Nano),
		}
	}
	for index, membership := range result.Memberships {
		response.CurrentGeofences[index] = currentMembershipResponse{
			GeofenceID: membership.GeofenceID, GeofenceName: membership.GeofenceName, Category: membership.Category,
		}
	}
	response.TimeNS = elapsed(started)
	writeJSON(writer, handler.logger, http.StatusOK, response)
}

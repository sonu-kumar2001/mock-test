package httpapi

import (
	"context"
	"errors"
	"net/http"
	"time"

	"geofencing/backend/internal/application/tracking"
	"geofencing/backend/internal/domain"
	"geofencing/backend/internal/platform/logging"
)

type VehicleLocationRecorder interface {
	Record(context.Context, tracking.RecordCommand) (tracking.RecordResult, error)
}

type recordLocationRequest struct {
	VehicleID string   `json:"vehicle_id"`
	Latitude  *float64 `json:"latitude"`
	Longitude *float64 `json:"longitude"`
	Timestamp string   `json:"timestamp"`
}

type acceptedMembershipResponse struct {
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Status       string `json:"status"`
}

type recordLocationResponse struct {
	VehicleID        string                       `json:"vehicle_id"`
	LocationUpdated  bool                         `json:"location_updated"`
	CurrentGeofences []acceptedMembershipResponse `json:"current_geofences"`
	TimeNS           string                       `json:"time_ns"`
}

func (handler *Handler) recordVehicleLocation(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	if request.Method != http.MethodPost {
		writer.Header().Set("Allow", http.MethodPost)
		writeError(writer, handler.logger, started, http.StatusMethodNotAllowed, "method_not_allowed", "Use POST for this endpoint.")
		return
	}
	var input recordLocationRequest
	if !handler.decodeJSONBody(writer, request, started, &input, "Provide one JSON object with the documented location fields and value types.") {
		return
	}
	if input.Latitude == nil || input.Longitude == nil {
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", "Latitude and longitude are required numbers; zero is valid.")
		return
	}
	command := tracking.RecordCommand{
		VehicleID: input.VehicleID, Position: domain.Coordinate{Latitude: *input.Latitude, Longitude: *input.Longitude}, Timestamp: input.Timestamp,
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	result, err := handler.locationRecorder.Record(ctx, command)
	if err != nil {
		handler.writeLocationError(writer, started, ctx, err, "Vehicle location update failed.")
		return
	}
	response := recordLocationResponse{
		VehicleID: result.VehicleID, LocationUpdated: true, CurrentGeofences: make([]acceptedMembershipResponse, len(result.Memberships)),
	}
	for index, membership := range result.Memberships {
		response.CurrentGeofences[index] = acceptedMembershipResponse{
			GeofenceID: membership.GeofenceID, GeofenceName: membership.GeofenceName, Status: "inside",
		}
	}
	response.TimeNS = elapsed(started)
	writeJSON(writer, handler.logger, http.StatusOK, response)
}

func (handler *Handler) writeLocationError(writer http.ResponseWriter, started time.Time, ctx context.Context, err error, failureMessage string) {
	var validationError *domain.ValidationError
	switch {
	case errors.As(err, &validationError):
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", validationError.Message)
	case errors.Is(err, tracking.ErrVehicleNotFound):
		writeError(writer, handler.logger, started, http.StatusNotFound, "not_found", "The vehicle does not exist.")
	case errors.Is(err, tracking.ErrLocationConflict):
		writeError(writer, handler.logger, started, http.StatusConflict, "location_conflict", "Different coordinates were already accepted for this timestamp.")
	case errors.Is(err, tracking.ErrStaleLocation):
		writeError(writer, handler.logger, started, http.StatusConflict, "stale_location", "Timestamp is older than the latest accepted location.")
	case ctx.Err() != nil || errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "operation_timeout", "The database operation could not finish in time.")
	case errors.Is(err, tracking.ErrDatabaseUnavailable):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "database_unavailable", "The database is temporarily unavailable. Retry the same request.")
	default:
		logging.Failure(ctx, handler.logger, failureMessage, err)
		writeError(writer, handler.logger, started, http.StatusInternalServerError, "internal_error", failureMessage)
	}
}

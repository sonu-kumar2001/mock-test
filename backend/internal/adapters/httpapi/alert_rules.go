package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"geofencing/backend/internal/application/alerts"
	"geofencing/backend/internal/domain"
	"geofencing/backend/internal/platform/logging"
)

type AlertConfigurer interface {
	Configure(context.Context, alerts.ConfigureCommand) (alerts.ConfigureResult, error)
}

type configureAlertRequest struct {
	GeofenceID string          `json:"geofence_id"`
	VehicleID  json.RawMessage `json:"vehicle_id"`
	EventType  string          `json:"event_type"`
}

type configureAlertResponse struct {
	AlertID    string `json:"alert_id"`
	GeofenceID string `json:"geofence_id"`
	VehicleID  string `json:"vehicle_id,omitempty"`
	EventType  string `json:"event_type"`
	Status     string `json:"status"`
	TimeNS     string `json:"time_ns"`
}

func (handler *Handler) configureAlert(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	if request.Method != http.MethodPost {
		writer.Header().Set("Allow", http.MethodPost)
		writeError(writer, handler.logger, started, http.StatusMethodNotAllowed, "method_not_allowed", "Use POST for this endpoint.")
		return
	}
	var input configureAlertRequest
	if !handler.decodeJSONBody(writer, request, started, &input, "Provide one JSON object with the documented alert rule fields and value types.") {
		return
	}
	var vehicleID *string
	if len(input.VehicleID) > 0 {
		// A pointer alone cannot distinguish omitted vehicle_id from explicit null.
		if err := json.Unmarshal(input.VehicleID, &vehicleID); err != nil || vehicleID == nil {
			writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", "Vehicle ID must be a string when provided; omit it for all vehicles.")
			return
		}
	}
	command := alerts.ConfigureCommand{
		GeofenceID: input.GeofenceID, VehicleID: vehicleID, EventType: input.EventType,
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	result, err := handler.alertConfigurer.Configure(ctx, command)
	if err != nil {
		handler.writeAlertRuleError(writer, started, ctx, err, "Alert rule configuration failed.")
		return
	}
	writeJSON(writer, handler.logger, http.StatusCreated, configureAlertResponse{
		AlertID: result.ID, GeofenceID: result.GeofenceID, VehicleID: result.VehicleID, EventType: result.EventType, Status: result.Status, TimeNS: elapsed(started),
	})
}

func (handler *Handler) writeAlertRuleError(writer http.ResponseWriter, started time.Time, ctx context.Context, err error, failureMessage string) {
	var validation *domain.ValidationError
	switch {
	case errors.As(err, &validation):
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", validation.Message)
	case errors.Is(err, alerts.ErrDuplicateRule):
		writeError(writer, handler.logger, started, http.StatusConflict, "duplicate_alert_rule", "An identical alert rule already exists.")
	case errors.Is(err, alerts.ErrGeofenceNotFound):
		writeError(writer, handler.logger, started, http.StatusNotFound, "not_found", "The geofence does not exist.")
	case errors.Is(err, alerts.ErrVehicleNotFound):
		writeError(writer, handler.logger, started, http.StatusNotFound, "not_found", "The vehicle does not exist.")
	case ctx.Err() != nil || errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "operation_timeout", "The database operation could not finish in time.")
	case errors.Is(err, alerts.ErrDatabaseUnavailable):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "database_unavailable", "The database is temporarily unavailable.")
	default:
		logging.Failure(ctx, handler.logger, failureMessage, err)
		writeError(writer, handler.logger, started, http.StatusInternalServerError, "internal_error", failureMessage)
	}
}

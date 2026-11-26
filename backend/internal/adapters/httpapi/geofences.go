package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"geofencing/backend/internal/application/geofences"
	"geofencing/backend/internal/domain"
	"geofencing/backend/internal/platform/logging"
)

type GeofenceCreator interface {
	Create(context.Context, geofences.CreateCommand) (geofences.CreateResult, error)
}

type createGeofenceRequest struct {
	Name        string          `json:"name"`
	Description json.RawMessage `json:"description"`
	Category    string          `json:"category"`
	Coordinates [][]*float64    `json:"coordinates"`
}

type createGeofenceResponse struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Status string `json:"status"`
	TimeNS string `json:"time_ns"`
}

func (handler *Handler) createGeofence(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	var input createGeofenceRequest
	if !handler.decodeJSONBody(writer, request, started, &input, "Provide one JSON object with the documented geofence fields and value types.") {
		return
	}
	command, err := input.command()
	if err != nil {
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", err.Error())
		return
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	result, err := handler.geofenceCreator.Create(ctx, command)
	if err != nil {
		handler.writeGeofenceError(writer, started, ctx, err, "Geofence creation failed.")
		return
	}
	writeJSON(writer, handler.logger, http.StatusCreated, createGeofenceResponse{
		ID: result.ID, Name: result.Name, Status: result.Status, TimeNS: elapsed(started),
	})
}

func (input createGeofenceRequest) command() (geofences.CreateCommand, error) {
	command := geofences.CreateCommand{Name: input.Name, Category: input.Category}
	if len(input.Description) > 0 {
		var description *string
		if err := json.Unmarshal(input.Description, &description); err != nil || description == nil {
			return command, &domain.ValidationError{Message: "Description must be a string when provided."}
		}
		command.Description = *description
	}
	command.Coordinates = make([]domain.Coordinate, len(input.Coordinates))
	for index, pair := range input.Coordinates {
		if len(pair) != 2 || pair[0] == nil || pair[1] == nil {
			return command, &domain.ValidationError{Message: "Each coordinate must contain exactly two numbers: [latitude, longitude]."}
		}
		command.Coordinates[index] = domain.Coordinate{Latitude: *pair[0], Longitude: *pair[1]}
	}
	return command, nil
}

func (handler *Handler) writeGeofenceError(writer http.ResponseWriter, started time.Time, ctx context.Context, err error, failureMessage string) {
	var validationError *domain.ValidationError
	switch {
	case errors.Is(err, geofences.ErrDuplicateGeofence):
		writeError(writer, handler.logger, started, http.StatusConflict, "duplicate_geofence", "A geofence with the same name, category, and polygon already exists.")
	case errors.As(err, &validationError):
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", validationError.Message)
	case ctx.Err() != nil || errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "operation_timeout", "The database operation could not finish in time.")
	case errors.Is(err, geofences.ErrDatabaseUnavailable):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "database_unavailable", "The database is temporarily unavailable.")
	default:
		logging.Failure(ctx, handler.logger, failureMessage, err)
		writeError(writer, handler.logger, started, http.StatusInternalServerError, "internal_error", failureMessage)
	}
}

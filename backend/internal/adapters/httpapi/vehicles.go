package httpapi

import (
	"context"
	"errors"
	"net/http"
	"time"

	"geofencing/backend/internal/application/vehicles"
	"geofencing/backend/internal/domain"
	"geofencing/backend/internal/platform/logging"
)

type VehicleRegistrar interface {
	Register(context.Context, vehicles.RegisterCommand) (vehicles.RegisterResult, error)
}

type registerVehicleRequest struct {
	VehicleNumber string `json:"vehicle_number"`
	DriverName    string `json:"driver_name"`
	VehicleType   string `json:"vehicle_type"`
	Phone         string `json:"phone"`
}

type registerVehicleResponse struct {
	ID            string `json:"id"`
	VehicleNumber string `json:"vehicle_number"`
	Status        string `json:"status"`
	TimeNS        string `json:"time_ns"`
}

func (handler *Handler) registerVehicle(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	var input registerVehicleRequest
	if !handler.decodeJSONBody(writer, request, started, &input, "Provide one JSON object with the documented vehicle fields and value types.") {
		return
	}
	command := vehicles.RegisterCommand{
		VehicleNumber: input.VehicleNumber, DriverName: input.DriverName,
		VehicleType: input.VehicleType, Phone: input.Phone,
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	result, err := handler.vehicleRegistrar.Register(ctx, command)
	if err != nil {
		handler.writeVehicleError(writer, started, ctx, err, "Vehicle registration failed.")
		return
	}
	writeJSON(writer, handler.logger, http.StatusCreated, registerVehicleResponse{
		ID: result.ID, VehicleNumber: result.VehicleNumber, Status: result.Status, TimeNS: elapsed(started),
	})
}

func (handler *Handler) writeVehicleError(writer http.ResponseWriter, started time.Time, ctx context.Context, err error, failureMessage string) {
	var validationError *domain.ValidationError
	switch {
	case errors.Is(err, vehicles.ErrDuplicateVehicle):
		writeError(writer, handler.logger, started, http.StatusConflict, "duplicate_vehicle", "A vehicle with this number already exists.")
	case errors.As(err, &validationError):
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", validationError.Message)
	case ctx.Err() != nil || errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "operation_timeout", "The database operation could not finish in time.")
	case errors.Is(err, vehicles.ErrDatabaseUnavailable):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "database_unavailable", "The database is temporarily unavailable.")
	default:
		logging.Failure(ctx, handler.logger, failureMessage, err)
		writeError(writer, handler.logger, started, http.StatusInternalServerError, "internal_error", failureMessage)
	}
}

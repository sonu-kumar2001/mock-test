package httpapi

import (
	"context"
	"net/http"
	"net/url"
	"time"

	"geofencing/backend/internal/domain"
)

type VehicleLister interface {
	List(context.Context) ([]domain.Vehicle, error)
}

type listedVehicleResponse struct {
	ID            string `json:"id"`
	VehicleNumber string `json:"vehicle_number"`
	DriverName    string `json:"driver_name"`
	VehicleType   string `json:"vehicle_type"`
	Phone         string `json:"phone"`
	Status        string `json:"status"`
	CreatedAt     string `json:"created_at"`
}

type listVehiclesResponse struct {
	Vehicles []listedVehicleResponse `json:"vehicles"`
	TimeNS   string                  `json:"time_ns"`
}

func (handler *Handler) listVehicles(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	query, err := url.ParseQuery(request.URL.RawQuery)
	if err != nil || len(query) != 0 {
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", "This endpoint does not accept query parameters; use GET /vehicles.")
		return
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	vehicles, err := handler.vehicleLister.List(ctx)
	if err != nil {
		handler.writeVehicleError(writer, started, ctx, err, "Vehicle listing failed.")
		return
	}
	response := listVehiclesResponse{Vehicles: make([]listedVehicleResponse, len(vehicles))}
	for index, vehicle := range vehicles {
		response.Vehicles[index] = listedVehicleResponse{
			ID: vehicle.ID, VehicleNumber: vehicle.VehicleNumber, DriverName: vehicle.DriverName,
			VehicleType: vehicle.VehicleType, Phone: vehicle.Phone, Status: vehicle.Status,
			CreatedAt: vehicle.CreatedAt.UTC().Format(time.RFC3339Nano),
		}
	}
	response.TimeNS = elapsed(started)
	writeJSON(writer, handler.logger, http.StatusOK, response)
}

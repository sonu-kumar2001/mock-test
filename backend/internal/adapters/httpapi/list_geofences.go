package httpapi

import (
	"context"
	"net/http"
	"net/url"
	"time"

	"geofencing/backend/internal/application/geofences"
	"geofencing/backend/internal/domain"
)

type GeofenceLister interface {
	List(context.Context, geofences.ListFilter) ([]domain.Geofence, error)
}

type listedGeofenceResponse struct {
	ID          string       `json:"id"`
	Name        string       `json:"name"`
	Description string       `json:"description"`
	Coordinates [][2]float64 `json:"coordinates"`
	Category    string       `json:"category"`
	CreatedAt   string       `json:"created_at"`
}

type listGeofencesResponse struct {
	Geofences []listedGeofenceResponse `json:"geofences"`
	TimeNS    string                   `json:"time_ns"`
}

func (handler *Handler) listGeofences(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	filter, err := geofenceListFilter(request.URL.RawQuery)
	if err != nil {
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", err.Error())
		return
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	geofences, err := handler.geofenceLister.List(ctx, filter)
	if err != nil {
		handler.writeGeofenceError(writer, started, ctx, err, "Geofence listing failed.")
		return
	}
	response := listGeofencesResponse{Geofences: make([]listedGeofenceResponse, len(geofences))}
	for index, geofence := range geofences {
		coordinates := make([][2]float64, len(geofence.Coordinates))
		for coordinateIndex, coordinate := range geofence.Coordinates {
			coordinates[coordinateIndex] = [2]float64{coordinate.Latitude, coordinate.Longitude}
		}
		response.Geofences[index] = listedGeofenceResponse{
			ID: geofence.ID, Name: geofence.Name, Description: geofence.Description,
			Coordinates: coordinates, Category: geofence.Category,
			CreatedAt: geofence.CreatedAt.UTC().Format(time.RFC3339Nano),
		}
	}
	response.TimeNS = elapsed(started)
	writeJSON(writer, handler.logger, http.StatusOK, response)
}

func geofenceListFilter(rawQuery string) (geofences.ListFilter, error) {
	filter := geofences.ListFilter{}
	query, err := url.ParseQuery(rawQuery)
	if err != nil {
		return filter, &domain.ValidationError{Message: "Query parameters must use valid URL encoding."}
	}
	for key := range query {
		if key != "category" {
			return filter, &domain.ValidationError{Message: "Only the category query parameter is supported."}
		}
	}
	if categories, provided := query["category"]; provided {
		if len(categories) != 1 {
			return filter, &domain.ValidationError{Message: "Provide category at most once."}
		}
		filter.Category = &categories[0]
	}
	return filter, nil
}

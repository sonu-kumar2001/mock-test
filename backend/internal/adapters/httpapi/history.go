package httpapi

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"geofencing/backend/internal/application/history"
	"geofencing/backend/internal/domain"
	"geofencing/backend/internal/platform/logging"
)

type HistoryLister interface {
	List(context.Context, history.ListQuery) (history.Page, error)
}

type violationResponse struct {
	ID            string  `json:"id"`
	VehicleID     string  `json:"vehicle_id"`
	VehicleNumber string  `json:"vehicle_number"`
	GeofenceID    string  `json:"geofence_id"`
	GeofenceName  string  `json:"geofence_name"`
	EventType     string  `json:"event_type"`
	Latitude      float64 `json:"latitude"`
	Longitude     float64 `json:"longitude"`
	Timestamp     string  `json:"timestamp"`
}

type historyResponse struct {
	Violations []violationResponse `json:"violations"`
	TotalCount int64               `json:"total_count"`
	TimeNS     string              `json:"time_ns"`
}

func (handler *Handler) listHistory(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	if !handler.requireGet(writer, request, started) {
		return
	}
	query, err := historyListQuery(request.URL.RawQuery)
	if err != nil {
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", err.Error())
		return
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	page, err := handler.historyLister.List(ctx, query)
	if err != nil {
		handler.writeHistoryError(writer, started, ctx, err)
		return
	}
	response := historyResponse{Violations: make([]violationResponse, len(page.Violations)), TotalCount: page.TotalCount}
	for index, violation := range page.Violations {
		response.Violations[index] = violationResponse{
			ID: violation.ID, VehicleID: violation.VehicleID, VehicleNumber: violation.VehicleNumber,
			GeofenceID: violation.GeofenceID, GeofenceName: violation.GeofenceName, EventType: violation.EventType,
			Latitude: violation.Position.Latitude, Longitude: violation.Position.Longitude,
			Timestamp: violation.OccurredAt.UTC().Format(time.RFC3339Nano),
		}
	}
	response.TimeNS = elapsed(started)
	writeJSON(writer, handler.logger, http.StatusOK, response)
}

func historyListQuery(rawQuery string) (history.ListQuery, error) {
	filter := history.ListQuery{}
	query, err := url.ParseQuery(rawQuery)
	if err != nil {
		return filter, &domain.ValidationError{Message: "Query parameters must use valid URL encoding."}
	}
	for key, values := range query {
		if len(values) != 1 {
			return filter, &domain.ValidationError{Message: "Provide each query parameter at most once."}
		}
		switch key {
		case "vehicle_id":
			filter.VehicleID = &values[0]
		case "geofence_id":
			filter.GeofenceID = &values[0]
		case "start_date":
			filter.StartDate = &values[0]
		case "end_date":
			filter.EndDate = &values[0]
		case "limit":
			filter.Limit, err = historyInteger(values[0], "limit")
			if err != nil {
				return filter, err
			}
		case "offset":
			filter.Offset, err = historyInteger(values[0], "offset")
			if err != nil {
				return filter, err
			}
		default:
			return filter, &domain.ValidationError{Message: "Only vehicle_id, geofence_id, start_date, end_date, limit, and offset query parameters are supported."}
		}
	}
	return filter, nil
}

func historyInteger(value string, label string) (*int64, error) {
	parsed, err := strconv.ParseInt(value, 10, 64)
	if err != nil {
		return nil, &domain.ValidationError{Message: label + " must be a valid 64-bit integer."}
	}
	return &parsed, nil
}

func (handler *Handler) writeHistoryError(writer http.ResponseWriter, started time.Time, ctx context.Context, err error) {
	var validation *domain.ValidationError
	switch {
	case errors.As(err, &validation):
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", validation.Message)
	case ctx.Err() != nil || errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "operation_timeout", "The database operation could not finish in time.")
	case errors.Is(err, history.ErrDatabaseUnavailable):
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "database_unavailable", "The database is temporarily unavailable.")
	default:
		logging.Failure(ctx, handler.logger, "crossing history retrieval failed", err)
		writeError(writer, handler.logger, started, http.StatusInternalServerError, "internal_error", "Crossing history retrieval failed.")
	}
}

package httpapi

import (
	"context"
	"net/http"
	"net/url"
	"time"

	"geofencing/backend/internal/application/alerts"
	"geofencing/backend/internal/domain"
)

type AlertLister interface {
	List(context.Context, alerts.ListFilter) ([]alerts.RuleSummary, error)
}

type listedAlertRuleResponse struct {
	AlertID       string `json:"alert_id"`
	GeofenceID    string `json:"geofence_id"`
	GeofenceName  string `json:"geofence_name"`
	VehicleID     string `json:"vehicle_id,omitempty"`
	VehicleNumber string `json:"vehicle_number,omitempty"`
	EventType     string `json:"event_type"`
	Status        string `json:"status"`
	CreatedAt     string `json:"created_at"`
}

type listAlertRulesResponse struct {
	Alerts []listedAlertRuleResponse `json:"alerts"`
	TimeNS string                    `json:"time_ns"`
}

func (handler *Handler) listAlertRules(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	if !handler.requireGet(writer, request, started) {
		return
	}
	filter, err := alertListFilter(request.URL.RawQuery)
	if err != nil {
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", err.Error())
		return
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	rules, err := handler.alertLister.List(ctx, filter)
	if err != nil {
		handler.writeAlertRuleError(writer, started, ctx, err, "Alert rule listing failed.")
		return
	}
	response := listAlertRulesResponse{Alerts: make([]listedAlertRuleResponse, len(rules))}
	for index, rule := range rules {
		response.Alerts[index] = listedAlertRuleResponse{
			AlertID: rule.ID, GeofenceID: rule.GeofenceID, GeofenceName: rule.GeofenceName,
			VehicleID: rule.VehicleID, VehicleNumber: rule.VehicleNumber, EventType: rule.EventType,
			Status: rule.Status, CreatedAt: rule.CreatedAt.UTC().Format(time.RFC3339Nano),
		}
	}
	response.TimeNS = elapsed(started)
	writeJSON(writer, handler.logger, http.StatusOK, response)
}

func alertListFilter(rawQuery string) (alerts.ListFilter, error) {
	filter := alerts.ListFilter{}
	query, err := url.ParseQuery(rawQuery)
	if err != nil {
		return filter, &domain.ValidationError{Message: "Query parameters must use valid URL encoding."}
	}
	for key, values := range query {
		if key != "geofence_id" && key != "vehicle_id" {
			return filter, &domain.ValidationError{Message: "Only geofence_id and vehicle_id query parameters are supported."}
		}
		if len(values) != 1 {
			return filter, &domain.ValidationError{Message: "Provide each query parameter at most once."}
		}
		if key == "geofence_id" {
			filter.GeofenceID = &values[0]
		} else {
			filter.VehicleID = &values[0]
		}
	}
	return filter, nil
}

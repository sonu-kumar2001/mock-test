package httpapi

import (
	"context"
	"log/slog"
	"net/http"
	"slices"
	"time"

	"geofencing/backend/internal/platform/logging"
)

// ReadinessChecker is owned by the HTTP consumer; the database adapter implements it.
type ReadinessChecker interface{ Check(context.Context) error }

type GeofenceUseCases struct {
	Creator GeofenceCreator
	Lister  GeofenceLister
}

type VehicleUseCases struct {
	Registrar        VehicleRegistrar
	Lister           VehicleLister
	LocationRecorder VehicleLocationRecorder
	LocationGetter   VehicleLocationGetter
}

type AlertUseCases struct {
	Configurer AlertConfigurer
	Lister     AlertLister
	Stream     http.Handler
}

type HistoryUseCases struct {
	Lister HistoryLister
}

type Handler struct {
	logger           *slog.Logger
	readiness        ReadinessChecker
	operationTimeout time.Duration
	geofenceCreator  GeofenceCreator
	geofenceLister   GeofenceLister
	vehicleRegistrar VehicleRegistrar
	vehicleLister    VehicleLister
	locationRecorder VehicleLocationRecorder
	locationGetter   VehicleLocationGetter
	alertConfigurer  AlertConfigurer
	alertLister      AlertLister
	alertStream      http.Handler
	historyLister    HistoryLister
}

func NewRouter(logger *slog.Logger, readiness ReadinessChecker, origins []string, operationTimeout time.Duration, geofences GeofenceUseCases, vehicles VehicleUseCases, alerts AlertUseCases, histories HistoryUseCases) http.Handler {
	handler := &Handler{
		logger: logger, readiness: readiness, operationTimeout: operationTimeout,
		geofenceCreator: geofences.Creator, geofenceLister: geofences.Lister,
		vehicleRegistrar: vehicles.Registrar, vehicleLister: vehicles.Lister,
		locationRecorder: vehicles.LocationRecorder,
		locationGetter:   vehicles.LocationGetter,
		alertConfigurer:  alerts.Configurer,
		alertLister:      alerts.Lister,
		alertStream:      alerts.Stream,
		historyLister:    histories.Lister,
	}
	router := http.NewServeMux()
	router.HandleFunc("/geofences", handler.geofences)
	router.HandleFunc("/vehicles", handler.vehicles)
	router.HandleFunc("/vehicles/location", handler.recordVehicleLocation)
	router.HandleFunc("/vehicles/location/{vehicle_id}", handler.getVehicleLocation)
	router.HandleFunc("/alerts/configure", handler.configureAlert)
	router.HandleFunc("/alerts", handler.listAlertRules)
	router.HandleFunc("/ws/alerts", handler.streamAlerts)
	router.HandleFunc("/violations/history", handler.listHistory)
	router.HandleFunc("/healthz", handler.liveness)
	router.HandleFunc("/readyz", handler.ready)
	router.HandleFunc("/", func(writer http.ResponseWriter, request *http.Request) {
		writeError(writer, logger, time.Now(), http.StatusNotFound, "not_found", "The requested endpoint does not exist.")
	})
	return requestLifecycle(logger, cors(logger, origins, router))
}

func (handler *Handler) vehicles(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	switch request.Method {
	case http.MethodGet:
		handler.listVehicles(writer, request)
	case http.MethodPost:
		handler.registerVehicle(writer, request)
	default:
		writer.Header().Set("Allow", "GET, POST")
		writeError(writer, handler.logger, started, http.StatusMethodNotAllowed, "method_not_allowed", "Use GET or POST for this endpoint.")
	}
}

func (handler *Handler) geofences(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	switch request.Method {
	case http.MethodGet:
		handler.listGeofences(writer, request)
	case http.MethodPost:
		handler.createGeofence(writer, request)
	default:
		writer.Header().Set("Allow", "GET, POST")
		writeError(writer, handler.logger, started, http.StatusMethodNotAllowed, "method_not_allowed", "Use GET or POST for this endpoint.")
	}
}

func (handler *Handler) liveness(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	if !handler.requireGet(writer, request, started) {
		return
	}
	writeJSON(writer, handler.logger, http.StatusOK, struct {
		Status string `json:"status"`
		TimeNS string `json:"time_ns"`
	}{"ok", elapsed(started)})
}

func (handler *Handler) ready(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	if !handler.requireGet(writer, request, started) {
		return
	}
	ctx, cancel := context.WithTimeout(request.Context(), handler.operationTimeout)
	defer cancel()
	if err := handler.readiness.Check(ctx); err != nil {
		logging.RequestLogger(ctx, handler.logger).Warn("database readiness check failed", "error_kind", logging.ErrorKind(err))
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "not_ready", "Database connectivity, PostGIS, or migrations are not ready.")
		return
	}
	writeJSON(writer, handler.logger, http.StatusOK, struct {
		Status string `json:"status"`
		TimeNS string `json:"time_ns"`
	}{"ready", elapsed(started)})
}

func (handler *Handler) requireGet(writer http.ResponseWriter, request *http.Request, started time.Time) bool {
	if request.Method == http.MethodGet {
		return true
	}
	writer.Header().Set("Allow", http.MethodGet)
	writeError(writer, handler.logger, started, http.StatusMethodNotAllowed, "method_not_allowed", "Use GET for this endpoint.")
	return false
}

func cors(logger *slog.Logger, origins []string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		started := time.Now()
		origin := request.Header.Get("Origin")
		writer.Header().Add("Vary", "Origin")
		if origin != "" && !slices.Contains(origins, origin) {
			writeError(writer, logger, started, http.StatusForbidden, "origin_not_allowed", "This browser origin is not allowed.")
			return
		}
		if origin != "" {
			writer.Header().Set("Access-Control-Allow-Origin", origin)
			writer.Header().Set("Access-Control-Expose-Headers", "X-Request-ID")
		}
		if request.Method == http.MethodOptions {
			writer.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
			writer.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			writeJSON(writer, logger, http.StatusOK, struct {
				TimeNS string `json:"time_ns"`
			}{elapsed(started)})
			return
		}
		next.ServeHTTP(writer, request)
	})
}

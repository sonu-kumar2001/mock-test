package bootstrap

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"geofencing/backend/internal/adapters/httpapi"
	"geofencing/backend/internal/adapters/outbox"
	"geofencing/backend/internal/adapters/postgres"
	alertsocket "geofencing/backend/internal/adapters/websocket"
	"geofencing/backend/internal/application/alerts"
	"geofencing/backend/internal/application/geofences"
	"geofencing/backend/internal/application/history"
	"geofencing/backend/internal/application/tracking"
	"geofencing/backend/internal/application/vehicles"
	"geofencing/backend/internal/platform/config"
	"geofencing/backend/internal/platform/identifiers"
)

func RunAPI(ctx context.Context, configuration config.Config, logger *slog.Logger) error {
	pool, err := postgres.OpenObservedPool(ctx, configuration.DatabaseURL, configuration.DBMaxConns, logger)
	if err != nil {
		return err
	}
	defer pool.Close()
	hub, err := alertsocket.NewHub(configuration.AllowedOrigins, alertsocket.DefaultSettings(), logger)
	if err != nil {
		return fmt.Errorf("initialize alert hub: %w", err)
	}
	hubContext, stopHub := context.WithCancel(context.Background())
	defer stopHub()
	go hub.Run(hubContext)
	<-hub.Ready()
	deliveryStore := postgres.NewOutboxStore(pool)
	dispatcher := alerts.NewDispatcher(deliveryStore, hub, identifiers.NewLeaseToken, time.Now, alerts.DispatchSettings{
		BatchSize: configuration.OutboxBatchSize, LeaseDuration: configuration.OutboxLeaseDuration, DatabaseTimeout: configuration.DBOperationTimeout,
	})
	worker := outbox.NewWorker(dispatcher, deliveryStore, configuration.OutboxPollInterval, configuration.DBOperationTimeout, logger)
	workerContext, stopWorker := context.WithCancel(context.Background())
	defer stopWorker()
	workerDone := make(chan struct{})
	go func() { defer close(workerDone); worker.Run(workerContext) }()
	readiness := &runtimeReadiness{database: postgres.NewReadinessChecker(pool)}
	geofenceRepository := postgres.NewGeofenceRepository(pool)
	geofenceCreator := geofences.NewCreator(geofenceRepository, geofenceRepository, identifiers.NewGeofenceID)
	geofenceLister := geofences.NewLister(postgres.NewGeofenceReader(pool))
	vehicleRegistrar := vehicles.NewRegistrar(postgres.NewVehicleRepository(pool), identifiers.NewVehicleID)
	vehicleLister := vehicles.NewLister(postgres.NewVehicleReader(pool))
	locationRecorder := tracking.NewRecorder(postgres.NewTrackingUnitOfWork(pool), tracking.IDGenerators{
		Crossing: identifiers.NewCrossingID, Notification: identifiers.NewNotificationID,
	}, time.Now)
	locationGetter := tracking.NewGetter(postgres.NewCurrentLocationReader(pool))
	alertConfigurer := alerts.NewConfigurer(postgres.NewAlertRuleRepository(pool), identifiers.NewAlertRuleID)
	alertLister := alerts.NewLister(postgres.NewAlertRuleReader(pool))
	historyLister := history.NewLister(postgres.NewHistoryReader(pool))
	server := &http.Server{
		Addr: configuration.HTTPAddr,
		Handler: httpapi.NewRouter(logger, readiness, configuration.AllowedOrigins, configuration.DBOperationTimeout,
			httpapi.GeofenceUseCases{Creator: geofenceCreator, Lister: geofenceLister},
			httpapi.VehicleUseCases{Registrar: vehicleRegistrar, Lister: vehicleLister, LocationRecorder: locationRecorder, LocationGetter: locationGetter},
			httpapi.AlertUseCases{Configurer: alertConfigurer, Lister: alertLister, Stream: hub}, httpapi.HistoryUseCases{Lister: historyLister}),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
	serverError := make(chan error, 1)
	serverDone := make(chan struct{})
	go func() { defer close(serverDone); serverError <- server.ListenAndServe() }()
	logger.Info("API starting", "address", configuration.HTTPAddr)
	var serveError error
	select {
	case err := <-serverError:
		if !errors.Is(err, http.ErrServerClosed) {
			serveError = fmt.Errorf("serve HTTP: %w", err)
		}
	case <-ctx.Done():
	}
	readiness.draining.Store(true)
	stopWorker()
	shutdownContext, cancel := context.WithTimeout(context.Background(), configuration.ShutdownTimeout)
	defer cancel()
	httpError := server.Shutdown(shutdownContext)
	if httpError != nil {
		httpError = errors.Join(httpError, server.Close())
	}
	httpError = errors.Join(httpError, awaitRuntime(shutdownContext, serverDone))
	hubError := hub.Shutdown(shutdownContext)
	workerError := awaitRuntime(shutdownContext, workerDone)
	// A final bounded wait joins cancellation/forced socket cleanup before pool.Close.
	if hubError != nil || workerError != nil {
		cleanup, stop := context.WithTimeout(context.Background(), 5*time.Second)
		defer stop()
		hubError = errors.Join(hubError, awaitRuntime(cleanup, hub.Done()))
		workerError = errors.Join(workerError, awaitRuntime(cleanup, workerDone))
	}
	return errors.Join(serveError, httpError, hubError, workerError)
}

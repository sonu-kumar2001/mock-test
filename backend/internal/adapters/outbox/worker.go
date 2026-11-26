package outbox

import (
	"context"
	"log/slog"
	"time"

	"geofencing/backend/internal/application/alerts"
	"geofencing/backend/internal/platform/logging"
)

type DispatchService interface {
	Dispatch(context.Context) (alerts.DispatchResult, error)
}

type BacklogReader interface {
	ReadBacklog(context.Context) (alerts.PendingBacklog, error)
}

type Worker struct {
	service         DispatchService
	interval        time.Duration
	logger          *slog.Logger
	backlog         BacklogReader
	databaseTimeout time.Duration
}

func NewWorker(service DispatchService, backlog BacklogReader, interval, databaseTimeout time.Duration, logger *slog.Logger) *Worker {
	return &Worker{service: service, backlog: backlog, interval: interval, databaseTimeout: databaseTimeout, logger: logger}
}

func (worker *Worker) Run(ctx context.Context) {
	claimFailures := 0
	var observedAt time.Time
	for {
		if ctx.Err() != nil {
			return
		}
		started := time.Now()
		result, err := worker.service.Dispatch(ctx)
		if ctx.Err() != nil {
			return
		}
		if err != nil {
			worker.logger.Warn("alert dispatch failed", "code", "dispatch_failed", "error_kind", logging.ErrorKind(err), "claimed", result.Claimed, "dispatched", result.Dispatched)
		}
		if worker.backlog != nil && time.Since(observedAt) >= 10*time.Second {
			worker.observeBacklog(ctx)
			observedAt = time.Now()
		}
		if result.Claimed > 0 {
			worker.logger.Info("alert dispatch batch", "claimed", result.Claimed, "dispatched", result.Dispatched,
				"oldest_claimed_age_ms", time.Since(result.OldestCreatedAt).Milliseconds(), "duration_ms", time.Since(started).Milliseconds())
		}
		delay := worker.interval
		if err != nil && result.Claimed == 0 {
			claimFailures++
			delay = alerts.RetryDelay(claimFailures)
		} else {
			claimFailures = 0
		}
		timer := time.NewTimer(delay)
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-timer.C:
		}
	}
}

func (worker *Worker) observeBacklog(ctx context.Context) {
	readContext, cancel := context.WithTimeout(ctx, worker.databaseTimeout)
	defer cancel()
	backlog, err := worker.backlog.ReadBacklog(readContext)
	if err != nil {
		if ctx.Err() == nil {
			worker.logger.Warn("alert backlog observation failed", "error_kind", logging.ErrorKind(err))
		}
		return
	}
	var age time.Duration
	if backlog.OldestCreatedAt != nil {
		age = max(0, time.Since(*backlog.OldestCreatedAt))
	}
	worker.logger.Info("pending alert backlog", "pending_count", backlog.Count, "oldest_pending_age_ms", age.Milliseconds())
}

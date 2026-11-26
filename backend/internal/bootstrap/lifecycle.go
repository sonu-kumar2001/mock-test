package bootstrap

import (
	"context"
	"errors"
	"sync/atomic"

	"geofencing/backend/internal/adapters/httpapi"
)

type runtimeReadiness struct {
	database httpapi.ReadinessChecker
	draining atomic.Bool
}

func (readiness *runtimeReadiness) Check(ctx context.Context) error {
	if readiness.draining.Load() {
		return errors.New("API is shutting down")
	}
	return readiness.database.Check(ctx)
}

func awaitRuntime(ctx context.Context, done <-chan struct{}) error {
	select {
	case <-done:
		return nil
	default:
	}
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

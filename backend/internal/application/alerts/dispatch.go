package alerts

import (
	"context"
	"errors"
	"fmt"
	"time"

	"geofencing/backend/internal/domain"
)

var ErrLeaseLost = errors.New("outbox lease is no longer owned")

type Notification struct {
	EventID  string
	Crossing domain.Crossing
}

type PendingDelivery struct {
	ID           int64
	LeaseToken   string
	AttemptCount int
	CreatedAt    time.Time
	Notification Notification
}

type Claim struct {
	Now         time.Time
	Limit       int
	LeaseToken  string
	LeasedUntil time.Time
}

type DeliveryStore interface {
	// Claim commits leases before returning immutable notification snapshots.
	Claim(context.Context, Claim) ([]PendingDelivery, error)
	Acknowledge(context.Context, int64, string, time.Time) error
	Reschedule(context.Context, int64, string, time.Time, string) error
}

type Publisher interface {
	// Acceptance means local fan-out, including when no clients are connected.
	Publish(context.Context, Notification) error
}

type DispatchSettings struct {
	BatchSize       int
	LeaseDuration   time.Duration
	DatabaseTimeout time.Duration
}

type DispatchResult struct {
	Claimed         int
	Dispatched      int
	OldestCreatedAt time.Time
}

type PendingBacklog struct {
	Count           int64
	OldestCreatedAt *time.Time
}

type Dispatcher struct {
	store     DeliveryStore
	publisher Publisher
	newLease  func() (string, error)
	now       func() time.Time
	settings  DispatchSettings
}

func NewDispatcher(store DeliveryStore, publisher Publisher, newLease func() (string, error), now func() time.Time, settings DispatchSettings) *Dispatcher {
	return &Dispatcher{store: store, publisher: publisher, newLease: newLease, now: now, settings: settings}
}

func (dispatcher *Dispatcher) Dispatch(ctx context.Context) (DispatchResult, error) {
	token, err := dispatcher.newLease()
	if err != nil {
		return DispatchResult{}, fmt.Errorf("generate outbox lease: %w", err)
	}
	now := dispatcher.now().UTC()
	claim := Claim{Now: now, Limit: dispatcher.settings.BatchSize, LeaseToken: token, LeasedUntil: now.Add(dispatcher.settings.LeaseDuration)}
	claimContext, cancel := context.WithTimeout(ctx, dispatcher.settings.DatabaseTimeout)
	deliveries, err := dispatcher.store.Claim(claimContext, claim)
	cancel()
	if err != nil {
		return DispatchResult{}, fmt.Errorf("claim pending alerts: %w", err)
	}
	result := DispatchResult{Claimed: len(deliveries)}
	var failures []error
	for _, delivery := range deliveries {
		if err := ctx.Err(); err != nil {
			return result, errors.Join(append(failures, err)...)
		}
		if result.OldestCreatedAt.IsZero() || delivery.CreatedAt.Before(result.OldestCreatedAt) {
			result.OldestCreatedAt = delivery.CreatedAt
		}
		if !dispatcher.now().Before(claim.LeasedUntil) {
			failures = append(failures, errors.New("outbox batch lease expired"))
			break
		}
		deliveryContext, stopDelivery := context.WithDeadline(ctx, claim.LeasedUntil)
		err := dispatcher.deliver(deliveryContext, delivery)
		stopDelivery()
		if err != nil {
			failures = append(failures, err)
			continue
		}
		result.Dispatched++
	}
	return result, errors.Join(failures...)
}

func (dispatcher *Dispatcher) deliver(ctx context.Context, delivery PendingDelivery) error {
	publishContext, cancel := context.WithTimeout(ctx, time.Second)
	err := dispatcher.publisher.Publish(publishContext, delivery.Notification)
	cancel()
	if err != nil {
		return dispatcher.retry(ctx, delivery, "publish_failed", err)
	}
	ackContext, cancel := context.WithTimeout(ctx, dispatcher.settings.DatabaseTimeout)
	err = dispatcher.store.Acknowledge(ackContext, delivery.ID, delivery.LeaseToken, dispatcher.now().UTC())
	cancel()
	if err != nil {
		return dispatcher.retry(ctx, delivery, "ack_failed", err)
	}
	return nil
}

func (dispatcher *Dispatcher) retry(ctx context.Context, delivery PendingDelivery, code string, cause error) error {
	if errors.Is(cause, ErrLeaseLost) || ctx.Err() != nil {
		return fmt.Errorf("%s: %w", code, cause)
	}
	nextAttempt := dispatcher.now().UTC().Add(RetryDelay(delivery.AttemptCount))
	retryContext, cancel := context.WithTimeout(ctx, dispatcher.settings.DatabaseTimeout)
	defer cancel()
	err := dispatcher.store.Reschedule(retryContext, delivery.ID, delivery.LeaseToken, nextAttempt, code)
	return fmt.Errorf("%s: %w", code, errors.Join(cause, err))
}

// RetryDelay is shared by delivery retries and scheduler infrastructure backoff.
func RetryDelay(attempt int) time.Duration {
	delay := time.Second
	for step := 1; step < attempt && delay < 30*time.Second; step++ {
		delay *= 2
	}
	if delay > 30*time.Second {
		return 30 * time.Second
	}
	return delay
}

package alerts

import (
	"context"
	"errors"
	"testing"
	"time"
)

type dispatchStoreStub struct {
	deliveries                       []PendingDelivery
	claimError, ackError, retryError error
	claim                            Claim
	claimed                          bool
	acknowledged                     []PendingDelivery
	retried                          []PendingDelivery
	next                             time.Time
	code                             string
}

func (store *dispatchStoreStub) Claim(_ context.Context, claim Claim) ([]PendingDelivery, error) {
	store.claimed = true
	store.claim = claim
	return store.deliveries, store.claimError
}
func (store *dispatchStoreStub) Acknowledge(_ context.Context, id int64, token string, _ time.Time) error {
	store.acknowledged = append(store.acknowledged, PendingDelivery{ID: id, LeaseToken: token})
	return store.ackError
}
func (store *dispatchStoreStub) Reschedule(_ context.Context, id int64, token string, next time.Time, code string) error {
	store.retried = append(store.retried, PendingDelivery{ID: id, LeaseToken: token})
	store.next, store.code = next, code
	return store.retryError
}

type publisherFunc func(context.Context, Notification) error

func (publish publisherFunc) Publish(ctx context.Context, notification Notification) error {
	return publish(ctx, notification)
}

func TestDispatcherClaimsBeforePublishingAndAcknowledgesOwnedLease(t *testing.T) {
	now := time.Now().UTC()
	store := &dispatchStoreStub{deliveries: []PendingDelivery{{ID: 42, LeaseToken: "lease_test", AttemptCount: 1, CreatedAt: now.Add(-time.Minute), Notification: Notification{EventID: "evt_test"}}}}
	publisher := publisherFunc(func(ctx context.Context, notification Notification) error {
		deadline, ok := ctx.Deadline()
		if !store.claimed || len(store.acknowledged) != 0 || notification.EventID != "evt_test" || !ok || time.Until(deadline) > time.Second {
			t.Fatal("publication preceded claim, lost identity, or lacks a bounded deadline")
		}
		return nil
	})
	dispatcher := NewDispatcher(store, publisher, func() (string, error) { return "lease_test", nil }, func() time.Time { return now }, DispatchSettings{BatchSize: 100, LeaseDuration: 10 * time.Second, DatabaseTimeout: time.Second})
	result, err := dispatcher.Dispatch(context.Background())
	if err != nil || result.Claimed != 1 || result.Dispatched != 1 || store.claim.Limit != 100 || !store.claim.LeasedUntil.Equal(now.Add(10*time.Second)) || len(store.acknowledged) != 1 || store.acknowledged[0].LeaseToken != "lease_test" || len(store.retried) != 0 {
		t.Fatal("incorrect dispatch/acknowledgement", err)
	}
}

func TestDispatcherFailuresRemainRecoverable(t *testing.T) {
	errFailure := errors.New("infrastructure failed")
	for _, scenario := range []struct {
		name                       string
		claim, publish, ack, retry error
		code                       string
	}{
		{"claim", errFailure, nil, nil, nil, ""}, {"publish", nil, errFailure, nil, nil, "publish_failed"}, {"ack", nil, nil, errFailure, nil, "ack_failed"}, {"reschedule", nil, errFailure, nil, errFailure, "publish_failed"}, {"stale lease", nil, nil, ErrLeaseLost, nil, ""},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			now := time.Now().UTC()
			store := &dispatchStoreStub{deliveries: []PendingDelivery{{ID: 42, LeaseToken: "lease_old", AttemptCount: 3, Notification: Notification{EventID: "evt_stable"}}}, claimError: scenario.claim, ackError: scenario.ack, retryError: scenario.retry}
			published := false
			dispatcher := NewDispatcher(store, publisherFunc(func(context.Context, Notification) error { published = true; return scenario.publish }), func() (string, error) { return "lease_old", nil }, func() time.Time { return now }, DispatchSettings{BatchSize: 1, LeaseDuration: 10 * time.Second, DatabaseTimeout: time.Second})
			result, err := dispatcher.Dispatch(context.Background())
			if err == nil || result.Dispatched != 0 {
				t.Fatal("failed delivery was acknowledged", err)
			}
			if scenario.claim != nil && published {
				t.Fatal("failed claim published partial results")
			}
			if scenario.publish != nil && len(store.acknowledged) > 0 {
				t.Fatal("failed publication was acknowledged")
			}
			if scenario.code != "" && (len(store.retried) != 1 || store.code != scenario.code || !store.next.Equal(now.Add(4*time.Second))) {
				t.Fatal("retry delay, lease identity, or safe failure code changed")
			}
			if scenario.code == "" && len(store.retried) != 0 {
				t.Fatal("claim failure or lost lease attempted rescheduling")
			}
		})
	}
}

func TestDispatcherCancellationAndIDFailure(t *testing.T) {
	errID := errors.New("entropy unavailable")
	store := &dispatchStoreStub{}
	dispatcher := NewDispatcher(store, publisherFunc(func(context.Context, Notification) error { t.Fatal("unexpected publication"); return nil }), func() (string, error) { return "", errID }, time.Now, DispatchSettings{})
	if _, err := dispatcher.Dispatch(context.Background()); !errors.Is(err, errID) || store.claimed {
		t.Fatal("lease ID failure reached storage", err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	store = &dispatchStoreStub{deliveries: []PendingDelivery{{ID: 1}}}
	dispatcher = NewDispatcher(store, publisherFunc(func(context.Context, Notification) error { t.Fatal("cancelled worker published"); return nil }), func() (string, error) { return "lease", nil }, time.Now, DispatchSettings{LeaseDuration: 10 * time.Second, DatabaseTimeout: time.Second})
	if _, err := dispatcher.Dispatch(ctx); !errors.Is(err, context.Canceled) {
		t.Fatal("worker cancellation lost", err)
	}
	for attempt, wanted := range []time.Duration{time.Second, 2 * time.Second, 4 * time.Second, 8 * time.Second, 16 * time.Second, 30 * time.Second, 30 * time.Second} {
		if RetryDelay(attempt+1) != wanted {
			t.Fatal("incorrect bounded backoff")
		}
	}
}

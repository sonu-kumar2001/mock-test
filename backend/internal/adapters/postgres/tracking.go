package postgres

import (
	"context"
	"errors"
	"fmt"

	"geofencing/backend/internal/application/tracking"
	"github.com/jackc/pgx/v5"
)

type TrackingDatabase interface {
	BeginTx(context.Context, pgx.TxOptions) (pgx.Tx, error)
}

type TrackingUnitOfWork struct{ database TrackingDatabase }

func NewTrackingUnitOfWork(database TrackingDatabase) *TrackingUnitOfWork {
	return &TrackingUnitOfWork{database: database}
}

func (unit *TrackingUnitOfWork) WithinTransaction(ctx context.Context, work func(tracking.Transaction) error) (resultErr error) {
	tx, err := unit.database.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.ReadCommitted})
	if err != nil {
		return trackingDatabaseError("begin tracking transaction", err)
	}
	defer func() {
		resultErr = errors.Join(resultErr, rollbackTrackingTransaction(tx))
	}()
	if err := work(&trackingTransaction{tx: tx}); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		// The client must retry an identical sample if commit outcome is uncertain.
		return fmt.Errorf("commit tracking transaction: %w", errors.Join(tracking.ErrDatabaseUnavailable, err))
	}
	return nil
}

func rollbackTrackingTransaction(tx pgx.Tx) error {
	if err := rollbackTransaction(tx); err != nil {
		return trackingDatabaseError("rollback tracking transaction", err)
	}
	return nil
}

type trackingTransaction struct{ tx pgx.Tx }

func trackingDatabaseError(operation string, err error) error {
	if isDatabaseUnavailable(err) {
		err = errors.Join(tracking.ErrDatabaseUnavailable, err)
	}
	return fmt.Errorf("%s: %w", operation, err)
}

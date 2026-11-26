package postgres

import (
	"context"
	"errors"
	"fmt"

	"geofencing/backend/internal/application/history"
	"github.com/jackc/pgx/v5"
)

type HistoryDatabase interface {
	BeginTx(context.Context, pgx.TxOptions) (pgx.Tx, error)
}

type HistoryReader struct{ database HistoryDatabase }

func NewHistoryReader(database HistoryDatabase) *HistoryReader {
	return &HistoryReader{database: database}
}

func (reader *HistoryReader) ReadHistory(ctx context.Context, filter history.Filter) (result history.Page, resultErr error) {
	tx, err := reader.database.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		return history.Page{}, historyDatabaseError("begin history read", err)
	}
	defer func() {
		if err := rollbackTransaction(tx); err != nil {
			resultErr = errors.Join(resultErr, historyDatabaseError("rollback history read", err))
		}
		if resultErr != nil {
			result = history.Page{}
		}
	}()
	result, err = readHistoryPage(ctx, tx, filter)
	if err != nil {
		return history.Page{}, err
	}
	if err := tx.Commit(ctx); err != nil {
		return history.Page{}, historyDatabaseError("finish history read", err)
	}
	return result, nil
}

// Both statements use exactly the same predicates and transaction snapshot.
const historyPredicate = `($1::text IS NULL OR vehicle_id=$1)
	AND ($2::text IS NULL OR geofence_id=$2)
	AND ($3::timestamptz IS NULL OR occurred_at >= $3)
	AND ($4::timestamptz IS NULL OR occurred_at <= $4)`

func readHistoryPage(ctx context.Context, tx pgx.Tx, filter history.Filter) (history.Page, error) {
	page := history.Page{Violations: make([]history.Violation, 0)}
	arguments := []any{filter.VehicleID, filter.GeofenceID, filter.StartDate, filter.EndDate}
	const countQuery = `SELECT count(*) FROM geofencing.crossing_events WHERE ` + historyPredicate
	if err := tx.QueryRow(ctx, countQuery, arguments...).Scan(&page.TotalCount); err != nil {
		return history.Page{}, historyDatabaseError("count history crossings", err)
	}
	const pageQuery = `SELECT id,vehicle_id,vehicle_number,geofence_id,geofence_name,event_type,latitude,longitude,occurred_at
		FROM geofencing.crossing_events WHERE ` + historyPredicate + `
		ORDER BY occurred_at DESC,id DESC LIMIT $5 OFFSET $6`
	arguments = append(arguments, filter.Limit, filter.Offset)
	rows, err := tx.Query(ctx, pageQuery, arguments...)
	if err != nil {
		return history.Page{}, historyDatabaseError("query history crossings", err)
	}
	defer rows.Close()
	for rows.Next() {
		var violation history.Violation
		if err := rows.Scan(&violation.ID, &violation.VehicleID, &violation.VehicleNumber, &violation.GeofenceID,
			&violation.GeofenceName, &violation.EventType, &violation.Position.Latitude, &violation.Position.Longitude, &violation.OccurredAt); err != nil {
			return history.Page{}, historyDatabaseError("read history crossing", err)
		}
		page.Violations = append(page.Violations, violation)
	}
	if err := rows.Err(); err != nil {
		return history.Page{}, historyDatabaseError("iterate history crossings", err)
	}
	return page, nil
}

func historyDatabaseError(operation string, err error) error {
	if isDatabaseUnavailable(err) {
		err = errors.Join(history.ErrDatabaseUnavailable, err)
	}
	return fmt.Errorf("%s: %w", operation, err)
}

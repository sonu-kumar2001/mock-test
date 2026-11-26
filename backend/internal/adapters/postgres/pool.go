package postgres

import (
	"context"
	"fmt"
	"log/slog"

	"geofencing/backend/migrations"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func OpenPool(ctx context.Context, databaseURL string, maxConnections int32) (*pgxpool.Pool, error) {
	return openPool(ctx, databaseURL, maxConnections, nil)
}

func OpenObservedPool(ctx context.Context, databaseURL string, maxConnections int32, logger *slog.Logger) (*pgxpool.Pool, error) {
	return openPool(ctx, databaseURL, maxConnections, queryTracer{logger: logger})
}

func openPool(ctx context.Context, databaseURL string, maxConnections int32, tracer pgx.QueryTracer) (*pgxpool.Pool, error) {
	configuration, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("parse database configuration: %w", err)
	}
	configuration.MaxConns = maxConnections
	configuration.ConnConfig.Tracer = tracer
	pool, err := pgxpool.NewWithConfig(ctx, configuration)
	if err != nil {
		return nil, fmt.Errorf("create database pool: %w", err)
	}
	return pool, nil
}

type ReadinessChecker struct{ pool *pgxpool.Pool }

func NewReadinessChecker(pool *pgxpool.Pool) *ReadinessChecker { return &ReadinessChecker{pool: pool} }

func (checker *ReadinessChecker) Check(ctx context.Context) error {
	var version uint
	var dirty, postgisInstalled bool
	err := checker.pool.QueryRow(ctx, `
		SELECT version, dirty, EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis')
		FROM public.schema_migrations LIMIT 1
	`).Scan(&version, &dirty, &postgisInstalled)
	if err != nil {
		return fmt.Errorf("read database readiness: %w", err)
	}
	if dirty || version != migrations.CurrentVersion || !postgisInstalled {
		return fmt.Errorf("database migrations or PostGIS extension are not ready")
	}
	return nil
}

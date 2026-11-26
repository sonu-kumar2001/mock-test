package postgres

import (
	"errors"
	"fmt"

	"geofencing/backend/migrations"
	"github.com/golang-migrate/migrate/v4"
	pgxmigrate "github.com/golang-migrate/migrate/v4/database/pgx/v5"
	"github.com/golang-migrate/migrate/v4/source/iofs"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
)

func RunMigrations(databaseURL, operation string) (result string, resultErr error) {
	if operation != "up" && operation != "version" {
		return "", fmt.Errorf("supported migration operations are up and version")
	}
	connectionConfig, err := pgx.ParseConfig(databaseURL)
	if err != nil {
		return "", fmt.Errorf("parse migration database configuration: %w", err)
	}
	connectionConfig.ConnectTimeout = 5e9
	connectionConfig.RuntimeParams["lock_timeout"] = "5000"
	connectionConfig.RuntimeParams["statement_timeout"] = "30000"
	database := stdlib.OpenDB(*connectionConfig)
	// Migration 2 protects public.schema_migrations. Pin its location so a
	// user-named schema appearing on search_path cannot restart version tracking.
	driver, err := pgxmigrate.WithInstance(database, &pgxmigrate.Config{SchemaName: "public"})
	if err != nil {
		return "", errors.Join(fmt.Errorf("open migration driver: %w", err), database.Close())
	}
	source, err := iofs.New(migrations.Files, ".")
	if err != nil {
		return "", errors.Join(fmt.Errorf("open embedded migrations: %w", err), driver.Close())
	}
	migrator, err := migrate.NewWithInstance("iofs", source, "pgx5", driver)
	if err != nil {
		return "", errors.Join(err, source.Close(), driver.Close())
	}
	defer func() {
		sourceErr, databaseErr := migrator.Close()
		resultErr = errors.Join(resultErr, sourceErr, databaseErr)
	}()
	if operation == "up" {
		if err := migrator.Up(); err != nil && !errors.Is(err, migrate.ErrNoChange) {
			return "", fmt.Errorf("apply migrations: %w", err)
		}
	}
	version, dirty, err := migrator.Version()
	if errors.Is(err, migrate.ErrNilVersion) {
		return "Database has no applied migrations.", nil
	}
	if err != nil {
		return "", fmt.Errorf("read migration version: %w", err)
	}
	if dirty {
		return "", fmt.Errorf("database migration %d is dirty; inspect the failed migration before continuing", version)
	}
	return fmt.Sprintf("Database migration version: %d", version), nil
}

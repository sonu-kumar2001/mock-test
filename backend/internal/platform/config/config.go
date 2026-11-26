// Package config validates process configuration without reading files or mutating the environment.
package config

import (
	"fmt"
	"log/slog"
	"net"
	"net/url"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	HTTPAddr            string
	DatabaseURL         string
	AllowedOrigins      []string
	DBMaxConns          int32
	DBOperationTimeout  time.Duration
	ShutdownTimeout     time.Duration
	OutboxPollInterval  time.Duration
	OutboxBatchSize     int
	OutboxLeaseDuration time.Duration
	LogLevel            slog.Level
}

func Load(lookup func(string) string) (Config, error) {
	configuration := Config{
		HTTPAddr:    strings.TrimSpace(lookup("HTTP_ADDR")),
		DatabaseURL: strings.TrimSpace(lookup("DATABASE_URL")),
	}
	_, port, err := net.SplitHostPort(configuration.HTTPAddr)
	if err != nil {
		return Config{}, fmt.Errorf("HTTP_ADDR must be a host:port address: %w", err)
	}
	portNumber, err := strconv.Atoi(port)
	if err != nil || portNumber < 1 || portNumber > 65535 {
		return Config{}, fmt.Errorf("HTTP_ADDR must contain a port from 1 to 65535")
	}
	databaseURL, err := url.Parse(configuration.DatabaseURL)
	if err != nil || databaseURL.Host == "" || (databaseURL.Scheme != "postgres" && databaseURL.Scheme != "postgresql") {
		return Config{}, fmt.Errorf("DATABASE_URL must be a valid postgres:// or postgresql:// URL")
	}
	for _, rawOrigin := range strings.Split(lookup("ALLOWED_ORIGINS"), ",") {
		origin, parseErr := url.Parse(strings.TrimSpace(rawOrigin))
		if parseErr != nil || origin.Host == "" || (origin.Scheme != "http" && origin.Scheme != "https") || origin.User != nil || origin.RawQuery != "" || origin.Fragment != "" || (origin.Path != "" && origin.Path != "/") {
			return Config{}, fmt.Errorf("ALLOWED_ORIGINS must contain explicit http(s) origins without paths or credentials")
		}
		configuration.AllowedOrigins = append(configuration.AllowedOrigins, origin.Scheme+"://"+origin.Host)
	}
	maxConnections, err := strconv.ParseInt(strings.TrimSpace(lookup("DB_MAX_CONNS")), 10, 32)
	if err != nil || maxConnections < 1 {
		return Config{}, fmt.Errorf("DB_MAX_CONNS is required and must be a positive 32-bit integer")
	}
	configuration.DBMaxConns = int32(maxConnections)
	for _, setting := range []struct {
		name   string
		target *time.Duration
	}{
		{"DB_OPERATION_TIMEOUT", &configuration.DBOperationTimeout},
		{"SHUTDOWN_TIMEOUT", &configuration.ShutdownTimeout},
		{"OUTBOX_POLL_INTERVAL", &configuration.OutboxPollInterval},
		{"OUTBOX_LEASE_DURATION", &configuration.OutboxLeaseDuration},
	} {
		duration, parseErr := time.ParseDuration(strings.TrimSpace(lookup(setting.name)))
		if parseErr != nil || duration <= 0 {
			return Config{}, fmt.Errorf("%s is required and must be a positive duration", setting.name)
		}
		*setting.target = duration
	}
	batchSize, err := strconv.Atoi(strings.TrimSpace(lookup("OUTBOX_BATCH_SIZE")))
	if err != nil || batchSize < 1 || batchSize > 100 {
		return Config{}, fmt.Errorf("OUTBOX_BATCH_SIZE is required and must be an integer from 1 to 100")
	}
	configuration.OutboxBatchSize = batchSize
	if configuration.OutboxLeaseDuration <= time.Second+configuration.DBOperationTimeout {
		return Config{}, fmt.Errorf("OUTBOX_LEASE_DURATION must exceed one second plus DB_OPERATION_TIMEOUT")
	}
	if err := configuration.LogLevel.UnmarshalText([]byte(strings.TrimSpace(lookup("LOG_LEVEL")))); err != nil {
		return Config{}, fmt.Errorf("LOG_LEVEL is required and must be valid: %w", err)
	}
	return configuration, nil
}

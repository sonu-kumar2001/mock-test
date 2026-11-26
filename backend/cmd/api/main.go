package main

import (
	"context"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"syscall"
	"time"

	"geofencing/backend/internal/bootstrap"
	"geofencing/backend/internal/platform/config"
	"geofencing/backend/internal/platform/logging"
)

func main() {
	configuration, err := config.Load(os.Getenv)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if len(os.Args) == 2 && os.Args[1] == "healthcheck" {
		host, port, err := net.SplitHostPort(configuration.HTTPAddr)
		if err != nil {
			os.Exit(1)
		}
		// Wildcard bind addresses must be probed through a local interface.
		switch host {
		case "", "0.0.0.0":
			host = "127.0.0.1"
		case "::":
			host = "::1"
		}
		healthURL := url.URL{Scheme: "http", Host: net.JoinHostPort(host, port), Path: "/readyz"}
		client := &http.Client{Timeout: 2 * time.Second}
		response, err := client.Get(healthURL.String())
		if err != nil {
			os.Exit(1)
		}
		closeErr := response.Body.Close()
		if response.StatusCode != http.StatusOK || closeErr != nil {
			os.Exit(1)
		}
		return
	}
	logger := logging.New(os.Stdout, configuration.LogLevel)
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	if err := bootstrap.RunAPI(ctx, configuration, logger); err != nil {
		logger.Error("API stopped", "error", err)
		os.Exit(1)
	}
}

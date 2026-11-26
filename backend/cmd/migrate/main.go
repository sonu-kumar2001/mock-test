package main

import (
	"fmt"
	"os"

	"geofencing/backend/internal/adapters/postgres"
	"geofencing/backend/internal/platform/config"
)

func main() {
	operation := "up"
	if len(os.Args) == 2 {
		operation = os.Args[1]
	}
	if len(os.Args) > 2 {
		fmt.Fprintln(os.Stderr, "Usage: migrate [up|version]")
		os.Exit(1)
	}
	configuration, err := config.Load(os.Getenv)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	result, err := postgres.RunMigrations(configuration.DatabaseURL, operation)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Println(result)
}

// Package migrations embeds versioned SQL so the migration binary is independent of its working directory.
package migrations

import "embed"

//go:embed *.sql
var Files embed.FS

const CurrentVersion uint = 3

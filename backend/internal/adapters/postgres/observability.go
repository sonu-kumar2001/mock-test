package postgres

import (
	"context"
	"errors"
	"log/slog"
	"strings"
	"time"

	"geofencing/backend/internal/platform/logging"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type queryTraceKey struct{}
type queryTrace struct {
	started   time.Time
	operation string
}
type queryTracer struct{ logger *slog.Logger }

func (tracer queryTracer) TraceQueryStart(ctx context.Context, _ *pgx.Conn, data pgx.TraceQueryStartData) context.Context {
	operation := "statement"
	words := strings.Fields(data.SQL)
	if len(words) > 0 {
		switch keyword := strings.ToUpper(words[0]); keyword {
		case "SELECT", "INSERT", "UPDATE", "DELETE", "BEGIN", "COMMIT", "ROLLBACK", "WITH":
			operation = keyword
		}
	}
	return context.WithValue(ctx, queryTraceKey{}, queryTrace{started: time.Now(), operation: operation})
}

func (tracer queryTracer) TraceQueryEnd(ctx context.Context, _ *pgx.Conn, data pgx.TraceQueryEndData) {
	trace, ok := ctx.Value(queryTraceKey{}).(queryTrace)
	if !ok {
		return
	}
	level := slog.LevelDebug
	if data.Err != nil {
		level = slog.LevelWarn
	}
	attributes := []slog.Attr{
		slog.String("operation", trace.operation),
		slog.Int64("duration_ns", time.Since(trace.started).Nanoseconds()),
		slog.String("error_kind", logging.ErrorKind(data.Err)),
	}
	var databaseError *pgconn.PgError
	if errors.As(data.Err, &databaseError) {
		attributes = append(attributes, slog.String("sqlstate", databaseError.Code))
	}
	// Never log SQL, arguments, database URLs, or PgError message/detail fields.
	logging.RequestLogger(ctx, tracer.logger).LogAttrs(ctx, level, "database operation completed", attributes...)
}

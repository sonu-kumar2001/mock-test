package logging

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net"
)

type requestIDKey struct{}

func WithRequestID(ctx context.Context, id string) context.Context {
	return context.WithValue(ctx, requestIDKey{}, id)
}

func RequestLogger(ctx context.Context, logger *slog.Logger) *slog.Logger {
	if id, ok := ctx.Value(requestIDKey{}).(string); ok {
		return logger.With("request_id", id)
	}
	return logger
}

func Failure(ctx context.Context, logger *slog.Logger, message string, err error) {
	RequestLogger(ctx, logger).Error(message, "error_kind", ErrorKind(err))
}

// ErrorKind deliberately excludes error messages, which may contain credentials,
// SQL arguments, constraint details, or user-entered text.
func ErrorKind(err error) string {
	var networkError net.Error
	switch {
	case err == nil:
		return "none"
	case errors.Is(err, context.DeadlineExceeded):
		return "deadline_exceeded"
	case errors.Is(err, context.Canceled):
		return "cancelled"
	case errors.As(err, &networkError), errors.Is(err, io.EOF), errors.Is(err, io.ErrUnexpectedEOF):
		return "connection_error"
	default:
		return "internal_error"
	}
}

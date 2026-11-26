package httpapi

import (
	"bufio"
	"log/slog"
	"net"
	"net/http"
	"time"

	"geofencing/backend/internal/platform/identifiers"
	"geofencing/backend/internal/platform/logging"
)

type responseTracker struct {
	http.ResponseWriter
	status    int
	committed bool
	errorCode string
}

func (writer *responseTracker) recordErrorCode(code string) { writer.errorCode = code }

func (writer *responseTracker) Unwrap() http.ResponseWriter { return writer.ResponseWriter }
func (writer *responseTracker) WriteHeader(status int) {
	if writer.committed {
		return
	}
	writer.status, writer.committed = status, true
	writer.ResponseWriter.WriteHeader(status)
}
func (writer *responseTracker) Write(body []byte) (int, error) {
	if !writer.committed {
		writer.WriteHeader(http.StatusOK)
	}
	return writer.ResponseWriter.Write(body)
}
func (writer *responseTracker) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	connection, buffer, err := http.NewResponseController(writer.ResponseWriter).Hijack()
	if err == nil {
		writer.status, writer.committed = http.StatusSwitchingProtocols, true
	}
	return connection, buffer, err
}

func requestLifecycle(logger *slog.Logger, next http.Handler) http.Handler {
	return http.HandlerFunc(func(writer http.ResponseWriter, request *http.Request) {
		started := time.Now()
		requestID, err := identifiers.NewRequestID()
		if err != nil {
			logger.Error("request identifier generation failed")
			writeError(writer, logger, started, http.StatusInternalServerError, "internal_error", "Unable to prepare the request.")
			return
		}
		request = request.WithContext(logging.WithRequestID(request.Context(), requestID))
		requestLogger := logging.RequestLogger(request.Context(), logger)
		writer.Header().Set("X-Request-ID", requestID)
		tracked := &responseTracker{ResponseWriter: writer, status: http.StatusOK}
		defer func() {
			if recovered := recover(); recovered != nil {
				requestLogger.Error("unexpected request panic", "route", request.Pattern)
				if !tracked.committed {
					writeError(tracked, logger, started, http.StatusInternalServerError, "internal_error", "An unexpected error occurred.")
				}
			}
			requestLogger.Info("request completed", "method", request.Method, "route", request.Pattern,
				"status", tracked.status, "error_code", tracked.errorCode, "duration_ns", time.Since(started).Nanoseconds())
		}()
		next.ServeHTTP(tracked, request)
	})
}

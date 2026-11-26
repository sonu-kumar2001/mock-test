package httpapi

import (
	"bufio"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"time"
)

func (handler *Handler) streamAlerts(writer http.ResponseWriter, request *http.Request) {
	started := time.Now()
	if !handler.requireGet(writer, request, started) {
		return
	}
	query, err := url.ParseQuery(request.URL.RawQuery)
	if err != nil || len(query) != 0 {
		writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", "The alert stream does not accept query parameters.")
		return
	}
	if handler.alertStream == nil {
		writeError(writer, handler.logger, started, http.StatusServiceUnavailable, "stream_unavailable", "The alert stream is unavailable.")
		return
	}
	handler.alertStream.ServeHTTP(&upgradeResponseWriter{ResponseWriter: writer, logger: handler.logger, started: started}, request)
}

// Handshake failures remain timed JSON; a successful upgrade bypasses REST buffering.
type upgradeResponseWriter struct {
	http.ResponseWriter
	logger   *slog.Logger
	started  time.Time
	failed   bool
	upgraded bool
}

func (writer *upgradeResponseWriter) Unwrap() http.ResponseWriter { return writer.ResponseWriter }
func (writer *upgradeResponseWriter) WriteHeader(status int) {
	if writer.failed || writer.upgraded {
		return
	}
	if status == http.StatusSwitchingProtocols {
		writer.upgraded = true
		writer.ResponseWriter.WriteHeader(status)
		return
	}
	writer.failed = true
	code, message := "invalid_websocket_handshake", "A valid WebSocket upgrade is required."
	if status == http.StatusForbidden {
		code, message = "origin_not_allowed", "This browser origin is not allowed."
	}
	if status == http.StatusServiceUnavailable {
		code, message = "stream_unavailable", "The alert stream is unavailable."
	}
	if status >= 500 && status != http.StatusServiceUnavailable {
		code, message = "internal_error", "The alert stream could not be opened."
	}
	writeError(writer.ResponseWriter, writer.logger, writer.started, status, code, message)
}

func (writer *upgradeResponseWriter) Write(body []byte) (int, error) {
	// The library's http.Error body is replaced by the JSON error written above.
	if !writer.failed && !writer.upgraded {
		writer.WriteHeader(http.StatusBadRequest)
	}
	return len(body), nil
}

func (writer *upgradeResponseWriter) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	connection, buffer, err := http.NewResponseController(writer.ResponseWriter).Hijack()
	if err != nil {
		return nil, nil, err
	}
	// net/http's REST deadlines must not terminate a long-lived upgraded connection.
	if err := connection.SetDeadline(time.Time{}); err != nil {
		if closeErr := connection.Close(); closeErr != nil {
			writer.logger.Debug("failed upgrade connection cleanup")
		}
		return nil, nil, err
	}
	return connection, buffer, nil
}

package httpapi

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"
	"time"
)

type apiError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

type errorResponse struct {
	Error  apiError `json:"error"`
	TimeNS string   `json:"time_ns"`
}

func writeError(writer http.ResponseWriter, logger *slog.Logger, started time.Time, status int, code, message string) {
	if recorder, ok := writer.(interface{ recordErrorCode(string) }); ok {
		recorder.recordErrorCode(code)
	}
	writeJSON(writer, logger, status, errorResponse{Error: apiError{Code: code, Message: message}, TimeNS: elapsed(started)})
}

func writeJSON(writer http.ResponseWriter, logger *slog.Logger, status int, payload any) {
	encoded, err := json.Marshal(payload)
	if err != nil {
		logger.Error("response serialization failed")
		status = http.StatusInternalServerError
		if recorder, ok := writer.(interface{ recordErrorCode(string) }); ok {
			recorder.recordErrorCode("internal_error")
		}
		encoded = []byte(`{"error":{"code":"internal_error","message":"Unable to prepare the response."},"time_ns":"0"}`)
	}
	writer.Header().Set("Content-Type", "application/json; charset=utf-8")
	writer.Header().Set("X-Content-Type-Options", "nosniff")
	writer.WriteHeader(status)
	if _, err := writer.Write(append(encoded, '\n')); err != nil {
		logger.Warn("response connection closed", "status", status)
	}
}

func elapsed(started time.Time) string {
	return strconv.FormatInt(time.Since(started).Nanoseconds(), 10)
}

package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"time"
)

func (handler *Handler) decodeJSONBody(writer http.ResponseWriter, request *http.Request, started time.Time, destination any, invalidMessage string) bool {
	mediaType, _, err := mime.ParseMediaType(request.Header.Get("Content-Type"))
	if err != nil || mediaType != "application/json" {
		writeError(writer, handler.logger, started, http.StatusUnsupportedMediaType, "unsupported_media_type", "Content-Type must be application/json.")
		return false
	}
	request.Body = http.MaxBytesReader(writer, request.Body, 1<<20)
	decoder := json.NewDecoder(request.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(destination); err != nil {
		handler.writeJSONDecodeError(writer, started, err, invalidMessage)
		return false
	}
	if err := decoder.Decode(new(json.RawMessage)); !errors.Is(err, io.EOF) {
		handler.writeJSONDecodeError(writer, started, err, invalidMessage)
		return false
	}
	return true
}

func (handler *Handler) writeJSONDecodeError(writer http.ResponseWriter, started time.Time, err error, invalidMessage string) {
	var sizeError *http.MaxBytesError
	if errors.As(err, &sizeError) {
		writeError(writer, handler.logger, started, http.StatusRequestEntityTooLarge, "payload_too_large", "JSON body must not exceed 1 MiB.")
		return
	}
	writeError(writer, handler.logger, started, http.StatusBadRequest, "validation_error", invalidMessage)
}

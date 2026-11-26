package websocket

import (
	"context"
	"errors"
	"net"
	"net/http"
	"slices"
	"strings"
	"time"

	ws "github.com/coder/websocket"
)

func (hub *Hub) ServeHTTP(writer http.ResponseWriter, request *http.Request) {
	origins := request.Header.Values("Origin")
	if len(origins) > 1 || (len(origins) == 1 && !slices.Contains(hub.origins, origins[0])) {
		http.Error(writer, "Origin not allowed.", http.StatusForbidden)
		return
	}
	if !hub.enter() {
		http.Error(writer, "Alert stream unavailable.", http.StatusServiceUnavailable)
		return
	}
	defer hub.handlers.Done()
	writeContext, cancelWrites := context.WithCancel(context.Background())
	defer cancelWrites()
	client := &session{messages: make(chan []byte, hub.settings.ClientBuffer), stop: make(chan closeReason, 1), cancelWrites: cancelWrites}
	defer hub.remove(client)
	registrationContext, cancel := context.WithTimeout(context.Background(), time.Second)
	err := hub.add(registrationContext, client)
	cancel()
	if err != nil {
		http.Error(writer, "Alert stream unavailable.", http.StatusServiceUnavailable)
		return
	}
	// Register before upgrading so a completed handshake cannot miss the next publication.
	patterns := make([]string, len(hub.origins))
	quote := strings.NewReplacer("\\", "\\\\", "*", "\\*", "?", "\\?", "[", "\\[", "]", "\\]")
	for index, origin := range hub.origins {
		patterns[index] = quote.Replace(origin)
	}
	connection, err := ws.Accept(writer, request, &ws.AcceptOptions{OriginPatterns: patterns})
	if err != nil {
		hub.logger.Debug("alert socket handshake rejected")
		return
	}
	connection.SetReadLimit(4 << 10)
	readContext, cancelRead := context.WithCancel(context.Background())
	readDone := make(chan struct{})
	readResult := make(chan closeReason, 1)
	go func() {
		defer close(readDone)
		_, _, err := connection.Read(readContext)
		reason := closeReason{ws.StatusNormalClosure, "Connection closed."}
		if err == nil {
			reason = closeReason{ws.StatusPolicyViolation, "Application messages are not supported."}
		}
		if ws.CloseStatus(err) == ws.StatusMessageTooBig {
			reason = closeReason{ws.StatusMessageTooBig, "Incoming message is too large."}
		}
		readResult <- reason
	}()
	reason := hub.writeLoop(writeContext, connection, client, readResult)
	hub.closeConnection(connection, reason)
	cancelRead()
	<-readDone
}

func (hub *Hub) writeLoop(ctx context.Context, connection *ws.Conn, client *session, readResult <-chan closeReason) closeReason {
	ticker := time.NewTicker(hub.settings.PingInterval)
	defer ticker.Stop()
	for {
		select {
		case reason := <-client.stop:
			return reason
		default:
		}
		select {
		case reason := <-client.stop:
			return reason
		case reason := <-readResult:
			return reason
		case message := <-client.messages:
			writeContext, cancel := context.WithTimeout(ctx, hub.settings.WriteTimeout)
			err := connection.Write(writeContext, ws.MessageText, message)
			cancel()
			if err != nil {
				return stoppedReason(client, "Connection unavailable.")
			}
		case <-ticker.C:
			pingContext, cancel := context.WithTimeout(ctx, hub.settings.PongTimeout)
			err := connection.Ping(pingContext)
			cancel()
			if err != nil {
				return stoppedReason(client, "Heartbeat timed out. Reconnect.")
			}
		}
	}
}

func stoppedReason(client *session, fallback string) closeReason {
	select {
	case reason := <-client.stop:
		return reason
	default:
		return closeReason{ws.StatusGoingAway, fallback}
	}
}

func (hub *Hub) closeConnection(connection *ws.Conn, reason closeReason) {
	forced := make(chan struct{})
	timer := time.AfterFunc(hub.settings.CloseTimeout, func() {
		if err := connection.CloseNow(); err != nil && !errors.Is(err, net.ErrClosed) {
			hub.logger.Debug("alert socket force close completed with error")
		}
		close(forced)
	})
	if err := connection.Close(reason.code, reason.message); err != nil {
		hub.logger.Debug("alert socket close handshake incomplete")
	}
	if !timer.Stop() {
		<-forced
	}
	if err := connection.CloseNow(); err != nil && !errors.Is(err, net.ErrClosed) {
		hub.logger.Debug("alert socket cleanup completed with error")
	}
}

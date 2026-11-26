package websocket

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"geofencing/backend/internal/application/alerts"
	ws "github.com/coder/websocket"
)

var ErrHubClosed = errors.New("alert hub is unavailable")

type Settings struct {
	ClientBuffer int
	PingInterval time.Duration
	PongTimeout  time.Duration
	WriteTimeout time.Duration
	CloseTimeout time.Duration
}

func DefaultSettings() Settings {
	return Settings{ClientBuffer: 128, PingInterval: 25 * time.Second, PongTimeout: 10 * time.Second, WriteTimeout: 5 * time.Second, CloseTimeout: time.Second}
}

type closeReason struct {
	code    ws.StatusCode
	message string
}
type session struct {
	messages     chan []byte
	stop         chan closeReason
	cancelWrites context.CancelFunc
}
type registration struct {
	ctx    context.Context
	client *session
	reply  chan error
}
type publication struct {
	ctx     context.Context
	message []byte
	reply   chan error
}

type Hub struct {
	settings     Settings
	origins      []string
	logger       *slog.Logger
	register     chan registration
	unregister   chan *session
	publications chan publication
	stop         chan struct{}
	ownerDone    chan struct{}
	done         chan struct{}
	ready        chan struct{}
	stopOnce     sync.Once
	admission    sync.Mutex
	closing      bool
	handlers     sync.WaitGroup
}

func NewHub(origins []string, settings Settings, logger *slog.Logger) (*Hub, error) {
	if settings.ClientBuffer < 1 || settings.PingInterval <= 0 || settings.PongTimeout <= 0 || settings.WriteTimeout <= 0 || settings.CloseTimeout <= 0 {
		return nil, fmt.Errorf("socket buffers and deadlines must be positive")
	}
	return &Hub{settings: settings, origins: append([]string{}, origins...), logger: logger,
		register: make(chan registration, 64), unregister: make(chan *session, 64), publications: make(chan publication, 64),
		stop: make(chan struct{}), ownerDone: make(chan struct{}), done: make(chan struct{}), ready: make(chan struct{})}, nil
}

func (hub *Hub) Ready() <-chan struct{} { return hub.ready }
func (hub *Hub) Done() <-chan struct{}  { return hub.done }

func (hub *Hub) Run(ctx context.Context) {
	clients := make(map[*session]struct{})
	close(hub.ready)
	running := true
	for running {
		select {
		case <-ctx.Done():
			running = false
			continue
		case <-hub.stop:
			running = false
			continue
		default:
		}
		select {
		case <-ctx.Done():
			running = false
		case <-hub.stop:
			running = false
		case request := <-hub.register:
			if err := request.ctx.Err(); err != nil {
				request.reply <- err
				continue
			}
			clients[request.client] = struct{}{}
			request.reply <- nil
			hub.logger.Debug("alert client connected", "active_clients", len(clients))
		case client := <-hub.unregister:
			delete(clients, client)
			hub.logger.Debug("alert client disconnected", "active_clients", len(clients))
		case request := <-hub.publications:
			if err := request.ctx.Err(); err != nil {
				request.reply <- err
				continue
			}
			for client := range clients {
				select {
				case client.messages <- request.message:
				default:
					delete(clients, client)
					hub.stopClient(client, closeReason{ws.StatusTryAgainLater, "Alert client is too slow. Reconnect and refresh history."})
					hub.logger.Warn("slow alert client disconnected", "code", "slow_client", "active_clients", len(clients))
				}
			}
			request.reply <- nil
		}
	}
	hub.beginShutdown()
	for client := range clients {
		hub.stopClient(client, closeReason{ws.StatusGoingAway, "Server shutting down."})
	}
	close(hub.ownerDone)
	// Admission is closed before waiting, so no handler can Add concurrently with Wait.
	hub.handlers.Wait()
	close(hub.done)
}

func (hub *Hub) Publish(ctx context.Context, notification alerts.Notification) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	message, err := encodeAlert(notification)
	if err != nil {
		return fmt.Errorf("encode alert notification: %w", err)
	}
	request := publication{ctx: ctx, message: message, reply: make(chan error, 1)}
	select {
	case <-hub.ownerDone:
		return ErrHubClosed
	case <-ctx.Done():
		return ctx.Err()
	case hub.publications <- request:
	}
	select {
	case <-hub.ownerDone:
		return ErrHubClosed
	case <-ctx.Done():
		return ctx.Err()
	case err := <-request.reply:
		return err
	}
}

func (hub *Hub) Shutdown(ctx context.Context) error {
	hub.beginShutdown()
	select {
	case <-hub.done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (hub *Hub) beginShutdown() {
	hub.admission.Lock()
	hub.closing = true
	hub.admission.Unlock()
	hub.stopOnce.Do(func() { close(hub.stop) })
}

func (hub *Hub) enter() bool {
	hub.admission.Lock()
	defer hub.admission.Unlock()
	if hub.closing {
		return false
	}
	hub.handlers.Add(1)
	return true
}

func (hub *Hub) add(ctx context.Context, client *session) error {
	request := registration{ctx: ctx, client: client, reply: make(chan error, 1)}
	select {
	case <-hub.ownerDone:
		return ErrHubClosed
	case <-ctx.Done():
		return ctx.Err()
	case hub.register <- request:
	}
	select {
	case <-hub.ownerDone:
		return ErrHubClosed
	case <-ctx.Done():
		return ctx.Err()
	case err := <-request.reply:
		return err
	}
}

func (hub *Hub) remove(client *session) {
	select {
	case <-hub.ownerDone:
	case hub.unregister <- client:
	}
}

func (hub *Hub) stopClient(client *session, reason closeReason) {
	select {
	case client.stop <- reason:
	default:
	}
	client.cancelWrites()
}

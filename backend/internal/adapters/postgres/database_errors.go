package postgres

import (
	"errors"
	"io"
	"net"
	"strings"

	"github.com/jackc/pgx/v5/pgconn"
)

func isDatabaseUnavailable(err error) bool {
	var connectionError *pgconn.ConnectError
	var networkError net.Error
	switch {
	case errors.As(err, &connectionError), errors.As(err, &networkError):
		return true
	case errors.Is(err, io.EOF), errors.Is(err, io.ErrUnexpectedEOF), errors.Is(err, net.ErrClosed):
		return true
	}
	var databaseError *pgconn.PgError
	if errors.As(err, &databaseError) {
		switch {
		case strings.HasPrefix(databaseError.Code, "08"), strings.HasPrefix(databaseError.Code, "53"):
			return true
		case databaseError.Code == "57P01", databaseError.Code == "57P02", databaseError.Code == "57P03":
			return true
		}
	}
	return false
}

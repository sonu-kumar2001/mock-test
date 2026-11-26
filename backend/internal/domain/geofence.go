package domain

import (
	"math"
	"strings"
	"time"
)

type ValidationError struct{ Message string }

func (err *ValidationError) Error() string { return err.Message }

type Coordinate struct {
	Latitude  float64
	Longitude float64
}

type Geofence struct {
	ID          string
	Name        string
	Description string
	Category    string
	Coordinates []Coordinate
	CreatedAt   time.Time
}

func ValidateCoordinate(coordinate Coordinate) error {
	if math.IsNaN(coordinate.Latitude) || math.IsInf(coordinate.Latitude, 0) || coordinate.Latitude < -90 || coordinate.Latitude > 90 {
		return &ValidationError{"Latitude must be a finite number between -90 and 90."}
	}
	if math.IsNaN(coordinate.Longitude) || math.IsInf(coordinate.Longitude, 0) || coordinate.Longitude < -180 || coordinate.Longitude > 180 {
		return &ValidationError{"Longitude must be a finite number between -180 and 180."}
	}
	return nil
}

func ValidatePolygonRing(coordinates []Coordinate) error {
	if len(coordinates) < 4 {
		return &ValidationError{"Coordinates must contain at least four pairs."}
	}
	distinctVertices := make(map[Coordinate]struct{}, len(coordinates))
	for index, coordinate := range coordinates {
		if err := ValidateCoordinate(coordinate); err != nil {
			return err
		}
		distinctVertices[coordinate] = struct{}{}
		if index > 0 && math.Abs(coordinate.Longitude-coordinates[index-1].Longitude) > 180 {
			return &ValidationError{"Polygons crossing the antimeridian are not supported."}
		}
	}
	if coordinates[0] != coordinates[len(coordinates)-1] {
		return &ValidationError{"Coordinates must form a closed polygon."}
	}
	if len(distinctVertices) < 3 {
		return &ValidationError{"Coordinates must contain at least three distinct vertices."}
	}
	return nil
}

func ValidateGeofence(geofence Geofence) error {
	for _, field := range []struct{ name, value string }{
		{"Name", geofence.Name}, {"Description", geofence.Description},
	} {
		if strings.ContainsRune(field.value, '\x00') {
			return &ValidationError{Message: field.name + " must not contain null characters."}
		}
	}
	if strings.TrimSpace(geofence.Name) == "" {
		return &ValidationError{"Name is required."}
	}
	if err := ValidateCategory(geofence.Category); err != nil {
		return err
	}
	return ValidatePolygonRing(geofence.Coordinates)
}

func ValidateCategory(category string) error {
	switch category {
	case "delivery_zone", "restricted_zone", "toll_zone", "customer_area":
	default:
		return &ValidationError{"Category must be delivery_zone, restricted_zone, toll_zone, or customer_area."}
	}
	return nil
}

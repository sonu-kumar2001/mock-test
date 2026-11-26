package domain

import "strings"

// NormalizeFilterID preserves omission and never mutates the caller's filter value.
func NormalizeFilterID(value *string, label string) (*string, error) {
	if value == nil {
		return nil, nil
	}
	normalized := strings.TrimSpace(*value)
	if normalized == "" || strings.ContainsRune(normalized, '\x00') {
		return nil, &ValidationError{Message: label + " must be a nonempty string without null characters when provided."}
	}
	return &normalized, nil
}

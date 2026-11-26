// Package architecture checks the compiled import graph rather than relying on naming conventions alone.
package architecture

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"os/exec"
	"strings"
	"testing"
)

func forbiddenImport(source, target string) bool {
	const root = "geofencing/backend/internal/"
	isDomain := strings.HasPrefix(source, root+"domain")
	isApplication := strings.HasPrefix(source, root+"application/")
	if !isDomain && !isApplication {
		return false
	}
	if strings.HasPrefix(target, root+"adapters/") || strings.HasPrefix(target, root+"bootstrap") || strings.HasPrefix(target, root+"platform/") {
		return true
	}
	if isDomain && strings.HasPrefix(target, root+"application/") {
		return true
	}
	return target == "net/http" || strings.HasPrefix(target, "github.com/jackc/") || strings.HasPrefix(target, "github.com/coder/websocket")
}

func TestPackageBoundaries(t *testing.T) {
	command := exec.Command("go", "list", "-json", "./...")
	command.Dir = "../.."
	output, err := command.CombinedOutput()
	if err != nil {
		t.Fatalf("cannot inspect Go package graph: %v\n%s", err, output)
	}
	decoder := json.NewDecoder(bytes.NewReader(output))
	for {
		var item struct {
			ImportPath string
			Imports    []string
		}
		err := decoder.Decode(&item)
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			t.Fatal(err)
		}
		for _, imported := range item.Imports {
			if forbiddenImport(item.ImportPath, imported) {
				t.Errorf("forbidden dependency: %s -> %s", item.ImportPath, imported)
			}
		}
	}
}

func TestBoundaryPolicyRejectsRepresentativeViolations(t *testing.T) {
	for _, pair := range [][2]string{
		{"geofencing/backend/internal/domain", "net/http"},
		{"geofencing/backend/internal/application/tracking", "github.com/jackc/pgx/v5"},
		{"geofencing/backend/internal/application/alerts", "geofencing/backend/internal/adapters/websocket"},
	} {
		if !forbiddenImport(pair[0], pair[1]) {
			t.Errorf("policy missed %v", pair)
		}
	}
}

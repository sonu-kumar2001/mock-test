package main

import (
	"bytes"
	"flag"
	"fmt"
	"go/format"
	"io/fs"
	"os"
	"path/filepath"
)

func main() {
	write := flag.Bool("write", false, "format Go files in place")
	flag.Parse()
	dirty := false
	err := filepath.WalkDir(".", func(path string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		if entry.IsDir() && (entry.Name() == "bin" || entry.Name() == ".git") {
			return filepath.SkipDir
		}
		if entry.IsDir() || filepath.Ext(path) != ".go" {
			return nil
		}
		original, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		formatted, err := format.Source(original)
		if err != nil {
			return fmt.Errorf("format %s: %w", path, err)
		}
		if bytes.Equal(original, formatted) {
			return nil
		}
		if *write {
			return os.WriteFile(path, formatted, 0o644)
		}
		fmt.Println(path)
		dirty = true
		return nil
	})
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	if dirty {
		fmt.Fprintln(os.Stderr, "Run go run ./cmd/checkformat -write from backend/ to format Go files.")
		os.Exit(1)
	}
}

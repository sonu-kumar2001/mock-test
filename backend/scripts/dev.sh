#!/usr/bin/env bash
set -euo pipefail

backend_directory="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd -- "$backend_directory"

air_directory="$(go env GOBIN)"
if [[ -z "$air_directory" ]]; then
  go_workspace="$(go env GOPATH)"
  air_directory="${go_workspace%%:*}/bin"
fi
air_binary="$air_directory/air"

if [[ ! -x "$air_binary" ]]; then
  printf '%s\n' 'Install the development watcher first: go install github.com/air-verse/air@v1.67.4' >&2
  exit 1
fi

exec "$air_binary" -c .air.toml

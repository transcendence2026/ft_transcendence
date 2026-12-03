#!/bin/sh
set -eu

ollama serve &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || :' INT TERM

until ollama list >/dev/null 2>&1; do
  sleep 1
done

if ! ollama show "$AI_MODEL" >/dev/null 2>&1; then
  ollama pull "$AI_MODEL"
fi

wait "$server_pid"

#!/bin/sh
# Automated backup loop used by the compose `backup` service.
# Dumps PostgreSQL on a fixed interval and rotates old files.

set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
KEEP_COUNT="${BACKUP_KEEP_COUNT:-14}"
INTERVAL="${BACKUP_INTERVAL_SECONDS:-86400}"
PGHOST="${PGHOST:-db}"
PGUSER="${PGUSER:-postgres}"
PGDATABASE="${PGDATABASE:-transcendence}"
MIN_BYTES="${BACKUP_MIN_BYTES:-1024}"

mkdir -p "$BACKUP_DIR"

wait_for_db() {
  echo "[backup] waiting for database readiness..."
  i=0
  while [ "$i" -lt 60 ]; do
    if pg_isready -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" >/dev/null 2>&1; then
      # Prefer waiting until the schema exists so the first dump is useful.
      if psql -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" -Atc \
        "SELECT to_regclass('public.\"User\"') IS NOT NULL" 2>/dev/null | grep -qx t; then
        echo "[backup] database schema detected"
        return 0
      fi
    fi
    i=$((i + 1))
    sleep 2
  done
  echo "[backup] warning: proceeding without confirmed schema"
}

backup_once() {
  STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
  OUT_FILE="$BACKUP_DIR/transcendence-${STAMP}.sql.gz"
  echo "[backup] writing $OUT_FILE"
  pg_dump -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" --clean --if-exists \
    | gzip -c > "$OUT_FILE"

  SIZE="$(wc -c < "$OUT_FILE" | tr -d ' ')"
  if [ "$SIZE" -lt "$MIN_BYTES" ]; then
    echo "[backup] dump too small (${SIZE}B < ${MIN_BYTES}B); keeping file but not promoting latest"
    return 0
  fi

  ln -sfn "$(basename "$OUT_FILE")" "$BACKUP_DIR/latest.sql.gz"
  printf '%s\n' "$STAMP" > "$BACKUP_DIR/latest.timestamp"

  # Rotate: keep the newest KEEP_COUNT dumps
  ls -1t "$BACKUP_DIR"/transcendence-*.sql.gz 2>/dev/null \
    | tail -n +"$((KEEP_COUNT + 1))" \
    | while read -r old; do
        rm -f "$old"
      done
}

wait_for_db
backup_once
while true; do
  sleep "$INTERVAL"
  backup_once
done

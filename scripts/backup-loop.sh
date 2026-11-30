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

mkdir -p "$BACKUP_DIR"

backup_once() {
  STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
  OUT_FILE="$BACKUP_DIR/transcendence-${STAMP}.sql.gz"
  echo "[backup] writing $OUT_FILE"
  pg_dump -h "$PGHOST" -U "$PGUSER" -d "$PGDATABASE" --clean --if-exists \
    | gzip -c > "$OUT_FILE"
  ln -sfn "$(basename "$OUT_FILE")" "$BACKUP_DIR/latest.sql.gz"
  printf '%s\n' "$STAMP" > "$BACKUP_DIR/latest.timestamp"

  # Rotate: keep the newest KEEP_COUNT dumps
  ls -1t "$BACKUP_DIR"/transcendence-*.sql.gz 2>/dev/null \
    | tail -n +"$((KEEP_COUNT + 1))" \
    | while read -r old; do
        rm -f "$old"
      done
}

# Initial backup shortly after boot, then sleep between runs.
backup_once
while true; do
  sleep "$INTERVAL"
  backup_once
done

#!/bin/sh
# Manual PostgreSQL backup for TasteSync.
# Usage: ./scripts/backup-db.sh [COMPOSE_FILE]
# Restores: ./scripts/restore-db.sh <backup-file> [COMPOSE_FILE]

set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
COMPOSE_FILE="${1:-${COMPOSE_FILE:-docker-compose-prod.yml}}"
BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="$BACKUP_DIR/transcendence-${STAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "Creating backup via docker compose ($COMPOSE_FILE)..."
docker compose -f "$ROOT_DIR/$COMPOSE_FILE" exec -T db \
  pg_dump -U postgres -d transcendence --clean --if-exists \
  | gzip -c > "$OUT_FILE"

# Keep a pointer the health endpoint can read when the directory is mounted.
ln -sfn "$(basename "$OUT_FILE")" "$BACKUP_DIR/latest.sql.gz"
printf '%s\n' "$STAMP" > "$BACKUP_DIR/latest.timestamp"

echo "Backup written to $OUT_FILE"
echo "Disaster recovery: ./scripts/restore-db.sh $OUT_FILE"

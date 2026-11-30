#!/bin/sh
# Disaster recovery restore for TasteSync PostgreSQL.
# WARNING: overwrites the live database with the chosen dump.
# Usage: ./scripts/restore-db.sh <backup.sql.gz> [COMPOSE_FILE]

set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)"
BACKUP_FILE="${1:-}"
COMPOSE_FILE="${2:-${COMPOSE_FILE:-docker-compose-prod.yml}}"

if [ -z "$BACKUP_FILE" ]; then
  echo "Usage: $0 <backup.sql.gz> [COMPOSE_FILE]" >&2
  exit 1
fi

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

echo "Restoring $BACKUP_FILE into transcendence (compose=$COMPOSE_FILE)..."
echo "This replaces current data. Press Ctrl+C within 3s to abort."
sleep 3

gunzip -c "$BACKUP_FILE" | docker compose -f "$ROOT_DIR/$COMPOSE_FILE" exec -T db \
  psql -U postgres -d transcendence -v ON_ERROR_STOP=1

echo "Restore completed. Restart backend if schema drift is suspected:"
echo "  make restart COMPOSE_FILE=$COMPOSE_FILE"

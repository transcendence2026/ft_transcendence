.PHONY: help build certs ollama-volume up push seed backup restore down restart logs ps clean monitor monitor-down monitor-logs wait-network wait-backend app

COMPOSE_FILE ?= docker-compose-prod.yml
NVIDIA_GPU_AVAILABLE ?= $(shell \
	if command -v nvidia-smi >/dev/null 2>&1 \
		&& nvidia-smi -L >/dev/null 2>&1 \
		&& docker info --format '{{json .Runtimes}}' 2>/dev/null | grep -q '"nvidia"'; then \
		printf "1"; \
	fi)
GPU_COMPOSE_ARGS := $(if $(NVIDIA_GPU_AVAILABLE),-f docker-compose-gpu.yml,)
COMPOSE := docker compose -f $(COMPOSE_FILE) $(GPU_COMPOSE_ARGS)
MONITORING := docker compose -f monitoring/docker-compose.yml
NET := ft_transcendence_shared
OLLAMA_MODELS_VOLUME := ft_transcendence_ollama_models
BACKUP_FILE ?=

CERT_DIR := proxy/certs
CERT_KEY := $(CERT_DIR)/selfsigned.key
CERT_CRT := $(CERT_DIR)/selfsigned.crt

# Automatically detected Docker socket (rootless or root)
# Socket path varies per user in rootless environments (e.g., 42); hardcoding /var/run/docker.sock breaks across sessions.
export DOCKER_SOCK := $(shell docker context inspect --format '{{.Endpoints.docker.Host}}' 2>/dev/null | sed 's|unix://||')

help:
	@printf "Available commands:\n"
	@printf "  make build    Build all service images\n"
	@printf "  make up       Build and start the stack (default: docker-compose-prod.yml)\n"
	@printf "  make push     Push the Prisma schema to the database\n"
	@printf "  make seed     Seed the database\n"
	@printf "  make backup   Create a PostgreSQL dump in ./backups\n"
	@printf "  make restore BACKUP_FILE=backups/file.sql.gz  Restore a dump (destructive)\n"
	@printf "  make up COMPOSE_FILE=docker-compose-prod.yml  Start the production stack\n"
	@printf "  make down     Stop and remove containers\n"
	@printf "  make restart  Restart all services\n"
	@printf "  make logs     Follow service logs\n"
	@printf "  make ps       Show service status\n"
	@printf "  make clean    Stop services and remove app data (preserve Ollama models)\n"
	@printf "  make monitor  Build and start the monitoring stack\n"

build:
	$(COMPOSE) build

certs:
	@if [ ! -f $(CERT_KEY) ] || [ ! -f $(CERT_CRT) ]; then \
		echo "Generating self-signed certificate..."; \
		mkdir -p $(CERT_DIR); \
		openssl req -x509 -nodes -days 365 \
			-newkey rsa:2048 \
			-keyout $(CERT_KEY) \
			-out $(CERT_CRT) \
			-subj "/CN=localhost" \
			-addext "subjectAltName=DNS:localhost,IP:127.0.0.1"; \
	else \
		echo "Certificate already exists; skipping."; \
	fi

ollama-volume:
	@docker volume inspect $(OLLAMA_MODELS_VOLUME) >/dev/null 2>&1 || docker volume create $(OLLAMA_MODELS_VOLUME) >/dev/null

up: app wait-network monitor wait-backend seed

app: certs ollama-volume
	@if [ "$(NVIDIA_GPU_AVAILABLE)" = "1" ]; then \
		printf "NVIDIA GPU and Docker runtime detected; enabling Ollama GPU support.\n"; \
	else \
		printf "No supported NVIDIA Docker GPU detected; Ollama will use CPU.\n"; \
	fi
	$(COMPOSE) up --build -d

wait-network:
	@echo "Waiting for the network $(NET)..."
	@for i in $$(seq 1 30); do \
		docker network inspect $(NET) >/dev/null 2>&1 && exit 0; \
		sleep 1; \
	done; \
	echo "The network $(NET) does not exist after 30s"; exit 1

wait-backend:
	@echo "Waiting for backend to be healthy..."
	@for i in $$(seq 1 60); do \
		status=$$($(COMPOSE) ps --format '{{.Service}} {{.Health}}' 2>/dev/null | awk '$$1=="backend"{print $$2}'); \
		[ "$$status" = "healthy" ] && exit 0; \
		sleep 2; \
	done; \
	echo "Backend not healthy after 120s"; exit 1

monitor:
	$(MONITORING) up --build -d

push:
	$(COMPOSE) exec backend npm run db:push

seed:
	$(COMPOSE) exec backend npx tsx --no-cache prisma/seed.ts
	
users:
	@$(COMPOSE) exec db psql -U postgres -d transcendence -c "SELECT email, username FROM \"User\";"

backup:
	@chmod +x scripts/backup-db.sh
	@./scripts/backup-db.sh $(COMPOSE_FILE)

restore:
	@if [ -z "$(BACKUP_FILE)" ]; then \
		printf "Usage: make restore BACKUP_FILE=backups/<file>.sql.gz\n"; \
		exit 1; \
	fi
	@chmod +x scripts/restore-db.sh
	@./scripts/restore-db.sh $(BACKUP_FILE) $(COMPOSE_FILE)

down:
	$(MONITORING) down
	$(COMPOSE) down

monitor-down:
	$(MONITORING) down

restart:
	$(COMPOSE) restart
	$(MONITORING) restart

logs:
	$(COMPOSE) logs -f

monitor-logs:
	$(MONITORING) logs -f

ps:
	$(COMPOSE) ps

clean:
	@printf "Ollama model volume is external and will be preserved.\n"
# 	@if [ -d proxy/certs ]; then \
# 		rm -rf proxy/certs; \
# 		printf "Self-signed certificate deleted\n"; \
# 	fi
	
	$(MONITORING) down -v --remove-orphans
	$(COMPOSE) down -v --remove-orphans
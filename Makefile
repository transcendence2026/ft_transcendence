.PHONY: help build certs ollama-volume up push seed down restart logs ps clean

COMPOSE_FILE ?= docker-compose-prod.yml
NVIDIA_GPU_AVAILABLE ?= $(shell \
	if command -v nvidia-smi >/dev/null 2>&1 \
		&& nvidia-smi -L >/dev/null 2>&1 \
		&& docker info --format '{{json .Runtimes}}' 2>/dev/null | grep -q '"nvidia"'; then \
		printf "1"; \
	fi)
GPU_COMPOSE_ARGS := $(if $(NVIDIA_GPU_AVAILABLE),-f docker-compose-gpu.yml,)
COMPOSE := docker compose -f $(COMPOSE_FILE) $(GPU_COMPOSE_ARGS)
OLLAMA_MODELS_VOLUME := ft_transcendence_ollama_models

CERT_DIR := proxy/certs
CERT_KEY := $(CERT_DIR)/selfsigned.key
CERT_CRT := $(CERT_DIR)/selfsigned.crt

help:
	@printf "Available commands:\n"
	@printf "  make build    Build all service images\n"
	@printf "  make up       Build/start the stack (auto-detect NVIDIA GPU support)\n"
	@printf "  make push     Push the Prisma schema to the database\n"
	@printf "  make seed     Seed the database\n"
	@printf "  make up COMPOSE_FILE=docker-compose-prod.yml  Start the production stack\n"
	@printf "  make down     Stop and remove containers\n"
	@printf "  make restart  Restart all services\n"
	@printf "  make logs     Follow service logs\n"
	@printf "  make ps       Show service status\n"
	@printf "  make clean    Stop services and remove app data (preserve Ollama models)\n"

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

up: certs ollama-volume
	@if [ "$(NVIDIA_GPU_AVAILABLE)" = "1" ]; then \
		printf "NVIDIA GPU and Docker runtime detected; enabling Ollama GPU support.\n"; \
	else \
		printf "No supported NVIDIA Docker GPU detected; Ollama will use CPU.\n"; \
	fi
	$(COMPOSE) up --build -d

push:
	$(COMPOSE) exec backend npm run db:push

seed:
	$(COMPOSE) exec backend npx tsx --no-cache prisma/seed.ts
	
users:
	@$(COMPOSE) exec db psql -U postgres -d transcendence -c "SELECT email, username FROM \"User\";"

down:
	$(COMPOSE) down

restart:
	$(COMPOSE) restart

logs:
	$(COMPOSE) logs -f

ps:
	$(COMPOSE) ps

clean:
	@printf "Ollama model volume is external and will be preserved.\n"
	@if [ -d proxy/certs ]; then \
		rm -rf proxy/certs; \
		printf "Self-signed certificate deleted\n"; \
	fi
	
	$(COMPOSE) down -v --remove-orphans

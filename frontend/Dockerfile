# STAGE 1: Build (Vite compiles the static frontend)
FROM node:22-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# STAGE 2: Static web server (production Nginx)
FROM nginx:alpine

# Copy the dist directory generated in Stage 1
COPY --from=build /app/dist /usr/share/nginx/html

# Copy the Nginx configuration with SSL and PWA
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
EXPOSE 443

CMD ["nginx", "-g", "daemon off;"]
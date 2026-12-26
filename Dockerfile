# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base

# Install ffmpeg, curl (for healthcheck), and SSL certificates
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy dependency specifications first for Docker layer caching
COPY package.json package-lock.json ./

# Install dependencies
RUN npm ci --legacy-peer-deps

# Copy full application codebase
COPY . .

# Build production client bundle
RUN npm run build

# Expose Kizuki server port
EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000

# Ensure data directory exists for store, sessions, and audio cache
RUN mkdir -p /app/data

# Healthcheck
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/api/settings || exit 1

# Start Kizuki server
CMD ["npm", "start"]

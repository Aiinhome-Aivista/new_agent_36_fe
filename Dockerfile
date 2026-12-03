# ============================================
# Stage 1: Build React/Vite application
# ============================================
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm install

# API URL available during Vite build (defaults to VPS backend even if empty build-arg is passed)
ARG VITE_API_BASE_URL=http://187.127.163.17:3036/api

# Copy application source
COPY . .

# Build production application (fallback guards against empty --build-arg VITE_API_BASE_URL="")
RUN VITE_API_BASE_URL="${VITE_API_BASE_URL:-http://187.127.163.17:3036/api}" npm run build


# =============================================
# Stage 2: Production Nginx server
# =============================================
FROM nginx:alpine AS runner

# Remove default Nginx content/config
RUN rm -rf /usr/share/nginx/html/*
RUN rm -f /etc/nginx/conf.d/default.conf

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy Vite production build
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --quiet --tries=1 --spider http://127.0.0.1:80/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
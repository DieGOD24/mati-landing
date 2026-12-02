# Build
FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund
COPY . .
RUN npm run build

# Runtime (usa el build standalone de Next)
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# Base de datos de la app (SQLite: /app/data/mati.db). Montar como volumen persistente en Coolify.
ENV DATA_DIR=/app/data
# node:sqlite viene con Node (24 en esta imagen); se oculta su aviso de "experimental" en los logs.
ENV NODE_OPTIONS=--disable-warning=ExperimentalWarning
RUN mkdir -p /app/data
VOLUME /app/data
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]

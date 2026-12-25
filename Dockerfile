# 1. aşama: arayüzü derle. Vite ve React'in kaynak kodu son imaja girmez.
FROM node:24-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend ./
RUN npm run build

# 2. aşama: yayında çalışacak imaj.
FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app/backend

# Önce yalnızca bağımlılıklar: kod değişse de bu katman önbellekten gelir.
COPY backend/package*.json backend/prisma.config.js ./
COPY backend/prisma ./prisma
RUN npm ci --omit=dev

COPY backend/src ./src
COPY --from=frontend /app/frontend/dist /app/frontend/dist

USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"

# Önce bekleyen migration'lar, sonra sunucu. exec: SIGTERM doğrudan Node'a gitsin.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node src/index.js"]

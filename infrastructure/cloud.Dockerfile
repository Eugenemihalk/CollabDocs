FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
COPY packages packages
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund --foreground-scripts
COPY server server
COPY client client
RUN npm run db:generate --workspace server && npm run build
RUN apt-get update && apt-get install -y --no-install-recommends nginx ca-certificates && rm -rf /var/lib/apt/lists/*
COPY infrastructure/cloud infrastructure/cloud
ENV NODE_ENV=production PORT=10000 TRUST_PROXY=2 SCARF_ANALYTICS=false
EXPOSE 10000
CMD ["node", "infrastructure/cloud/entrypoint.mjs"]

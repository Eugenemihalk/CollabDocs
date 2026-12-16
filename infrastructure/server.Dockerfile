FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
COPY packages packages
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund --foreground-scripts
COPY server server
RUN npm run db:generate --workspace server && npm run build --workspace server
EXPOSE 4000 1234
CMD ["sh", "-c", "npm run db:migrate --workspace server && npm run start --workspace server"]

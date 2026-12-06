FROM node:22-bookworm-slim

WORKDIR /app

# OpenSSL is required by Prisma query engine on Debian Bookworm
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Skip downloading the ~120MB Electron desktop binary on Linux cloud servers
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json ./
COPY prisma ./prisma
# Install all dependencies (including TypeScript, Tailwind, Prisma CLI, and Linux x64 SWC binaries)
RUN npm install --include=dev --no-audit --no-fund

COPY . .

# Generate Prisma client and build Next.js production app (PostgreSQL schema)
ENV DATABASE_URL="postgresql://build:build@localhost:5432/leadforge"
ENV SKIP_DB_PUSH="1"
RUN npx prisma generate && npx next build

# Switch to production runtime AFTER build finishes
ENV NODE_ENV=production

EXPOSE 3000

CMD ["sh", "-c", "node scripts/ensure-db.mjs && npx next start -H 0.0.0.0 -p ${PORT:-3000}"]

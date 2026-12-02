FROM node:22-bookworm-slim

WORKDIR /app

# OpenSSL is required by Prisma query engine on Debian Bookworm
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

# Skip downloading the ~120MB Electron desktop binary on Linux cloud servers
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
RUN npm ci || npm install

COPY . .

# Generate Prisma client and build Next.js production app
ENV DATABASE_URL="file:/app/prisma/dev.db"
RUN npx prisma generate && npx next build

# Create optional persistent volume mount point (/data)
RUN mkdir -p /data

EXPOSE 3000

CMD ["sh", "-c", "npx prisma db push --skip-generate && npx next start -H 0.0.0.0 -p ${PORT:-3000}"]

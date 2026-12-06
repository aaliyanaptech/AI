import { spawnSync } from "node:child_process";

function run(cmd, args, extraEnv = {}) {
  const res =
    process.platform === "win32"
      ? spawnSync([cmd, ...args].join(" "), {
          stdio: "inherit",
          shell: true,
          env: { ...process.env, ...extraEnv },
        })
      : spawnSync(cmd, args, {
          stdio: "inherit",
          env: { ...process.env, ...extraEnv },
        });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

const rawDbUrl = (
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  ""
).trim();

const unpooledDbUrl = (
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.POSTGRES_URL_NON_POOLING ||
  rawDbUrl
).trim();

const generateDbUrl =
  rawDbUrl || "postgresql://build:build@localhost:5432/leadforge";

console.log("[vercel-build] Generating Prisma Client (PostgreSQL)...");
run("npx", ["prisma", "generate"], { DATABASE_URL: generateDbUrl });

const isRemotePostgres =
  /^postgres(ql)?:\/\//i.test(unpooledDbUrl) &&
  !/localhost|127\.0\.0\.1/i.test(unpooledDbUrl);

if (isRemotePostgres && process.env.SKIP_DB_PUSH !== "1") {
  console.log("[vercel-build] Syncing PostgreSQL schema tables with Neon/Postgres...");
  run("npx", ["prisma", "db", "push", "--skip-generate"], {
    DATABASE_URL: unpooledDbUrl,
  });
} else {
  console.log(
    "[vercel-build] Skipping prisma db push (link Neon/PostgreSQL DATABASE_URL in Vercel Storage to auto-sync tables)."
  );
}

console.log("[vercel-build] Building Next.js production application...");
run("npx", ["next", "build"], { DATABASE_URL: generateDbUrl });

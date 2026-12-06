import { spawnSync } from "node:child_process";

const dbUrl = (
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL ||
  ""
).trim();

if (!/^postgres(ql)?:\/\//i.test(dbUrl)) {
  console.error(
    "[ensure-db] Missing PostgreSQL DATABASE_URL. Connect a Neon or PostgreSQL database and set DATABASE_URL."
  );
  process.exit(1);
}

console.log("[ensure-db] Verifying PostgreSQL tables via Prisma db push...");
const res =
  process.platform === "win32"
    ? spawnSync("npx prisma db push --skip-generate", {
        stdio: "inherit",
        shell: true,
        env: { ...process.env, DATABASE_URL: dbUrl },
      })
    : spawnSync("npx", ["prisma", "db", "push", "--skip-generate"], {
        stdio: "inherit",
        env: { ...process.env, DATABASE_URL: dbUrl },
      });

if (res.status !== 0) {
  console.error("[ensure-db] Prisma db push failed.");
  process.exit(res.status ?? 1);
}

console.log("[ensure-db] All PostgreSQL tables verified safely.");

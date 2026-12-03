import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const distDirName = ".next-desktop";
const distDirPath = path.join(root, distDirName);
const standaloneDir = path.join(distDirPath, "standalone");
const dirOnly = process.argv.includes("--dir");
const prepareOnly = process.argv.includes("--prepare-only");

function run(cmd, args, extraEnv = {}) {
  const res = spawnSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
    shell: process.platform === "win32" && !cmd.endsWith("node.exe"),
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true, force: true });
}

// 1. Generate branded 256x256 icon
console.log("\n[1/4] Generating LeadForge AI desktop icon...");
run(process.execPath, [path.join(root, "scripts", "generate-icon.mjs")]);

// 2. Clean isolated Next.js standalone build
console.log("\n[2/4] Building isolated Next.js standalone server...");
fs.rmSync(distDirPath, { recursive: true, force: true });
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
run(process.execPath, [nextBin, "build"], {
  NEXT_DIST_DIR: distDirName,
  DESKTOP_STANDALONE: "1",
});

// Keep tsconfig.json tidy (remove temporary .next-desktop types entry if Next injected it)
try {
  const tsconfigPath = path.join(root, "tsconfig.json");
  const tsconfigRaw = fs.readFileSync(tsconfigPath, "utf8");
  if (tsconfigRaw.includes(".next-desktop/types/**/*.ts")) {
    const parsed = JSON.parse(tsconfigRaw);
    parsed.include = (parsed.include || []).filter((p) => p !== ".next-desktop/types/**/*.ts");
    fs.writeFileSync(tsconfigPath, JSON.stringify(parsed, null, 2) + "\n", "utf8");
  }
} catch {
  // Non-fatal
}

// 3. Stage static files, Prisma client, and clean DB template inside standalone bundle
console.log("\n[3/4] Staging standalone server assets & Prisma engine...");
if (!fs.existsSync(standaloneDir)) {
  console.error("ERROR: Standalone directory not generated.");
  process.exit(1);
}

copyDir(path.join(distDirPath, "static"), path.join(standaloneDir, distDirName, "static"));
copyDir(path.join(root, "public"), path.join(standaloneDir, "public"));

// Remove any developer .env accidentally bundled by Next.js standalone so Desktop App uses %APPDATA% DB & .env cleanly
for (const envName of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  fs.rmSync(path.join(standaloneDir, envName), { force: true });
}

const standalonePrismaDir = path.join(standaloneDir, "prisma");
fs.mkdirSync(standalonePrismaDir, { recursive: true });
if (fs.existsSync(path.join(root, "prisma", "schema.prisma"))) {
  fs.copyFileSync(
    path.join(root, "prisma", "schema.prisma"),
    path.join(standalonePrismaDir, "schema.prisma")
  );
}
if (fs.existsSync(path.join(root, "prisma", "dev.db"))) {
  fs.copyFileSync(
    path.join(root, "prisma", "dev.db"),
    path.join(standalonePrismaDir, "dev.db")
  );
}

copyDir(
  path.join(root, "node_modules", ".prisma"),
  path.join(standaloneDir, "node_modules", ".prisma")
);
copyDir(
  path.join(root, "node_modules", "@prisma", "client"),
  path.join(standaloneDir, "node_modules", "@prisma", "client")
);

if (prepareOnly) {
  console.log("\nStandalone desktop server staged cleanly at .next-desktop/standalone");
  process.exit(0);
}

// 4. Package Windows desktop app with electron-builder
console.log("\n[4/4] Packaging Windows Desktop Application (.exe)...");
const ebBin = path.join(root, "node_modules", "electron-builder", "cli.js");
const ebArgs = [ebBin, "--win", ...(dirOnly ? ["--dir"] : [])];
run(process.execPath, ebArgs);

console.log("\nDesktop build complete! Check the dist-desktop/ folder.");

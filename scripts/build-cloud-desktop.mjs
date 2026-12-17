import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dirOnly = process.argv.includes("--dir");
const configPath = path.join(root, "electron-builder-cloud.json");

function run(cmd, args) {
  const res = spawnSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    env: process.env,
    shell: process.platform === "win32" && !cmd.endsWith("node.exe"),
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

// 1. Ensure branded icon exists
console.log("\n[1/2] Verifying LeadForge AI desktop icon...");
if (!fs.existsSync(path.join(root, "build", "icon.ico"))) {
  run(process.execPath, [path.join(root, "scripts", "generate-icon.mjs")]);
}

// 2. Write clean cloud-only electron-builder config (no bundled local server = lightweight + always auto-updated!)
const cloudConfig = {
  appId: "com.leadforge.ai.cloud",
  productName: "LeadForge AI Cloud",
  directories: {
    output: "dist-cloud-desktop",
    buildResources: "build",
  },
  extraMetadata: {
    main: "electron/cloud-main.cjs",
  },
  files: [
    "electron/cloud-main.cjs",
    "electron/offscreen-capture.cjs",
    "electron/preload.cjs",
    "build/icon.ico",
    "build/icon.png",
    "package.json",
  ],
  win: {
    target: [{ target: "nsis", arch: ["x64"] }],
    icon: "build/icon.ico",
    artifactName: "LeadForge-AI-Cloud-Setup-${version}.exe",
  },
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: "LeadForge AI Cloud",
  },
};

fs.writeFileSync(configPath, JSON.stringify(cloudConfig, null, 2) + "\n", "utf8");

console.log("\n[2/2] Packaging Auto-Updating Cloud Windows Desktop App (.exe)...");
const ebBin = path.join(root, "node_modules", "electron-builder", "cli.js");
const ebArgs = [ebBin, "--win", "--config", configPath, ...(dirOnly ? ["--dir"] : [])];
run(process.execPath, ebArgs);

console.log("\nCloud Desktop build complete! Check the dist-cloud-desktop/ folder.");

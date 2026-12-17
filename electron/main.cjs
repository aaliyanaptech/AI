const { app, BrowserWindow, shell, Menu, ipcMain } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");
const { captureDemoScreenshots } = require("./offscreen-capture.cjs");

const DEFAULT_PORT = 3000;
let mainWindow = null;
let serverProcess = null;
let activePort = DEFAULT_PORT;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host: "127.0.0.1" });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      socket.destroy();
      resolve(false);
    });
  });
}

function findAvailablePort(startPort) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.on("error", () => resolve(findAvailablePort(startPort + 1)));
    server.listen(startPort, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function waitForHttpReady(url, timeoutMs = 35000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return true;
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  return false;
}

function loadEnvFile(envPath) {
  const parsed = {};
  if (!fs.existsSync(envPath)) return parsed;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx < 1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    parsed[key] = val;
  }
  return parsed;
}

async function startBackendServer() {
  // Dev Mode: attach to existing localhost:3000 if already running, otherwise boot `next dev`
  if (!app.isPackaged) {
    const alreadyUp = await isPortOpen(DEFAULT_PORT);
    if (alreadyUp) {
      activePort = DEFAULT_PORT;
      return `http://localhost:${activePort}`;
    }

    activePort = DEFAULT_PORT;
    const projectRoot = path.join(__dirname, "..");
    const nextBin = path.join(projectRoot, "node_modules", "next", "dist", "bin", "next");

    serverProcess = spawn(process.execPath, [nextBin, "dev", "-p", String(activePort)], {
      cwd: projectRoot,
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: "1",
      },
      stdio: "pipe",
    });

    serverProcess.on("error", (err) => {
      console.error("[next] Failed to spawn dev server:", err);
    });
    serverProcess.stdout?.on("data", (d) => process.stdout.write(`[next] ${d}`));
    serverProcess.stderr?.on("data", (d) => process.stderr.write(`[next] ${d}`));

    const ready = await waitForHttpReady(`http://127.0.0.1:${activePort}/api/settings`, 45000);
    if (!ready) {
      throw new Error("Local Next.js dev server failed to start in time.");
    }
    return `http://localhost:${activePort}`;
  }

  // Production Packaged .exe Mode: boot embedded standalone Next.js server with PostgreSQL DATABASE_URL
  const standaloneDir = path.join(process.resourcesPath, "standalone");
  const serverJs = path.join(standaloneDir, "server.js");
  if (!fs.existsSync(serverJs)) {
    throw new Error(`Embedded Next.js server not found at ${serverJs}`);
  }

  const userDataDir = app.getPath("userData");
  fs.mkdirSync(userDataDir, { recursive: true });
  const envFilePath = path.join(userDataDir, ".env");
  const envFromUserDir = loadEnvFile(envFilePath);

  // Prisma uses PostgreSQL (Neon / Postgres). Never overwrite it with a SQLite file: URL!
  const effectiveDbUrl = (envFromUserDir.DATABASE_URL || process.env.DATABASE_URL || "").trim();
  if (!effectiveDbUrl || !/^postgres(ql)?:\/\//i.test(effectiveDbUrl)) {
    throw new Error(
      `PostgreSQL DATABASE_URL is required for the standalone desktop app.\n\nAdd DATABASE_URL="postgresql://..." to:\n${envFilePath}\n\nOr use the LeadForge AI Cloud Sync desktop app to connect directly to Vercel.`
    );
  }

  // Prefer port 3000 so OAuth Redirect URIs (http://localhost:3000/api/auth/mail/google/callback) work seamlessly
  const port3000Busy = await isPortOpen(DEFAULT_PORT);
  activePort = port3000Busy ? await findAvailablePort(3001) : DEFAULT_PORT;

  serverProcess = spawn(process.execPath, [serverJs], {
    cwd: standaloneDir,
    env: {
      ...process.env,
      ...envFromUserDir,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(activePort),
      DATABASE_URL: effectiveDbUrl,
      LEADFORGE_ENV_PATH: envFilePath,
      NEXT_PUBLIC_APP_URL: `http://localhost:${activePort}`,
    },
    stdio: "pipe",
  });

  serverProcess.on("error", (err) => {
    console.error("[server] Failed to spawn standalone server:", err);
  });
  serverProcess.stdout?.on("data", (d) => process.stdout.write(`[server] ${d}`));
  serverProcess.stderr?.on("data", (d) => process.stderr.write(`[server] ${d}`));

  const ready = await waitForHttpReady(`http://127.0.0.1:${activePort}/api/settings`, 35000);
  if (!ready) {
    throw new Error("Embedded LeadForge AI server failed to boot.");
  }

  return `http://localhost:${activePort}`;
}

function shouldOpenExternally(targetUrl, appBaseUrl) {
  try {
    const parsed = new URL(targetUrl);
    const appOrigin = new URL(appBaseUrl).origin;

    // Google/Microsoft/Yahoo block OAuth inside embedded Electron webviews (disallowed_useragent).
    if (
      parsed.pathname.startsWith("/api/auth/mail/") ||
      parsed.hostname.includes("accounts.google.com") ||
      parsed.hostname.includes("login.microsoftonline.com") ||
      parsed.hostname.includes("api.login.yahoo.com")
    ) {
      return true;
    }

    // Open external websites, live client demos, proposals, WhatsApp, and developer consoles in default system browser
    if (
      parsed.origin !== appOrigin ||
      parsed.pathname.startsWith("/demo/") ||
      parsed.pathname.startsWith("/preview/") ||
      parsed.pathname.startsWith("/proposal/")
    ) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

function buildDesktopMenu() {
  const template = [
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        { role: "toggleDevTools" },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createSplashHtml() {
  return `data:text/html;charset=utf-8,${encodeURIComponent(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><title>LeadForge AI</title></head>
<body style="margin:0;background:#0B0B0F;color:#F4F4F5;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;">
  <div style="text-align:center;">
    <div style="width:56px;height:56px;margin:0 auto 18px;border-radius:16px;background:linear-gradient(135deg,#F97316,#EA580C);display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800;color:white;box-shadow:0 0 36px rgba(249,115,22,0.45);">L</div>
    <h1 style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.02em;">LeadForge <span style="color:#F97316;">AI</span></h1>
    <p style="margin:8px 0 0;font-size:13px;color:#A1A1AA;">Starting real-time agency engine...</p>
  </div>
</body>
</html>`)}`;
}

async function createDesktopWindow() {
  buildDesktopMenu();

  const iconPath = path.join(__dirname, "..", "build", "icon.ico");
  mainWindow = new BrowserWindow({
    width: 1420,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    title: "LeadForge AI — Autonomous Agency OS",
    backgroundColor: "#0B0B0F",
    autoHideMenuBar: true,
    show: false,
    ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  await mainWindow.loadURL(createSplashHtml());

  try {
    const appUrl = await startBackendServer();

    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (shouldOpenExternally(url, appUrl)) {
        void shell.openExternal(url);
        return { action: "deny" };
      }
      return { action: "allow" };
    });

    mainWindow.webContents.on("will-navigate", (event, url) => {
      if (url.startsWith("data:")) return;
      if (shouldOpenExternally(url, appUrl)) {
        event.preventDefault();
        void shell.openExternal(url);
      }
    });

    await mainWindow.loadURL(appUrl);
  } catch (err) {
    const safeMsg = escapeHtml(err instanceof Error ? err.message : String(err));
    await mainWindow.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(
        `<body style="background:#0B0B0F;color:#FCA5A5;font-family:system-ui;padding:40px;"><h2>LeadForge AI Failed to Start</h2><pre style="white-space:pre-wrap;color:#E4E4E7;">${safeMsg}</pre></body>`
      )}`
    );
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function stopBackendServer() {
  if (serverProcess && !serverProcess.killed) {
    try {
      serverProcess.kill();
    } catch {
      // Ignore cleanup errors
    }
    serverProcess = null;
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    ipcMain.handle("leadforge:capture-demo-screenshots", async (_event, targetUrl) => {
      return captureDemoScreenshots(targetUrl, [
        `http://localhost:${activePort}`,
        `http://127.0.0.1:${activePort}`,
      ]);
    });
    void createDesktopWindow();
  });

  app.on("window-all-closed", () => {
    stopBackendServer();
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  app.on("before-quit", () => {
    stopBackendServer();
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createDesktopWindow();
    }
  });
}

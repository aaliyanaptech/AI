const { app, BrowserWindow, shell, Menu, session, dialog, ipcMain } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { captureDemoScreenshots } = require("./offscreen-capture.cjs");

const LEGACY_RAILWAY_URL = "https://ai-production-2de88a00.up.railway.app";
const DEFAULT_CLOUD_URL = "https://ai-bice-chi-26.vercel.app";
let mainWindow = null;
let activeCloudUrl = DEFAULT_CLOUD_URL;
let pendingOAuthRefresh = false;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeJsonLiteral(value) {
  return JSON.stringify(String(value ?? ""))
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function getConfigPath() {
  return path.join(app.getPath("userData"), "cloud-config.json");
}

function getActiveCloudOrigin() {
  try {
    return new URL(activeCloudUrl).origin;
  } catch {
    return new URL(DEFAULT_CLOUD_URL).origin;
  }
}

function loadCloudUrl() {
  try {
    const raw = fs.readFileSync(getConfigPath(), "utf8");
    const parsed = JSON.parse(raw);
    if (typeof parsed.cloudUrl === "string" && /^https?:\/\//i.test(parsed.cloudUrl.trim())) {
      const normalized = parsed.cloudUrl.trim().replace(/\/$/, "");
      if (normalized.toLowerCase() === LEGACY_RAILWAY_URL.toLowerCase()) {
        saveCloudUrl(DEFAULT_CLOUD_URL);
        return DEFAULT_CLOUD_URL;
      }
      return normalized;
    }
  } catch {
    // Use default Vercel Cloud production URL
  }
  return DEFAULT_CLOUD_URL;
}

function saveCloudUrl(url) {
  try {
    fs.mkdirSync(app.getPath("userData"), { recursive: true });
    fs.writeFileSync(
      getConfigPath(),
      JSON.stringify({ cloudUrl: url.trim().replace(/\/$/, "") }, null, 2),
      "utf8"
    );
  } catch {
    // Non-fatal
  }
}

function shouldOpenExternally(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    const cloudOrigin = getActiveCloudOrigin();

    // Google, Microsoft, and Yahoo block OAuth inside Electron webviews (disallowed_useragent).
    // Open OAuth flows in the user's real Chrome/Edge browser; Vercel Cloud saves tokens and syncs back live.
    if (
      parsed.pathname.startsWith("/api/auth/mail/") ||
      parsed.hostname.includes("accounts.google.com") ||
      parsed.hostname.includes("login.microsoftonline.com") ||
      parsed.hostname.includes("api.login.yahoo.com")
    ) {
      pendingOAuthRefresh = true;
      return true;
    }

    // Open external websites, live client demos, proposals, WhatsApp, and developer consoles in default browser
    if (
      parsed.origin !== cloudOrigin ||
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

function createSplashHtml(targetUrl) {
  const safeUrlHtml = escapeHtml(targetUrl);
  return `data:text/html;charset=utf-8,${encodeURIComponent(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><title>LeadForge AI Cloud</title></head>
<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0B0B0F;color:#F4F4F5;font-family:Segoe UI,system-ui,sans-serif;">
  <div style="text-align:center;max-width:420px;padding:32px;border:1px solid rgba(255,255,255,0.08);border-radius:20px;background:#14141B;">
    <div style="width:56px;height:56px;margin:0 auto 18px;border-radius:16px;background:linear-gradient(135deg,#F97316,#FB923C);display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;color:#0B0B0F;box-shadow:0 0 32px rgba(249,115,22,0.4);">L</div>
    <h1 style="margin:0 0 6px;font-size:20px;font-weight:800;letter-spacing:-0.02em;">LeadForge <span style="color:#F97316;">AI</span> <span style="font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(16,185,129,0.15);color:#34D399;vertical-align:middle;">CLOUD SYNC</span></h1>
    <p style="margin:0 0 18px;font-size:12px;color:#A1A1AA;">Connecting to live server &amp; loading latest updates...</p>
    <div style="height:4px;border-radius:999px;background:#27272A;overflow:hidden;">
      <div style="width:45%;height:100%;background:linear-gradient(90deg,#F97316,#FB923C);animation:slide 1.2s infinite ease-in-out;"></div>
    </div>
    <p style="margin:14px 0 0;font-size:11px;color:#71717A;font-family:monospace;">${safeUrlHtml}</p>
  </div>
  <style>@keyframes slide{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}</style>
</body>
</html>`)}`;
}

function createOfflineHtml(targetUrl, reason) {
  const safeReasonHtml = escapeHtml(reason || "Connection failed");
  const safeUrlJs = safeJsonLiteral(targetUrl);
  return `data:text/html;charset=utf-8,${encodeURIComponent(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><title>LeadForge AI Cloud — Reconnecting</title></head>
<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0B0B0F;color:#F4F4F5;font-family:Segoe UI,system-ui,sans-serif;">
  <div style="text-align:center;max-width:440px;padding:32px;border:1px solid rgba(249,115,22,0.28);border-radius:20px;background:#14141B;">
    <div style="width:52px;height:52px;margin:0 auto 16px;border-radius:14px;background:rgba(249,115,22,0.15);color:#FB923C;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;">!</div>
    <h2 style="margin:0 0 8px;font-size:18px;font-weight:800;">Connecting to LeadForge AI Cloud...</h2>
    <p style="margin:0 0 14px;font-size:12px;color:#A1A1AA;line-height:1.5;">
      Vercel Cloud server may be deploying a fresh update or your internet connection is offline. Retrying automatically in <span id="cd">5</span>s.
    </p>
    <p style="margin:0 0 18px;padding:8px 10px;border-radius:10px;background:#0B0B0F;font-size:11px;color:#F87171;font-family:monospace;word-break:break-word;">${safeReasonHtml}</p>
    <button id="retryBtn" style="cursor:pointer;border:0;border-radius:10px;background:#F97316;color:#fff;font-weight:700;font-size:12px;padding:10px 20px;">Retry Now</button>
  </div>
  <script>
    var target = ${safeUrlJs};
    var btn = document.getElementById('retryBtn');
    if (btn) btn.addEventListener('click', function(){ window.location.href = target; });
    var s = 5;
    setInterval(function(){
      s--;
      var el = document.getElementById('cd');
      if (el) el.textContent = String(Math.max(0, s));
      if (s <= 0) window.location.href = target;
    }, 1000);
  </script>
</body>
</html>`)}`;
}

async function loadLatestCloudApp(win, clearCache = false) {
  if (clearCache) {
    try {
      await session.defaultSession.clearCache();
    } catch {
      // Non-fatal
    }
  }
  await win.loadURL(activeCloudUrl);
}

function buildAppMenu() {
  const template = [
    {
      label: "LeadForge AI",
      submenu: [
        {
          label: "Reload",
          accelerator: "CmdOrCtrl+R",
          click: () => {
            if (mainWindow) void loadLatestCloudApp(mainWindow, false);
          },
        },
        {
          label: "Hard Refresh (Clear Cache)",
          accelerator: "CmdOrCtrl+Shift+R",
          click: () => {
            if (mainWindow) void loadLatestCloudApp(mainWindow, true);
          },
        },
        { type: "separator" },
        {
          label: "Open Pipeline",
          click: () => mainWindow?.loadURL(`${activeCloudUrl}/`),
        },
        {
          label: "Open Mailboxes",
          click: () => mainWindow?.loadURL(`${activeCloudUrl}/mail`),
        },
        {
          label: "Open Settings",
          click: () => mainWindow?.loadURL(`${activeCloudUrl}/settings`),
        },
        { type: "separator" },
        {
          label: "Open in Web Browser",
          click: () => shell.openExternal(activeCloudUrl),
        },
        {
          label: "Reset to Default Vercel Cloud URL",
          click: () => {
            activeCloudUrl = DEFAULT_CLOUD_URL;
            saveCloudUrl(activeCloudUrl);
            if (mainWindow) void loadLatestCloudApp(mainWindow, true);
          },
        },
        { type: "separator" },
        { role: "quit" },
      ],
    },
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

async function createMainWindow() {
  activeCloudUrl = loadCloudUrl();
  const iconPath = path.join(__dirname, "..", "build", "icon.ico");

  mainWindow = new BrowserWindow({
    width: 1420,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: "#0B0B0F",
    title: "LeadForge AI — Cloud Auto-Sync",
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  buildAppMenu();
  await mainWindow.loadURL(createSplashHtml(activeCloudUrl));

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (shouldOpenExternally(url)) {
      void shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("data:")) return;
    if (shouldOpenExternally(url)) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });

  mainWindow.webContents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      // Ignore subframe/iframe failures (e.g. website preview iframe) so they never nuke the main window
      if (!isMainFrame || errorCode === -3 || validatedURL.startsWith("data:")) return;
      if (mainWindow && !mainWindow.isDestroyed()) {
        void mainWindow.loadURL(
          createOfflineHtml(activeCloudUrl, `${errorDescription} (${errorCode})`)
        );
      }
    }
  );

  mainWindow.on("focus", () => {
    if (pendingOAuthRefresh && mainWindow && !mainWindow.isDestroyed()) {
      pendingOAuthRefresh = false;
      mainWindow.webContents.reload();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  try {
    await loadLatestCloudApp(mainWindow, false);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await mainWindow.loadURL(createOfflineHtml(activeCloudUrl, msg));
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
      return captureDemoScreenshots(targetUrl, [getActiveCloudOrigin()]);
    });
    createMainWindow().catch((err) => {
      dialog.showErrorBox(
        "LeadForge AI Cloud Startup Error",
        err instanceof Error ? err.message : String(err)
      );
      app.quit();
    });
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createMainWindow();
    }
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}

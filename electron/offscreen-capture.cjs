const { BrowserWindow } = require("electron");

/**
 * Renders a live LeadForge demo page inside a hidden offscreen Chromium window
 * and captures compact Desktop (1280x800) + Mobile (390x844) JPEG screenshots
 * for Gemini Multimodal Vision QA Critique (100% local & free!).
 */
async function captureDemoScreenshots(targetUrl, allowedOrigins = []) {
  let parsed;
  try {
    parsed = new URL(String(targetUrl || ""));
  } catch {
    throw new Error("Invalid demo URL for visual capture");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP/HTTPS demo URLs can be captured");
  }
  if (
    Array.isArray(allowedOrigins) &&
    allowedOrigins.length > 0 &&
    !allowedOrigins.includes(parsed.origin)
  ) {
    throw new Error("Screenshot capture is restricted to the active LeadForge app origin");
  }
  if (!parsed.pathname.startsWith("/demo/") && !parsed.pathname.startsWith("/preview/")) {
    throw new Error("Only /demo/ or /preview/ pages can be captured");
  }

  parsed.searchParams.set("preview", "1");
  parsed.searchParams.set("fresh", "1");

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    show: false,
    backgroundColor: "#0B0B0F",
    webPreferences: {
      offscreen: true,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  try {
    await win.loadURL(parsed.toString());
    // Wait for Tailwind CDN + Google Fonts + entrance animations to settle
    await new Promise((r) => setTimeout(r, 1400));

    const desktopImg = await win.webContents.capturePage({ x: 0, y: 0, width: 1280, height: 800 });
    const desktopScreenshotBase64 = desktopImg.toJPEG(74).toString("base64");

    win.setContentSize(390, 844);
    await new Promise((r) => setTimeout(r, 650));

    const mobileImg = await win.webContents.capturePage({ x: 0, y: 0, width: 390, height: 844 });
    const mobileScreenshotBase64 = mobileImg.toJPEG(74).toString("base64");

    return {
      desktopScreenshotBase64,
      mobileScreenshotBase64,
    };
  } finally {
    if (!win.isDestroyed()) {
      win.destroy();
    }
  }
}

module.exports = { captureDemoScreenshots };

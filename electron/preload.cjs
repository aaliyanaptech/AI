const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("leadforgeDesktop", {
  isDesktop: true,
  platform: process.platform,
  /**
   * Silently renders a live LeadForge demo URL inside Electron's built-in offscreen Chromium
   * at Desktop (1280x800) & Mobile (390x844) and returns compact JPEG base64 screenshots
   * for Gemini Vision Visual QA Critique.
   */
  captureDemoScreenshots: (targetUrl) =>
    ipcRenderer.invoke("leadforge:capture-demo-screenshots", String(targetUrl || "")),
});

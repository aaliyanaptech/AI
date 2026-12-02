const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("leadforgeDesktop", {
  isDesktop: true,
  platform: process.platform,
});

// Preload: the ONLY bridge between the game (renderer) and the desktop shell.
// contextIsolation is on and nodeIntegration is off, so the page gets exactly
// the functions below - plain data in, plain data out, no Node, no ipcRenderer.

const { contextBridge, ipcRenderer } = require("electron");

const hostListeners = new Set();
ipcRenderer.on("lan:hosts", (_event, hosts) => {
  for (const listener of hostListeners) {
    try {
      listener(hosts);
    } catch (error) {
      console.error("[desktop] lan host listener threw", error);
    }
  }
});

contextBridge.exposeInMainWorld("desktop", {
  isDesktop: true,
  platform: process.platform,
  voice: {
    /** Speak a short Vietnamese line in the school's voice. -> MP3 bytes (Uint8Array) or null. */
    synth: (text, lang) => ipcRenderer.invoke("voice:synth", { text: String(text ?? ""), lang: String(lang ?? "") }),
  },
  lan: {
    /** Start the relay on this machine. -> { port, url, addresses, computerName, advertised } */
    startHost: () => ipcRenderer.invoke("lan:startHost"),
    /** Advertise the open room on the local network. */
    announce: (room) => ipcRenderer.invoke("lan:announce", { name: String(room?.name ?? ""), code: String(room?.code ?? "") }),
    /** Stop advertising; the relay (and a running game) stays up. */
    unannounce: () => ipcRenderer.invoke("lan:unannounce"),
    /** Stop advertising and shut the relay down. */
    stopHost: () => ipcRenderer.invoke("lan:stopHost"),
    /** Begin live discovery. -> current host list; later changes via onHosts. */
    startBrowse: () => ipcRenderer.invoke("lan:startBrowse"),
    stopBrowse: () => ipcRenderer.invoke("lan:stopBrowse"),
    /** Subscribe to discovery updates. Returns an unsubscribe function. */
    onHosts: (listener) => {
      if (typeof listener !== "function") return () => {};
      hostListeners.add(listener);
      return () => hostListeners.delete(listener);
    },
    /** Ask "IP[:port]" for its open room. -> { ok, url, code, name, ... } */
    probe: (address) => ipcRenderer.invoke("lan:probe", String(address ?? "")),
    /**
     * Is the OS letting this app use the local network?
     * -> { localNetwork: "ok" | "blocked" | "offline" | "unknown" }
     */
    checkLocalNetwork: () => ipcRenderer.invoke("lan:checkLocalNetwork"),
  },
});

// Desktop wrapper: in production it serves the built renderer from an app://
// scheme (ES modules need a real origin) and grants Web MIDI permission so the
// controller can connect. In development it loads the Vite dev server for hot reload.
import { app, BrowserWindow, protocol, session, net, shell } from "electron";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Compiled to dist/electron/main.js, so the built renderer sits next to it in dist/web.
const ROOT = path.join(__dirname, "..", "web");
const APP_ORIGIN = "app://trainer";
// Only an unpackaged (development) run may load a dev server. A packaged app ignores
// the variable, so it can't be pointed at another site that would inherit MIDI access.
// `electron . --dev` uses the default Vite dev server; PAD_COACH_DEV_URL overrides it.
const DEV_SERVER_URL = app.isPackaged
  ? undefined
  : (process.env.PAD_COACH_DEV_URL ??
    (process.argv.includes("--dev") ? "http://localhost:5173" : undefined));

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

// One window: launching again focuses the running app.
const isPrimary = app.requestSingleInstanceLock();
if (!isPrimary) app.quit();

function isOwnUrl(url: string): boolean {
  return (
    url.startsWith(APP_ORIGIN + "/") ||
    (!!DEV_SERVER_URL && url.startsWith(DEV_SERVER_URL))
  );
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#0d0f12",
    title: "Pad Coach",
    icon: path.join(ROOT, "icons", "icon-512.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  if (DEV_SERVER_URL) void win.loadURL(DEV_SERVER_URL);
  else void win.loadURL(`${APP_ORIGIN}/index.html`);

  // Links open in the system browser (web links only); the window never navigates away.
  const openExternal = (url: string): void => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
  };
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!isOwnUrl(url)) {
      e.preventDefault();
      openExternal(url);
    }
  });
}

app.on("second-instance", () => {
  const win = BrowserWindow.getAllWindows()[0];
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

void app.whenReady().then(() => {
  if (!isPrimary) return;
  protocol.handle("app", async (req) => {
    const { pathname } = new URL(req.url);
    const file = path.normalize(path.join(ROOT, decodeURIComponent(pathname)));
    // Compare with a trailing separator so sibling folders (dist/electron, or a
    // hypothetical dist/web-old) don't match.
    if (!file.startsWith(ROOT + path.sep))
      return new Response("Not found", { status: 404 });
    try {
      return await net.fetch(pathToFileURL(file).toString());
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });

  // Web MIDI is the only permission the app needs, and only for its own pages. The app
  // never requests SysEx, but some Electron versions report a plain MIDI request as
  // 'midiSysex', so both are allowed; the origin check is what keeps other sites out.
  const MIDI_PERMS = new Set(["midi", "midiSysex"]);
  const allowed = (perm: string, url: string): boolean =>
    MIDI_PERMS.has(perm) && isOwnUrl(url);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) =>
    cb(allowed(perm, wc.getURL())),
  );
  session.defaultSession.setPermissionCheckHandler((_wc, perm, origin) =>
    allowed(perm, origin.endsWith("/") ? origin : origin + "/"),
  );

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

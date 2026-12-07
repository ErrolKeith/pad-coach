// `yarn dev:desktop`: run Electron against the Vite dev server (hot reload).
// Reuses a dev server already running on the fixed port (`yarn dev` in another
// terminal); otherwise starts one here and stops it when the Electron window closes.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { createServer } from "vite";

const DEV_URL = "http://localhost:5173/";

async function isServing(url) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(1000) });
    return true;
  } catch {
    return false;
  }
}

let server;
if (await isServing(DEV_URL)) {
  console.log(`Using the dev server already running at ${DEV_URL}`);
} else {
  server = await createServer();
  await server.listen();
  server.printUrls();
}

// The electron package's main export is the path to the Electron binary.
const electron = createRequire(import.meta.url)("electron");
const child = spawn(electron, [".", "--dev"], { stdio: "inherit" });

const stop = async (code) => {
  await server?.close();
  process.exit(code ?? 0);
};
child.on("exit", (code) => void stop(code));
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => child.kill(sig));
}

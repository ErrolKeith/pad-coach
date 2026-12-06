/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface Window {
  // Safari / older WebKit prefix for the Web Audio API.
  webkitAudioContext?: typeof AudioContext;
  // Debug/test handle exposed by app.ts in development builds.
  __padCoach?: Record<string, unknown>;
}

// package.json version, injected by vite.config.ts.
declare const __APP_VERSION__: string;

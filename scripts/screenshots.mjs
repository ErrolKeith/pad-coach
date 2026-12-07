// Captures the README images from the production build (dist/web) in headless Chromium:
//
//   docs/demo.gif               a beat programmed in Step mode, then played back
//   docs/screenshot-lessons.png a guided lesson in progress
//   docs/screenshot-quiz.png    a quiz question
//   docs/screenshot-cheat.png   the cheat sheet
//
// Run `yarn screenshots` (it builds first), then commit the files in docs/.

import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import gifenc from "gifenc"; // CommonJS: no named exports
import { PNG } from "pngjs";
import { preview } from "vite";

const { GIFEncoder, applyPalette, quantize } = gifenc;

const root = new URL("../", import.meta.url);
const out = (name) => new URL(`docs/${name}`, root);
mkdirSync(out(""), { recursive: true });

const VIEWPORT = { width: 1280, height: 800 };
// The GIF is drawn at half the capture size to keep the file small.
const GIF_SCALE = 0.5;

const server = await preview({
  root: new URL(".", root).pathname,
  preview: { port: 4174, strictPort: true, open: false },
  logLevel: "warn",
});
const url = server.resolvedUrls?.local[0];
if (!url) throw new Error("screenshots: vite preview did not report a URL");

const browser = await chromium.launch({
  args: ["--autoplay-policy=no-user-gesture-required"],
});

async function openApp() {
  const page = await browser.newPage({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    colorScheme: "dark",
  });
  await page.goto(url);
  await page.locator(".pad").first().waitFor();
  return page;
}

const pause = (page, ms) => page.waitForTimeout(ms);

async function press(page, key, after = 140) {
  await page.keyboard.press(key);
  await pause(page, after);
}

// Hold a button key while pressing a pad key, as on the hardware.
async function chord(page, holdKey, key, after = 250) {
  await page.keyboard.down(holdKey);
  await page.keyboard.press(key);
  await page.keyboard.up(holdKey);
  await pause(page, after);
}

// Pad keys in pad order 1–16; in Step mode pad n is step n.
const PAD_KEYS = "zxcvasdfqwer1234".split("");
const steps = (...ns) => ns.map((n) => PAD_KEYS[n - 1]);

async function demo(page) {
  await pause(page, 600);
  await press(page, "h", 400); // STEP mode; Kick (pad 1) is selected
  for (const k of steps(1, 4, 9, 11)) await press(page, k);
  await pause(page, 300);
  await chord(page, "k", PAD_KEYS[1]); // SELECT + pad 2: Snare
  for (const k of steps(5, 13)) await press(page, k);
  await pause(page, 300);
  await chord(page, "k", PAD_KEYS[4]); // SELECT + pad 5: Closed Hat
  for (const k of steps(1, 3, 5, 7, 9, 11, 13, 15)) await press(page, k, 90);
  await pause(page, 400);
  await press(page, "Space", 4200); // PLAY: the playhead runs across the steps
  await press(page, "o", 600); // STOP
}

// Screenshots the controller as fast as the browser allows while `script` runs,
// keeping each frame's time so the GIF plays back at real speed.
async function record(page, script) {
  const box = await page.locator("#device").boundingBox();
  if (!box) throw new Error("screenshots: #device is not visible");
  const m = 12; // margin around the controller
  const clip = {
    x: box.x - m,
    y: box.y - m,
    width: box.width + 2 * m,
    height: box.height + 2 * m,
  };
  const frames = [];
  let done = false;
  const grab = (async () => {
    while (!done) {
      const png = await page.screenshot({ clip, scale: "css" });
      frames.push({ png, at: Date.now() });
    }
  })();
  await script(page);
  done = true;
  await grab;
  return frames;
}

// Nearest-neighbour would alias the pad borders; average each 2x2 block instead.
function downscale({ width, height, data }, scale) {
  const step = Math.round(1 / scale);
  const w = Math.floor(width / step);
  const h = Math.floor(height / step);
  const outData = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let dy = 0; dy < step; dy++)
          for (let dx = 0; dx < step; dx++)
            sum += data[((y * step + dy) * width + x * step + dx) * 4 + c];
        outData[(y * w + x) * 4 + c] = sum / (step * step);
      }
    }
  }
  return { width: w, height: h, data: outData };
}

function encodeGif(frames) {
  const gif = GIFEncoder();
  frames.forEach(({ png, at }, i) => {
    const img = downscale(PNG.sync.read(png), GIF_SCALE);
    const next = frames[i + 1]?.at ?? at + 1500; // hold the last frame
    const palette = quantize(img.data, 256);
    gif.writeFrame(applyPalette(img.data, palette), img.width, img.height, {
      palette,
      delay: Math.max(20, next - at),
      repeat: 0,
    });
  });
  gif.finish();
  return gif.bytes();
}

try {
  {
    const page = await openApp();
    const gif = encodeGif(await record(page, demo));
    writeFileSync(out("demo.gif"), gif);
    console.log(`docs/demo.gif  ${(gif.length / 1e6).toFixed(1)} MB`);
    await page.close();
  }

  const shot = async (name, setup) => {
    const page = await openApp();
    await setup(page);
    await pause(page, 300);
    await page.screenshot({ path: out(name).pathname });
    console.log(`docs/${name}`);
    await page.close();
  };

  await shot("screenshot-lessons.png", async (page) => {
    await page.locator(".lesson-item").first().click();
    await press(page, "z");
  });
  await shot("screenshot-quiz.png", async (page) => {
    await page.locator('[data-tab="quiz"]').click();
    await page.locator("#qStart").click();
  });
  await shot("screenshot-cheat.png", async (page) => {
    await page.locator('[data-tab="cheat"]').click();
  });
} finally {
  await browser.close();
  await server.close();
}

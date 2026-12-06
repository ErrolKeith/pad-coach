// Renders every app icon PNG from the single source, public/icons/icon.svg.
// Run `yarn icons` after changing the SVG, then commit the PNGs.
//
//   public/icons/icon-192.png, icon-512.png    web app icons (rounded, as drawn)
//   public/icons/icon-maskable-512.png         Android: full-bleed, art inside the safe zone
//   public/icons/apple-touch-icon.png          iOS home screen: full-bleed (iOS rounds it)
//   resources/icon.png                         desktop app (1024, macOS-style margin)

import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";

const root = new URL("../", import.meta.url);
const source = readFileSync(new URL("public/icons/icon.svg", root), "utf8");

// The icon's own background colour, used to fill full-bleed variants.
const background = /<rect[^>]*width="512"[^>]*fill="(#[0-9a-f]{3,8})"/i.exec(
  source,
)?.[1];
if (!background)
  throw new Error("icons: could not find the background rect in icon.svg");
const inner = source
  .replace(/^[\s\S]*?<svg[^>]*>/, "")
  .replace(/<\/svg>\s*$/, "");

// Place the 512-unit icon at `scale` of a `size` canvas, centred, optionally on a
// full-bleed background square.
function compose(size, scale, fullBleed) {
  const s = size * scale;
  const o = (size - s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${fullBleed ? `<rect width="${size}" height="${size}" fill="${background}"/>` : ""}
  <svg x="${o}" y="${o}" width="${s}" height="${s}" viewBox="0 0 512 512">${inner}</svg>
</svg>`;
}

function render(svg, size, path) {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: size } })
    .render()
    .asPng();
  writeFileSync(new URL(path, root), png);
  console.log(`${path} (${size}×${size})`);
}

render(source, 192, "public/icons/icon-192.png");
render(source, 512, "public/icons/icon-512.png");
// Maskable safe zone is a centred circle of radius 40% of the size; at 80% scale the
// artwork's farthest corner sits at about 37%.
render(compose(512, 0.8, true), 512, "public/icons/icon-maskable-512.png");
render(compose(180, 0.9, true), 180, "public/icons/apple-touch-icon.png");
// macOS app icons: an 824-unit body on a 1024 canvas (Apple's icon grid).
render(compose(1024, 824 / 1024, false), 1024, "resources/icon.png");

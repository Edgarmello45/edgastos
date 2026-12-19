import { cp, mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const webDir = new URL("../www/", import.meta.url);
await mkdir(webDir, { recursive: true });

for (const entry of ["index.html", "manifest.webmanifest", "service-worker.js"]) {
  await cp(new URL("../" + entry, import.meta.url), new URL(entry, webDir));
}
for (const dir of ["css", "js", "assets"]) {
  await cp(new URL("../" + dir, import.meta.url), new URL(dir, webDir), { recursive: true });
}

// Use the exact launcher artwork approved and registered by CUVI.
// The approved SVG embeds a WebP data URI; older preparation only accepted PNG.
const iconSvgPath = fileURLToPath(new URL("../assets/app-icon.svg", import.meta.url));
const iconSvg = await readFile(iconSvgPath, "utf8");
const embeddedImage = iconSvg.match(/data:image\/(?:png|webp|jpeg);base64,([A-Za-z0-9+/=]+)/i);
if (!embeddedImage) {
  throw new Error("CUVI-approved launcher artwork not found in assets/app-icon.svg");
}
const artwork = Buffer.from(embeddedImage[1], "base64");
if (artwork.length < 1000) throw new Error("CUVI-approved artwork is unexpectedly small");

const sourceMetadata = await sharp(artwork).metadata();
if (!sourceMetadata.width || !sourceMetadata.height || sourceMetadata.width < 256 || sourceMetadata.height < 256) {
  throw new Error("CUVI-approved artwork has invalid or insufficient dimensions");
}

const assetPath = (name) => fileURLToPath(new URL("../assets/" + name, import.meta.url));
const resizedArtwork = await sharp(artwork)
  .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: false })
  .png()
  .toBuffer();

// Legacy launcher icon: preserve the approved artwork on a square canvas.
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: "#ffffff" }
})
  .composite([{ input: resizedArtwork, gravity: "centre" }])
  .png()
  .toFile(assetPath("icon-only.png"));

// Adaptive foreground: transparent outside the centered approved artwork.
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } }
})
  .composite([{ input: resizedArtwork, gravity: "centre" }])
  .png()
  .toFile(assetPath("icon-foreground.png"));

// Adaptive background remains a separate opaque layer.
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: "#ffffff" }
})
  .png()
  .toFile(assetPath("icon-background.png"));

// Splash source meets Capacitor's documented minimum size.
const splashArtwork = await sharp(artwork)
  .resize({ width: 1250, height: 1250, fit: "inside" })
  .png()
  .toBuffer();
await sharp({
  create: { width: 2732, height: 2732, channels: 4, background: "#ffffff" }
})
  .composite([{ input: splashArtwork, gravity: "centre" }])
  .png()
  .toFile(assetPath("splash.png"));

const checks = await Promise.all(
  ["icon-only.png", "icon-foreground.png", "icon-background.png", "splash.png"].map(async (name) => ({
    name,
    ...(await sharp(assetPath(name)).metadata())
  }))
);
for (const item of checks) {
  if (!item.width || !item.height || item.width !== item.height) {
    throw new Error(`Invalid square Android artwork: ${item.name}`);
  }
}
const foreground = checks.find((item) => item.name === "icon-foreground.png");
if (!foreground.hasAlpha) throw new Error("Adaptive foreground lost its alpha channel");

const foregroundPixels = await sharp(assetPath("icon-foreground.png"))
  .raw()
  .toBuffer({ resolveWithObject: true });
if (foregroundPixels.info.channels !== 4 || foregroundPixels.data[3] !== 0) {
  throw new Error("Adaptive foreground corner must remain transparent");
}
const background = await sharp(assetPath("icon-background.png")).metadata();
if (!background.hasAlpha) throw new Error("Adaptive background must preserve an alpha-capable PNG channel");

console.log("CUVI-approved Android artwork generated and validated: legacy icon, transparent adaptive foreground, separate background, and splash.");

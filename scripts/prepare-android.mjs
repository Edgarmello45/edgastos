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

// The approved brand PNG is embedded in app-icon.svg. Decode it instead of
// asking Android tooling to rasterize an SVG with a nested image reference.
const iconSvgPath = fileURLToPath(new URL("../assets/app-icon.svg", import.meta.url));
const iconSvg = await readFile(iconSvgPath, "utf8");
const embeddedPng = iconSvg.match(/data:image\\/png;base64,([A-Za-z0-9+/=]+)/);
if (!embeddedPng) throw new Error("Approved EdGastos PNG artwork not found in assets/app-icon.svg");
const logo = Buffer.from(embeddedPng[1], "base64");
if (logo.length < 1000) throw new Error("Embedded EdGastos artwork is unexpectedly small");

const assetsDir = fileURLToPath(new URL("../assets/", import.meta.url));
const path = (name) => fileURLToPath(new URL("../assets/" + name, import.meta.url));

const resizedForeground = await sharp(logo)
  .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: false })
  .png()
  .toBuffer();

// Legacy/iOS icon: complete approved artwork on a white square canvas.
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: "#ffffff" }
})
  .composite([{ input: resizedForeground, gravity: "centre" }])
  .png()
  .toFile(path("icon-only.png"));

// Android adaptive foreground MUST be transparent around the logo. Keep the
// artwork inside the central safe area so launcher masks cannot crop it.
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } }
})
  .composite([{ input: resizedForeground, gravity: "centre" }])
  .png()
  .toFile(path("icon-foreground.png"));

// Separate opaque background layer required by Capacitor's adaptive icon generator.
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: "#ffffff" }
})
  .png()
  .toFile(path("icon-background.png"));

// Splash source meets Capacitor's documented minimum size.
const splashLogo = await sharp(logo)
  .resize({ width: 1250, height: 1250, fit: "inside" })
  .png()
  .toBuffer();
await sharp({
  create: { width: 2732, height: 2732, channels: 4, background: "#ffffff" }
})
  .composite([{ input: splashLogo, gravity: "centre" }])
  .png()
  .toFile(path("splash.png"));

const checks = await Promise.all(
  ["icon-only.png", "icon-foreground.png", "icon-background.png", "splash.png"].map(async (name) => ({
    name,
    ...(await sharp(path(name)).metadata())
  }))
);
for (const item of checks) {
  if (!item.width || !item.height || item.width !== item.height) {
    throw new Error(`Invalid square Android artwork: ${item.name}`);
  }
}
const foreground = checks.find((item) => item.name === "icon-foreground.png");
if (!foreground.hasAlpha) throw new Error("Adaptive foreground lost its alpha channel");
console.log("Android artwork generated: legacy icon, transparent adaptive foreground, white adaptive background, and 2732px splash.");

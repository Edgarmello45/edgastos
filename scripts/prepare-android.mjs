import { cp, mkdir } from "node:fs/promises";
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

// Capacitor Assets reads assets/icon.png and assets/splash.png.
// Both are rendered from the approved EdGastos source artwork.
const iconPath = fileURLToPath(new URL("../assets/app-icon.svg", import.meta.url));
const iconOutput = fileURLToPath(new URL("../assets/icon.png", import.meta.url));
const iconOnlyOutput = fileURLToPath(new URL("../assets/icon-only.png", import.meta.url));
const splashOutput = fileURLToPath(new URL("../assets/splash.png", import.meta.url));

const renderIcon = (outputPath) => sharp(iconPath)
  .resize(1024, 1024, { fit: "contain", background: "#ffffff" })
  .png()
  .toFile(outputPath);

await Promise.all([
  renderIcon(iconOutput),
  renderIcon(iconOnlyOutput),
  renderIcon(splashOutput),
]);

console.log("Android web bundle and native launcher artwork prepared from the EdGastos source icon.");

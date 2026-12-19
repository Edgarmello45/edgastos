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

// Render native launcher source from the approved icon SVG without changing it.
const iconPath = fileURLToPath(new URL("../assets/app-icon.svg", import.meta.url));
const iconOutput = fileURLToPath(new URL("../assets/icon-only.png", import.meta.url));
const splashOutput = fileURLToPath(new URL("../assets/splash.png", import.meta.url));

await sharp(iconPath).resize(1024, 1024, { fit: "contain", background: "#ffffff" })
  .png().toFile(iconOutput);
await sharp(iconPath).resize(1024, 1024, { fit: "contain", background: "#ffffff" })
  .png().toFile(splashOutput);

console.log("Android web bundle prepared from the current EdGastos web app.");

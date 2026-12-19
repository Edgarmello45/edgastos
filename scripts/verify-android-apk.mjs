import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const apk = "android/app/build/outputs/apk/debug/app-debug.apk";
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!sdk) throw new Error("Android SDK path is unavailable; cannot inspect the APK package.");

const buildTools = readdirSync(join(sdk, "build-tools")).sort((a, b) =>
  a.localeCompare(b, undefined, { numeric: true })
);
if (!buildTools.length) throw new Error("Android build-tools not found.");
const aapt = join(sdk, "build-tools", buildTools.at(-1), "aapt");

const badging = execFileSync(aapt, ["dump", "badging", apk], { encoding: "utf8" });
if (!/^package: name='com\\.edgastos\\.app'/m.test(badging)) {
  throw new Error("APK package ID does not match com.edgastos.app.");
}
const iconMatch = badging.match(/^application-icon(?:-\\d+)?:'([^']+)'/m);
if (!iconMatch) throw new Error("Android manifest has no resolvable application launcher icon.");

const entries = execFileSync("unzip", ["-Z1", apk], { encoding: "utf8" })
  .split(/\\r?\\n/).filter(Boolean);
const iconPath = iconMatch[1];
if (!entries.includes(iconPath)) throw new Error(`Manifest icon resource is missing from APK: ${iconPath}`);

const rasterCandidates = entries.filter((p) => /res\\/mipmap-[^/]+\\/ic_launcher\\.png$/.test(p));
if (!rasterCandidates.length) throw new Error("No raster launcher icon resources were packaged.");
const selected = rasterCandidates.find((p) => /xxxhdpi/.test(p)) || rasterCandidates.at(-1);
const imageBytes = execFileSync("unzip", ["-p", apk, selected]);
const metadata = await sharp(imageBytes).metadata();
const stats = await sharp(imageBytes).stats();
const variation = stats.channels.slice(0, 3).reduce((sum, c) => sum + c.stdev, 0) / 3;
if (!metadata.width || metadata.width !== metadata.height || variation < 8) {
  throw new Error(`Launcher icon appears blank/invalid (${selected}; RGB deviation ${variation.toFixed(2)}).`);
}

const adaptiveXml = entries.some((p) => /res\\/mipmap-anydpi-v26\\/ic_launcher\\.xml$/.test(p));
const foreground = entries.some((p) => /res\\/mipmap-[^/]+\\/ic_launcher_foreground\\.png$/.test(p));
const background = entries.some((p) => /res\\/mipmap-[^/]+\\/ic_launcher_background\\.png$/.test(p));
if (!adaptiveXml || !foreground || !background) {
  throw new Error("Adaptive launcher icon is incomplete in the APK (XML/foreground/background).");
}

console.log("APK ICON AUDIT PASSED");
console.log(`Package: com.edgastos.app | Manifest icon: ${iconPath}`);
console.log(`Raster checked: ${selected} | ${metadata.width}x${metadata.height} | RGB deviation: ${variation.toFixed(2)}`);
console.log("Adaptive icon XML, foreground, and background are packaged.");

// Turns your own game recording into a sharp clip for the app. Needs ffmpeg.
//   node make-clip.mjs <recording> <smoke id> [start second] [end second]
import { spawnSync } from "node:child_process";
import { existsSync, renameSync, rmSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [recording, id, from = "0", to] = process.argv.slice(2);
const fail = (message) => { console.error(message); process.exit(1); };

if (!recording || !id) fail("Use: node make-clip.mjs <recording> <smoke id> [start second] [end second]");
if (!/^[a-z0-9-]+$/.test(id)) fail(`"${id}" is not a smoke id. Use the id from public/smokes.js, like "window".`);
if (!existsSync(recording)) fail(`Can't find ${recording}`);
const start = Number(from), end = to === undefined ? Infinity : Number(to);
if (!(start >= 0) || !(end > start)) fail("Start and end are in seconds, and the end must come after the start.");

const out = fileURLToPath(new URL(`./public/clips/${id}.mp4`, import.meta.url));
const temp = `${out}.part`;
const { status, error } = spawnSync("ffmpeg", [
  "-v", "error", "-stats", "-y",
  "-ss", String(start), ...(to === undefined ? [] : ["-t", String(end - start)]), "-i", recording,
  // Cut the sides off a sideways recording: the crosshair stays in the middle, and a phone never shows them.
  // Never enlarge, because that only makes the file bigger. fps is a limit, so slower recordings stay as they are.
  "-vf", "crop='trunc(min(iw,ih)/2)*2':'trunc(ih/2)*2',scale=-2:'min(ih,2160)',format=yuv420p", "-fpsmax", "60",
  // A keyframe every 15 frames lets each step jump back to its start without a pause.
  "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-g", "15",
  "-an", "-movflags", "+faststart", "-f", "mp4", temp,
], { stdio: "inherit" });

if (error || status) {
  rmSync(temp, { force: true });
  fail(error?.code === "ENOENT" ? "ffmpeg is not installed. On a Mac: brew install ffmpeg" : "ffmpeg could not make the clip.");
}
renameSync(temp, out);
console.log(`Saved public/clips/${id}.mp4 (${(statSync(out).size / 1e6).toFixed(1)} MB)`);

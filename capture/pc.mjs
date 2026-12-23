// Films the smokes in CS2 on a Windows PC and turns them into clips. PC-GUIDE.md explains how to use it.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { SPAWN_SMOKES } from "./spawns.mjs";

const here = dirname(fileURLToPath(import.meta.url)), project = dirname(here);
const SPOTS = join(here, "spots.json"), RAW = join(here, "raw"), BACKUP = join(here, "backup"), SMOKES_JS = join(project, "public", "smokes.js");
const VIEWS = { stand: "F6", aim: "F7", land: "F8" };
// Smokes thrown from the same place come right after each other.
const ORDER = ["window", "connector", "short", "stairs", "jungle", "stairs-ramp", "jungle-ramp", "ct", "market-window", "market-door"];

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const stop = (message) => { throw new Error(message); };
const readSmokes = (text = readFileSync(SMOKES_JS, "utf8")) => new Function(`${text}\nreturn SMOKES;`)();
const rank = (s) => (ORDER.indexOf(s.id) + 1 || ORDER.length + 1);
const isSpawn = (s) => SPAWN_SMOKES.some((o) => o.id === s.id);
const smokes = [...readSmokes().filter((s) => !isSpawn(s)).sort((a, b) => rank(a) - rank(b)), ...SPAWN_SMOKES];
const readSpots = () => (existsSync(SPOTS) ? JSON.parse(readFileSync(SPOTS, "utf8")) : {});
// Spawn smokes come with a stand and aim view and borrow a landing view. A view you save yourself always wins.
const viewsOf = (s, all) => ({ ...s.views, ...(s.land && all[s.land]?.land && { land: all[s.land].land }), ...all[s.id] });
// Where a lineup comes from. Once you save your own aim for it, it is yours.
const sourceOf = (s, all) => (s.source && !all[s.id]?.aim ? s.source : null);
const missing = (s, all) => Object.keys(VIEWS).filter((v) => !viewsOf(s, all)[v]);

// --- Finding Steam and CS2 ---
function steamDir() {
  if (process.env.STEAM_DIR) return process.env.STEAM_DIR;
  const out = spawnSync("reg", ["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"], { encoding: "utf8" }).stdout || "";
  return /SteamPath\s+REG_SZ\s+(.+)/.exec(out)?.[1].trim() || stop("Can't find Steam. Set STEAM_DIR to its folder.");
}

function gameDir() {
  if (process.env.CS2_DIR) return process.env.CS2_DIR;
  const steam = steamDir(), list = join(steam, "steamapps", "libraryfolders.vdf");
  const paths = existsSync(list) ? [...readFileSync(list, "utf8").matchAll(/"path"\s+"(.+?)"/g)].map((m) => m[1].replaceAll("\\\\", "\\")) : [];
  return [steam, ...paths].map((p) => join(p, "steamapps", "common", "Counter-Strike Global Offensive", "game", "csgo")).find((p) => existsSync(p))
    || stop("Can't find CS2. Set CS2_DIR to its game\\csgo folder.");
}

const cfgDir = () => join(gameDir(), "cfg", "cs2-learn");
const writeCfg = (name, lines) => writeFileSync(join(cfgDir(), `${name}.cfg`), `${lines.join("\n")}\n`);

const goTo = ([x, y, z, pitch, yaw, roll]) => [`setpos_exact ${x} ${y} ${z}`, `setang_exact ${pitch} ${yaw} ${roll}`];

// --- install: put the config files in CS2 ---
const MATCH = [
  "sv_cheats 1", "bot_quota 0", "bot_kick", "mp_autoteambalance 0", "mp_limitteams 0", "mp_warmup_end", "mp_freezetime 0",
  "mp_roundtime 60", "mp_roundtime_defuse 60", "mp_ignore_round_win_conditions 1", "mp_buy_anywhere 1", "mp_buytime 9999",
  "sv_infinite_ammo 1", "jointeam 2", "mp_restartgame 1",
];

function install() {
  // CS2 remembers key binds, so keep a copy of the ones you have now. Never replace that first copy.
  const users = join(steamDir(), "userdata");
  for (const user of existsSync(users) ? readdirSync(users) : []) {
    const from = join(users, user, "730", "local", "cfg"), to = join(BACKUP, user);
    if (existsSync(from) && !existsSync(to)) cpSync(from, to, { recursive: true });
  }
  mkdirSync(cfgDir(), { recursive: true });
  const bind = (key, name) => `bind "${key}" "exec cs2-learn/${name}"`;
  writeCfg("keys", ['bind "F5" "noclip"', ...Object.entries(VIEWS).map(([view, key]) => bind(key, `save-${view}`)), bind("F9", `spot-${smokes[0].id}`), bind("F11", "run")]);
  writeCfg("off", ["F5", "F6", "F7", "F8", "F9", "F11"].map((key) => `unbind "${key}"`));
  writeCfg("run", MATCH);
  for (const view of Object.keys(VIEWS)) writeCfg(`save-${view}`, [`echo CS2LEARN view ${view}`, "getpos_exact", `say Saved ${view}`]);
  smokes.forEach((s, i) => writeCfg(`spot-${s.id}`, [
    `echo CS2LEARN smoke ${s.id}`, "give weapon_smokegrenade", "slot8", ...(s.views ? goTo(s.views.aim) : []),
    `say ${i + 1} of ${smokes.length}: ${s.name} from ${s.from}${s.jump ? `, ${s.run ? `${s.run} and ` : ""}jump throw` : ", no jump"}`,
    bind("F9", `spot-${smokes[(i + 1) % smokes.length].id}`),
  ]));
  console.log(`Config files are in ${cfgDir()}\nYour old key binds are saved in ${BACKUP}`);
}

function start() {
  if (!existsSync(join(cfgDir(), "keys.cfg"))) install();
  writeCfg("run", MATCH); // so F11 sets up the match again
  spawn(join(steamDir(), "steam.exe"), ["-applaunch", "730", "-insecure", "-condebug", "-console", "+exec", "cs2-learn/keys", "+map", "de_mirage"], { detached: true, stdio: "ignore" }).unref();
  console.log("CS2 is starting, offline and on Mirage. Once you are in the map, press F11 to set up the match.");
}

// --- spots: read the saved positions from the console log ---
export function parseLog(text, spots = {}) {
  const ids = new Set(smokes.map((s) => s.id));
  const n = "(-?\\d+(?:\\.\\d+)?)", position = new RegExp(`setpos(?:_exact)?\\s+${n}\\s+${n}\\s+${n}\\s*;\\s*setang(?:_exact)?\\s+${n}\\s+${n}(?:\\s+${n})?`);
  let id = null, view = null;
  for (const line of text.split(/\r?\n/)) {
    const mark = /CS2LEARN (smoke|view) ([a-z0-9-]+)/.exec(line);
    if (mark?.[1] === "smoke") { id = ids.has(mark[2]) ? mark[2] : null; view = null; }
    if (mark?.[1] === "view") view = mark[2] in VIEWS ? mark[2] : null;
    const at = position.exec(line);
    if (!at || !id || !view) continue;
    (spots[id] ||= {})[view] = at.slice(1, 7).map((v) => Number(v || 0));
    view = null; // one position for each key press
  }
  return spots;
}

function spots(file) {
  const log = file || join(gameDir(), "console.log");
  if (!existsSync(log)) stop(`Can't find ${log}. Copy the text of the CS2 console into a file and run: node capture/pc.mjs spots <file>`);
  const all = parseLog(readFileSync(log, "utf8"), readSpots());
  writeFileSync(SPOTS, `${JSON.stringify(all, null, 1)}\n`);
  for (const s of smokes) {
    const gone = missing(s, all);
    const how = s.land ? `needs the landing view of ${s.land}` : `missing ${gone.map((v) => `${v} (${VIEWS[v]})`).join(", ")}`;
    console.log(`${gone.length ? "  " : "ok"} ${s.id.padEnd(18)} ${(s.source ? (sourceOf(s, all)?.[0] ?? "own aim") : "").padEnd(9)} ${gone.length ? how : ""}`);
  }
}

// --- Recording ---
// DRIVER and CAPTURE_INPUT stand in for Windows and the screen when testing.
class Driver {
  constructor() {
    const [cmd, ...args] = process.env.DRIVER ? JSON.parse(process.env.DRIVER) : ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(here, "driver.ps1")];
    this.child = spawn(cmd, args, { stdio: ["pipe", "pipe", "inherit"] });
    this.waiting = [];
    this.closed = false;
    const end = () => { this.closed = true; this.waiting.splice(0).forEach((w) => w("error the key presser stopped")); };
    this.child.on("error", end).on("exit", end);
    this.child.stdin.on("error", () => {});
    createInterface({ input: this.child.stdout }).on("line", (line) => { if (/^(ok|error)\b/.test(line)) this.waiting.shift()?.(line); });
  }
  async send(command) {
    if (this.closed) stop("the key presser stopped");
    const reply = await new Promise((done) => { this.waiting.push(done); this.child.stdin.write(`${command}\n`); });
    if (reply !== "ok") stop(reply.replace(/^error /, ""));
  }
  async exec(lines) { writeCfg("run", lines); await this.send("run"); }
  async focus() {
    await this.send("check");
    for (let i = 0; i < 30; i++) {
      try { return await this.send("focus"); } catch (e) { if (this.closed) throw e; }
      if (!i) console.log("Click on the CS2 window now…");
      await sleep(1000);
    }
    stop("CS2 did not come to the front");
  }
  close() { this.child.stdin.end(); }
}

const ENCODERS = {
  nvidia: ["-c:v", "h264_nvenc", "-preset", "p4", "-rc", "constqp", "-qp", "16"],
  amd: ["-c:v", "h264_amf", "-rc", "cqp", "-qp_i", "16", "-qp_p", "16"],
  processor: ["-vf", "hwdownload,format=bgra,format=yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "12"],
};
const screen = () => (process.env.CAPTURE_INPUT ? JSON.parse(process.env.CAPTURE_INPUT)
  : ["-f", "lavfi", "-i", `ddagrab=output_idx=${process.env.SCREEN || 0}:framerate=60:draw_mouse=0`]);

function pickEncoder() {
  if (process.env.CAPTURE_INPUT) return ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "12", "-pix_fmt", "yuv420p"];
  const errors = [];
  for (const [name, args] of Object.entries(ENCODERS)) {
    const { status, stderr, error } = spawnSync("ffmpeg", ["-v", "error", ...screen(), "-t", "1", ...args, "-f", "null", "-"], { encoding: "utf8", timeout: 20000 });
    if (error?.code === "ENOENT") stop("ffmpeg is not installed. Run: winget install Gyan.FFmpeg, then open a new terminal.");
    if (status === 0) { console.log(`Recording with: ${name}`); return args; }
    errors.push(`${name}: ${(stderr || String(error)).trim().split("\n").pop()}`);
  }
  stop(`ffmpeg can't record the screen.\n${errors.join("\n")}`);
}

async function startCapture(file, encoder) {
  const child = spawn("ffmpeg", ["-v", "error", "-nostats", "-y", "-progress", "pipe:1", "-stats_period", "0.1", ...screen(), ...encoder, file], { stdio: ["pipe", "pipe", "inherit"] });
  let zero = Infinity, ended = null;
  child.stdin.on("error", () => {});
  const exit = new Promise((done) => child.on("error", () => done(1)).on("exit", (code) => done(code ?? 1))).then((code) => (ended = code));
  // Reports arrive a little late, so the earliest start they point to is the closest one.
  createInterface({ input: child.stdout }).on("line", (line) => {
    const us = /^out_time_us=(\d+)/.exec(line);
    if (us && Number(us[1]) > 0) zero = Math.min(zero, Date.now() - Number(us[1]) / 1000);
  });
  const capture = {
    now: () => (Date.now() - zero) / 1000,
    check: () => { if (ended !== null) stop("The recording stopped early."); },
    stop: async () => {
      if (ended === null) child.stdin.write("q");
      const late = setTimeout(() => child.kill(), 15000);
      const code = await exit;
      clearTimeout(late);
      if (code) stop("ffmpeg could not finish the recording.");
    },
  };
  for (let i = 0; i < 100 && zero === Infinity; i++) { capture.check(); await sleep(100); }
  if (zero === Infinity) { child.kill(); stop("The recording did not start."); }
  await sleep(1000);
  return capture;
}

// How long each part is held, in seconds.
const HOLD = { stand: 3, aim: 5, windup: 1.2, flight: 2.5, land: 9 };

async function film(smoke, spot, source, driver, encoder) {
  console.log(`\n${smoke.name} from ${smoke.from}${source ? `\nLineup: ${source.join(", ")}` : ""}`);
  const raw = join(RAW, `${smoke.id}.mkv`), at = {};
  await driver.focus();
  await driver.exec(["ent_fire smokegrenade_projectile kill", "cl_draw_only_deathnotices 1", "give weapon_smokegrenade", "slot8", ...goTo(spot.stand)]);
  await sleep(2000);
  const capture = await startCapture(raw, encoder);
  try {
    at.stand = capture.now();
    await sleep(HOLD.stand * 1000);
    await driver.exec(goTo(spot.aim));
    at.aim = capture.now();
    await sleep(HOLD.aim * 1000);
    await driver.send("hold");
    at.hold = capture.now();
    await sleep(HOLD.windup * 1000);
    await driver.send(smoke.jump ? `jumpthrow${smoke.run ? ` ${smoke.run}` : ""}` : "throw");
    await sleep(HOLD.flight * 1000);
    await driver.exec(goTo(spot.land));
    at.land = capture.now();
    await sleep(HOLD.land * 1000);
    at.end = capture.now();
    capture.check();
  } finally { await capture.stop(); }

  // Leave a little room around every jump to another view.
  const from = Math.max(0, at.stand), t = (v) => Math.round((v - from) * 10) / 10;
  const steps = { stand: [0.2, t(at.aim - 0.3)], aim: [t(at.aim + 0.5), t(at.hold - 0.2)], throw: [t(at.hold - 0.2), t(at.land - 0.3)], land: [t(at.land + 0.5), t(at.end - 0.3)] };
  const made = spawnSync(process.execPath, [join(project, "make-clip.mjs"), raw, smoke.id, from.toFixed(2), at.end.toFixed(2)], { stdio: "inherit" });
  if (made.status) stop("The clip could not be made.");
  const all = readSpots();
  (all[smoke.id] ||= {}).steps = steps;
  writeFileSync(SPOTS, `${JSON.stringify(all, null, 1)}\n`);
}

const hasClip = (id, all) => Boolean(all[id]?.steps) && existsSync(join(project, "public", "clips", `${id}.mp4`));
const find = (ids) => ids.map((id) => smokes.find((s) => s.id === id) || stop(`There is no smoke called "${id}". Use one of: ${smokes.map((s) => s.id).join(", ")}`));

async function record(ids) {
  const all = readSpots();
  // "all" means every smoke that is ready and has no clip yet.
  const list = ids[0] === "all" ? smokes.filter((s) => !missing(s, all).length && !hasClip(s.id, all)) : find(ids);
  if (!list.length) stop(ids[0] === "all" ? "Nothing to film: every smoke that is ready has a clip. Name a smoke to film it again." : "Use: node capture/pc.mjs record <smoke id> [more ids], or: record all");
  for (const s of list) if (missing(s, all).length) stop(`${s.id} has no saved ${missing(s, all).join(" or ")} view yet. Save it in CS2${s.land ? ` for ${s.land}` : ""}, then run: node capture/pc.mjs spots`);
  mkdirSync(RAW, { recursive: true });
  const driver = new Driver();
  try {
    await driver.focus();
    const encoder = pickEncoder();
    for (const s of list) await film(s, viewsOf(s, all), sourceOf(s, all), driver, encoder);
    await driver.exec(["cl_draw_only_deathnotices 0"]);
  } finally {
    writeCfg("run", MATCH);
    driver.close();
  }
  console.log("\nWatch the clips in public/clips. For each good one, run: node capture/pc.mjs use <smoke id>");
}

// --- use: switch smokes in the app from YouTube to your own clip ---
export function switchEntry(text, id, steps, source) {
  const begin = text.indexOf(`{ id: "${id}"`);
  if (begin < 0) stop(`${id} is not in smokes.js`);
  const next = text.indexOf("\n  { id:", begin), end = next < 0 ? text.length : next;
  let entry = text.slice(begin, end).replace(/ youtube: "[^"]*",/, "").replace(/ preload: true,/, "").replace(/ source: \[[^\]]*\],/, "");
  if (!/ wide: true,/.test(entry)) entry = entry.replace(/ steps: \{/, " wide: true, steps: {");
  entry = entry.replace(/ wide: true,/, `${sourceField(source)} wide: true,`);
  for (const [name, [a, b]] of Object.entries(steps)) entry = entry.replace(new RegExp(`\\b${name}: \\[\\s*[\\d.]+,\\s*[\\d.]+`), `${name}: [${a}, ${b}`);
  const result = text.slice(0, begin) + entry + text.slice(end), s = readSmokes(result).find((o) => o.id === id);
  if (s.youtube || !s.wide || Object.entries(steps).some(([k, v]) => s.steps[k][0] !== v[0] || s.steps[k][1] !== v[1])) stop(`Could not change ${id} in smokes.js. Change it by hand.`);
  return result;
}

// A spawn smoke is new to the app, so it gets its own entry at the end of the list.
const sourceField = (source) => (source ? ` source: ${JSON.stringify(source)},` : "");
export function addEntry(text, s, steps, source) {
  const part = (name, words) => `${name}: [${steps[name].join(", ")}${words ? `, ${JSON.stringify(words)}` : ""}]`;
  const { x, y } = readSmokes(text).find((o) => o.id === s.land), end = text.lastIndexOf("\n];");
  const entry = `
  { id: "${s.id}", area: "${s.area}", name: "${s.name}", from: "${s.from}", x: ${x}, y: ${y}, stand: { x: ${s.map.x}, y: ${s.map.y}, r: 8 }, jump: true,${s.run ? ` run: "${s.run}",` : ""}${sourceField(source)} wide: true, steps: {
    ${part("stand", "This is where you spawn. Stay on the spot.")},
    ${part("aim", "Put your crosshair exactly where it is in the clip.")},
    ${part("throw")}, ${part("land")} } },`;
  const result = text.slice(0, end) + entry + text.slice(end);
  if (readSmokes(result).at(-1).id !== s.id) stop(`Could not add ${s.id} to smokes.js. Add it by hand.`);
  return result;
}

function use(ids) {
  if (!ids.length) stop("Use: node capture/pc.mjs use <smoke id> [more ids]");
  const all = readSpots();
  let text = readFileSync(SMOKES_JS, "utf8");
  for (const s of find(ids)) {
    if (!hasClip(s.id, all)) stop(`${s.id} has no clip yet. Run: node capture/pc.mjs record ${s.id}`);
    const inApp = readSmokes(text).some((o) => o.id === s.id);
    text = inApp ? switchEntry(text, s.id, all[s.id].steps, sourceOf(s, all)) : addEntry(text, s, all[s.id].steps, sourceOf(s, all));
  }
  writeFileSync(SMOKES_JS, text);
  console.log(`The app now plays your own clip for: ${ids.join(", ")}`);
}

// --- check: is this PC ready? ---
async function check() {
  let bad = false;
  const line = async (label, test) => { try { console.log(`ok   ${label}: ${(await test()) || "yes"}`); } catch (e) { bad = true; console.log(`FAIL ${label}: ${e.message}`); } };
  await line("CS2 found", gameDir);
  await line("Config files installed", () => (existsSync(join(cfgDir(), "keys.cfg")) ? "" : stop("run: node capture/pc.mjs install")));
  await line("Screen recording", () => { pickEncoder(); });
  await line("CS2 running offline", async () => { const d = new Driver(); try { await d.send("check"); } finally { d.close(); } });
  await line("Console log", () => (existsSync(join(gameDir(), "console.log")) ? "" : stop("not there yet. Start CS2 with: node capture/pc.mjs start")));
  if (bad) process.exitCode = 1;
}

// --- sources: the page each spawn smoke comes from, to compare with your clip ---
function sources() {
  const all = readSpots();
  for (const s of SPAWN_SMOKES) console.log(`${s.id.padEnd(18)} ${sourceOf(s, all)?.join("  ") ?? "your own aim"}`);
}

const commands = { check, install, start, spots: ([file]) => spots(file), sources, record, use };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [name, ...args] = process.argv.slice(2);
  try {
    if (!commands[name]) stop(`Use: node capture/pc.mjs <${Object.keys(commands).join(" | ")}>. PC-GUIDE.md explains each one.`);
    await commands[name](args);
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}

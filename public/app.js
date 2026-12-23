const $ = (id) => document.getElementById(id);
const VIEWS = {
  All: [82, 120, 880, 790],
  A:   [345, 565, 360, 323],
  Mid: [360, 335, 360, 323],
  B:   [90, 180, 360, 323],
};
const AREA_SPOTS = { A: [557, 780], Mid: [590, 470], B: [236, 290] };
const map = $("map"), player = $("player"), video = $("video");
let area = "All", current = null, view = VIEWS.All, frame;

const shown = () => SMOKES.filter((s) => area === "All" || s.area === area);

function zoomTo(target) {
  cancelAnimationFrame(frame);
  const start = view, t0 = performance.now();
  const ms = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220;
  const step = (now) => {
    const t = ms ? Math.min(1, Math.max(0, (now - t0) / ms)) : 1;
    const e = 1 - (1 - t) ** 4;
    view = start.map((v, i) => v + (target[i] - v) * e);
    map.setAttribute("viewBox", view.join(" "));
    if (t < 1) frame = requestAnimationFrame(step);
  };
  step(t0);
}

function mark(x, y, label, cls, r, textY, action) {
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
  g.setAttribute("class", `mark ${cls}`);
  g.setAttribute("role", "button");
  g.setAttribute("tabindex", "0");
  g.setAttribute("aria-label", label);
  g.setAttribute("transform", `translate(${x} ${y})`);
  g.innerHTML = `<circle class="hit" r="${Math.max(r, 27)}"/><circle class="puff" r="${r}"/><text y="${textY}"></text>`;
  g.querySelector("text").textContent = label;
  g.onclick = action;
  g.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); action(); }
  };
  $("marks").append(g);
}

function render() {
  $("marks").replaceChildren();
  map.classList.toggle("zoomed", area !== "All");
  if (area === "All") {
    for (const [name, [x, y]] of Object.entries(AREA_SPOTS)) mark(x, y, name, "area", 58, 12, () => pick(name));
  } else {
    for (const s of shown().filter((s, i, all) => all.findIndex((o) => o.name === s.name) === i)) mark(s.x, s.y, s.name, "smoke", 15, s.labelBelow ? 38 : -24, () => open(s));
  }
  $("areas").replaceChildren(...Object.keys(VIEWS).map((name) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.setAttribute("aria-pressed", name === area);
    b.onclick = () => pick(name);
    return b;
  }));
  $("list").replaceChildren(...shown().map((s) => {
    const li = document.createElement("li"), b = document.createElement("button"), from = document.createElement("small");
    b.innerHTML = '<svg viewBox="0 0 18 20" aria-hidden="true"><path d="M2 1 17 10 2 19Z"/></svg>';
    from.textContent = `from ${s.from}`;
    b.append(s.name, from);
    b.onclick = () => open(s);
    li.append(b);
    return li;
  }));
}

function pick(name) { area = name; render(); zoomTo(VIEWS[name]); $("areas").querySelector("[aria-pressed=true]").focus({ preventScroll: true }); }

// --- YouTube clips: play one section of a video on repeat with the official player ---
let yt = null, ytReady = null, ytTimer;

function loadYouTube() {
  return ytReady ||= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = resolve;
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { ytReady = null; s.remove(); reject(); };
    document.head.append(s);
  });
}

// Players start while the map is open and then never stop, so a clip opens at once: one player is shared
// by all clips, plus one for each clip marked preload.
// YouTube shows a pause icon on the crosshair for about 3 seconds after most starts and jumps, and has no
// setting to turn it off. #dot covers it until it is gone.
const slots = new Map();
const ICON_MS = 4000;
const slotKey = (s) => (s.preload ? s.youtube : "shared");

function dropSlot(slot) {
  slot.player.destroy();
  slot.box.remove();
  slots.delete(slot.key);
}

function stopYouTube() {
  if (yt) yt.box.className = "idle";
  yt = null;
  $("credit").hidden = true;
  $("stage").classList.remove("blocked", "dotted");
}

function getSlot(s) {
  const key = slotKey(s);
  if (slots.has(key)) return slots.get(key);
  // icon: when YouTube's icon is gone. loading: not at the right moment yet.
  const slot = { key, id: s.youtube, ready: false, failed: false, blocked: false, icon: 0, loading: true, box: document.createElement("div") };
  const target = document.createElement("div");
  slot.box.append(target);
  slot.box.className = "idle";
  slot.box.style.setProperty("--shape", s.wide ? 16 / 9 : 9 / 16);
  $("yt").append(slot.box);
  slots.set(key, slot);
  slot.player = new YT.Player(target, {
    width: "100%", height: "100%", videoId: s.youtube,
    playerVars: { autoplay: 1, controls: 0, mute: 1, playsinline: 1, rel: 0, start: Math.floor(s.steps?.stand[0] || 0) },
    events: {
      onReady: () => {
        slot.ready = true;
        slot.player.mute();
        if (yt === slot) showSlot(slot);
      },
      onStateChange: (e) => {
        if (e.data === YT.PlayerState.PAUSED) setTimeout(resume, 150);
        if (e.data === YT.PlayerState.ENDED) yt === slot ? playPart() : slot.player.seekTo(0, true);
        if (e.data === YT.PlayerState.PLAYING) {
          slot.icon = Date.now() + ICON_MS;
          if (slot.blocked) block(slot, false);
          if (yt === slot) slot.player.setPlaybackRate(speed());
          slot.player.unloadModule?.("captions"); // captions cover the spot you need to see
        }
      },
      onAutoplayBlocked: () => block(slot, true),
      onError: () => {
        if (yt !== slot) return dropSlot(slot);
        slot.failed = true;
        slot.id = null; // load it again next time
        slot.box.className = "covered";
        $("status").textContent = "This video can't play here. Open it with the YouTube button at the top.";
      },
    },
  });
  ytTimer ||= setInterval(() => slots.forEach(tick), 100);
  return slot;
}

function tick(slot) {
  if (!slot.ready || slot.failed) return;
  const p = slot.player, now = p.getCurrentTime(), playing = p.getPlayerState() === YT.PlayerState.PLAYING;
  if (yt !== slot) {
    // Out of sight: repeat the first step, so it is loaded when the clip opens. Slowly, once YouTube has
    // moved past its blurry start.
    const [start, end] = SMOKES.find((s) => s.youtube === slot.id)?.steps?.stand || [0, p.getDuration() - 1.5];
    if (playing && (now < start - 0.5 || now > end) && Date.now() - (slot.jumped || 0) > 2000) {
      slot.jumped = Date.now();
      p.seekTo(start, true);
    }
    if (playing && p.getPlaybackRate() !== 0.25 && /^hd/.test(p.getPlaybackQuality())) p.setPlaybackRate(0.25);
    return;
  }
  const [start, end] = part();
  // YouTube sometimes drops the first jump and plays from 0, so check for being too early as well.
  const early = playing && now < start - 0.5;
  if ((early || (end && now >= end)) && Date.now() - (slot.jumped || 0) > 700) {
    slot.jumped = Date.now();
    jump(slot, start);
  }
  if (playing && !early && p.getVideoData().video_id === slot.id && (!end || now < end)) slot.loading = false;
  const wait = !slot.blocked && slot.loading;
  if (!wait && slot.box.className === "covered" && !slot.blocked) $("status").textContent = "";
  slot.box.className = wait ? "covered" : "";
  $("stage").classList.toggle("dotted", !wait && !slot.blocked && Date.now() < slot.icon);
}

function jump(slot, to) {
  slot.player.seekTo(to, true);
  slot.icon = Date.now() + ICON_MS;
}

// There is no play button, so a clip that stops must start again by itself, for example after the phone was locked.
function resume() {
  if (document.hidden) return;
  for (const slot of current ? [yt] : slots.values()) {
    // A clip opened just before the phone was locked is not paused: it never started.
    if (slot?.ready && ![YT.PlayerState.PLAYING, YT.PlayerState.BUFFERING].includes(slot.player.getPlayerState())) slot.player.playVideo();
  }
  if (current && !current.youtube && video.paused) video.play().catch(() => {});
}

function preload() {
  resume();
  loadYouTube().then(() => {
    if (current) return; // starting another player could stop the clip on screen
    SMOKES.filter((s) => s.youtube).forEach(getSlot);
  }).catch(() => {});
}

// Some phones only start a video when you tap the video itself (iPhone Low Power Mode, for example).
// Then the tap layer steps aside until the clip is playing.
function block(slot, on) {
  slot.blocked = on;
  if (yt !== slot) return;
  $("stage").classList.toggle("blocked", on);
  $("status").textContent = on ? "Tap here to play" : "";
}

function showSlot(slot) {
  slot.loading = true;
  if (slot.blocked) block(slot, true);
  if (slot.id === current.youtube) return playPart();
  slot.id = current.youtube;
  slot.failed = false;
  slot.box.style.setProperty("--shape", current.wide ? 16 / 9 : 9 / 16);
  slot.player.loadVideoById({ videoId: slot.id, startSeconds: part()[0] });
  slot.player.setPlaybackRate(speed());
}

async function playYouTube(s) {
  $("credit").href = `https://www.youtube.com/watch?v=${s.youtube}`;
  $("credit").hidden = false;
  try { await loadYouTube(); } catch {
    if (current === s) $("status").textContent = "Couldn't reach YouTube. Check your connection and open this smoke again.";
    return;
  }
  if (current !== s || yt) return;
  yt = getSlot(s);
  yt.box.className = "covered";
  if (yt.ready) showSlot(yt);
}

// --- Steps: stand, aim, throw, lands. Each one loops its own part of the clip ---
// A clip without steps just plays from start to finish.
const STEPS = { stand: "Stand", aim: "Aim", throw: "Throw", land: "Lands" };
let step = "stand";

// How far each step is zoomed in, around the crosshair. 1 just fills the frame.
// Vertical videos are already close up, so they need less.
const ZOOM = {
  wide: { stand: 1, aim: 1.6, throw: 1.25, land: 1 },
  tall: { stand: 1, aim: 1.25, throw: 1, land: 1 },
};

const part = () => current.steps?.[step] || [0, current.end];
// The 0.5x button slows every step and every smoke until you tap it again.
const speed = () => ($("slow").getAttribute("aria-pressed") === "true" ? 0.5 : 1);

function setSpeed() {
  if (!current.youtube) video.defaultPlaybackRate = video.playbackRate = speed();
  else if (yt?.ready) yt.player.setPlaybackRate(speed());
}

function playPart() {
  if (current.youtube) {
    if (!yt?.ready) return;
    setSpeed();
    jump(yt, part()[0]);
    yt.player.playVideo();
  } else {
    setSpeed();
    video.currentTime = part()[0];
    video.play().catch(() => {});
  }
}

function choice(label, on, action) {
  const b = document.createElement("button");
  b.textContent = label;
  b.setAttribute("aria-pressed", on);
  b.onclick = action;
  return b;
}

function setStep(id) {
  step = id;
  renderStep();
  playPart();
}

// Tapping or swiping: forward from the last step starts again, back from the first does nothing.
function move(by) {
  if (!current?.steps) return;
  const ids = Object.keys(STEPS), to = ids.indexOf(step) + by;
  if (to >= 0) setStep(ids[to % ids.length]);
}

// Swap the open smoke without adding to the phone's back history.
function swap(s) {
  if (s === current) return;
  history.replaceState(null, "", `#${s.id}`);
  sync();
}

function renderSmoke() {
  const s = current, here = SMOKES.filter((o) => o.area === s.area), same = here.filter((o) => o.name === s.name);
  $("clip-name").textContent = s.name;
  $("clip-from").textContent = `from ${s.from}`;
  $("clip-from").hidden = same.length > 1;
  $("froms").hidden = same.length < 2;
  $("source").hidden = !s.source;
  if (s.source) {
    $("source").href = s.source[1];
    $("source").title = `Lineup from ${s.source[0]}`;
    $("source").setAttribute("aria-label", $("source").title);
  }
  $("froms").replaceChildren(...same.map((o) => choice(o.from, o === s, () => swap(o))));
  $("froms").querySelector("[aria-pressed=true]").scrollIntoView({ block: "nearest", inline: "center" });
  // One button per name. Keep the same throwing spot when the other smoke has it too.
  const names = [...new Set(here.map((o) => o.name))];
  $("smokes").replaceChildren(...names.map((name) => choice(name, name === s.name, () => {
    if (name === current.name) return;
    const all = here.filter((o) => o.name === name);
    swap(all.find((o) => o.from === current.from) || all[0]);
  })));
  $("smokes").querySelector("[aria-pressed=true]").scrollIntoView({ block: "nearest", inline: "center" });
  $("steps").hidden = $("how").hidden = $("touch").hidden = !s.steps;
  if (!s.steps) return;
  $("steps").replaceChildren(...Object.entries(STEPS).map(([id, label]) => choice(label, false, () => setStep(id))));
}

function renderStep() {
  const s = current;
  for (const el of [$("yt"), video]) el.style.setProperty("--zoom", ZOOM[s.wide ? "wide" : "tall"][step]);
  player.dataset.step = s.steps ? step : "";
  if (!s.steps) return;
  [...$("steps").children].forEach((b, i) => b.setAttribute("aria-pressed", Object.keys(STEPS)[i] === step));
  const { x, y, r } = s.stand;
  $("spot").toggleAttribute("hidden", step !== "stand" && step !== "land");
  $("spot").setAttribute("viewBox", step === "stand" ? `${x - 80} ${y - 80} 160 160` : (() => {
    const size = Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) + 110;
    return `${(x + s.x - size) / 2} ${(y + s.y - size) / 2} ${size} ${size}`;
  })());
  $("spot-ring").setAttribute("transform", `translate(${x} ${y})`);
  $("spot-ring").setAttribute("r", r);
  $("spot-land").setAttribute("transform", `translate(${s.x} ${s.y})`);
  for (const [k, v] of Object.entries({ x1: x, y1: y, x2: s.x, y2: s.y })) $("spot-line").setAttribute(k, v);
  $("keys").hidden = step !== "throw";
  $("key-jump").hidden = !s.jump;
  $("key-run").hidden = !s.run;
  $("key-run").querySelector("kbd").textContent = s.run || "";
  $("tell").textContent = {
    throw: s.jump ? `Hold left click. Press ${s.run ? `${s.run} and Space together` : "Space"}, and let go of the click right as you jump.` : "Stand still. Hold left click, then let go.",
    land: `Smoke covers ${s.name}.`,
  }[step] || s.steps[step][2];
  $("note").textContent = step === "throw" ? s.note || "" : step === "aim" && s.source ? `Lineup from ${s.source[0]}` : "";
}

// The open clip lives in the URL, so the phone's back button closes it.
function open(s) { location.hash = s.id; }
function close() { history.replaceState(null, "", location.pathname); sync(); }

function sync() {
  current = SMOKES.find((s) => s.id === location.hash.slice(1)) || null;
  // Two smokes can share one video (Stairs and Jungle). Then keep the player and only jump.
  const sameVideo = Boolean(yt && !yt.failed && current?.youtube === yt.id);
  if (!sameVideo) stopYouTube();
  if (!current) {
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (player.open) player.close();
    return preload();
  }
  if (!player.open) player.showModal();
  step = "stand";
  renderSmoke();
  renderStep();
  video.hidden = Boolean(current.youtube);
  if (sameVideo) return playPart();
  $("status").textContent = "Loading clip…";
  if (current.youtube) {
    video.removeAttribute("src");
    video.load();
    playYouTube(current);
    return;
  }
  video.src = `clips/${current.id}.mp4`;
  playPart();
}

video.onloadeddata = () => { $("status").textContent = ""; };
video.onerror = () => {
  if (current) $("status").textContent = `No clip yet. Save one as clips/${current.id}.mp4 and open this smoke again.`;
};
video.ontimeupdate = () => {
  if (!current || current.youtube) return;
  // At the end of the file the video repeats from 0, so check for being too early as well.
  const [start, end] = part(), now = video.currentTime;
  if ((end && now >= end) || now < start - 0.3) video.currentTime = start;
};

// Tap the right side for the next step and the left side to go back, or swipe.
let down = null;
$("touch").onpointerdown = (e) => {
  if (!e.isPrimary || e.button) return;
  down = { x: e.clientX, y: e.clientY };
  $("touch").setPointerCapture(e.pointerId);
};
$("touch").onpointercancel = () => { down = null; };
$("touch").onpointerup = (e) => {
  if (!down || !e.isPrimary) return;
  const dx = e.clientX - down.x, dy = e.clientY - down.y, box = $("touch").getBoundingClientRect();
  down = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return move(dx < 0 ? 1 : -1);
  if (Math.hypot(dx, dy) < 12) move(e.clientX - box.left < box.width * 0.35 ? -1 : 1);
};
player.onkeydown = (e) => {
  if (e.key === "ArrowRight") move(1);
  if (e.key === "ArrowLeft") move(-1);
};
$("close").onclick = close;
$("slow").onclick = () => {
  $("slow").setAttribute("aria-pressed", speed() === 1);
  setSpeed();
};
player.oncancel = (e) => { e.preventDefault(); close(); };
addEventListener("hashchange", sync);
document.addEventListener("visibilitychange", resume);

render();
sync();
